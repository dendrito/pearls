// Sign-in for the web edition: runs functions/ under `wrangler pages dev` with a fake Access key server.
//   WRANGLER=/path/to/wrangler node test_webauth.mjs     (must end "webauth: N/N")
import { spawn } from "node:child_process";
import http from "node:http";
import { webcrypto as C } from "node:crypto";

const W = process.env.WRANGLER || "npx wrangler";
const PORT = 8798, CERTS = 8797, base = `http://localhost:${PORT}`;
const b64u = b => Buffer.from(b).toString("base64url");
const kp = await C.subtle.generateKey({ name: "RSASSA-PKCS1-v1_5", modulusLength: 2048, publicExponent: new Uint8Array([1, 0, 1]), hash: "SHA-256" }, true, ["sign", "verify"]);
const jwk = { ...(await C.subtle.exportKey("jwk", kp.publicKey)), kid: "k1" };
const certSrv = http.createServer((q, r) => { r.setHeader("Content-Type", "application/json"); r.end(JSON.stringify({ keys: [jwk] })); }).listen(CERTS);
async function jwt(email, { aud = "AUD1", iss = "https://team.cloudflareaccess.com", exp = Date.now() / 1000 + 600, key = kp.privateKey } = {}) {
  const h = b64u(JSON.stringify({ alg: "RS256", kid: "k1" })), c = b64u(JSON.stringify({ email, aud: [aud], iss, exp }));
  return h + "." + c + "." + b64u(await C.subtle.sign("RSASSA-PKCS1-v1_5", key, Buffer.from(h + "." + c)));
}
const vars = { SITE_PASSWORD: "open-sesame", SESSION_SECRET: "test-secret-0123456789", ACCESS_TEAM: "team", ACCESS_AUD: "AUD1", ADMIN_EMAILS: "admin@x.org", ACCESS_CERTS_URL: `http://localhost:${CERTS}/` };
const args = ["pages", "dev", "www", "--port", String(PORT), "--kv", "INVITES", ...Object.entries(vars).flatMap(([k, v]) => ["--binding", `${k}=${v}`])];
const [cmd, ...pre] = W.split(" ");
const dev = spawn(cmd, [...pre, ...args], { stdio: "ignore", env: { ...process.env, WRANGLER_SEND_METRICS: "false" } });
for (let i = 0; i < 60; i++) { try { await fetch(base + "/signout"); break; } catch { await new Promise(r => setTimeout(r, 1000)); } }

let pass = 0, n = 0;
const ok = (c, msg) => { n++; if (c) pass++; else console.log("FAIL", msg); };
const get = (p, h = {}) => fetch(base + p, { headers: h, redirect: "manual" });
const passOf = r => (r.headers.get("set-cookie") || "").match(/pearls_pass=[^;]+/)?.[0];
const { sign } = await import("./webauth/auth.js");
const SECRET = vars.SESSION_SECRET, DAY = 864e5;
const forged = async o => "pearls_pass=" + await sign(SECRET, { exp: Date.now() + 30 * DAY, ...o });
const csrfOf = async h => (await (await get("/admin", h)).text()).match(/name="csrf" value="([^"]+)"/)?.[1];
const adminPost = async (h, fields, extra = {}) => fetch(base + "/admin", { method: "POST", redirect: "manual", headers: { ...h, ...extra },
  body: new URLSearchParams({ csrf: await csrfOf(h), ...fields }) });

let r = await get("/"), html;
ok(r.status === 401 && (await r.text()).includes("Sign in with Google"), "no pass: sign-in page");
ok(r.headers.get("x-robots-tag")?.includes("noindex"), "noindex header");
ok((await get("/app.js")).status === 401, "static files are gated too");
ok((await get("/proxy?u=https%3A%2F%2Fph.yhb.org.il%2F")).status === 401, "proxy is gated");

ok((await get("/signin")).status === 403, "signin without Access token refused");
ok((await get("/signin", { "Cf-Access-Jwt-Assertion": await jwt("a@x.org", { aud: "OTHER" }) })).status === 403, "wrong audience refused");
ok((await get("/signin", { "Cf-Access-Jwt-Assertion": await jwt("a@x.org", { iss: "https://evil.cloudflareaccess.com" }) })).status === 403, "wrong issuer refused");
ok((await get("/signin", { "Cf-Access-Jwt-Assertion": await jwt("a@x.org", { exp: 1 }) })).status === 403, "expired token refused");
const other = await C.subtle.generateKey({ name: "RSASSA-PKCS1-v1_5", modulusLength: 2048, publicExponent: new Uint8Array([1, 0, 1]), hash: "SHA-256" }, true, ["sign"]);
ok((await get("/signin", { "Cf-Access-Jwt-Assertion": await jwt("a@x.org", { key: other.privateKey }) })).status === 403, "forged signature refused");
// Testers (20 Dec 2026): Access proves the email; the Testers list on /admin decides who is let in
const adm = { "Cf-Access-Jwt-Assertion": await jwt("admin@x.org"), Origin: base };
r = await get("/signin", { "Cf-Access-Jwt-Assertion": await jwt("reader@x.org") });
ok(r.status === 403 && !passOf(r), "a valid Access email that is not a tester gets no pass");
r = await adminPost(adm, { testers: "Reader@X.org, not-an-email\nother@x.org" });
html = await r.text();
ok(r.status === 200 && html.includes("2 testers added") && html.includes("1 did not look like an email") && html.includes("reader@x.org"), "admin adds testers (normalised, bad one skipped)");
r = await get("/signin", { "Cf-Access-Jwt-Assertion": await jwt("reader@x.org") });
const readerPass = passOf(r);
ok(r.status === 302 && readerPass, "Access sign-in sets a pass");
ok((await get("/", { Cookie: readerPass })).status === 200, "pass opens the app");
ok((await get("/", { Cookie: readerPass.replace(/.$/, c => c === "A" ? "B" : "A") })).status === 401, "tampered pass refused");

ok((await get("/admin", { "Cf-Access-Jwt-Assertion": await jwt("reader@x.org") })).status === 403, "non-admin kept off /admin");
r = await get("/admin", adm);
ok(r.status === 200 && (await r.text()).includes("Make a link"), "admin page opens");
r = await adminPost(adm, { name: "Daphna <test>", days: "30" });
html = await r.text();
const link = html.match(/\/i\/([A-Za-z0-9_.-]+)/)?.[0];
ok(link && html.includes("Daphna &lt;test&gt;"), "admin makes an invite link (name escaped)");
r = await adminPost(adm, { name: "x" }, { Origin: "https://evil.example" });
ok(r.status === 403, "cross-site admin post refused");
r = await fetch(base + "/admin", { method: "POST", headers: adm, body: new URLSearchParams({ name: "x" }) });
ok(r.status === 403, "admin post without its form token refused");
r = await adminPost(adm, { name: "x" }, { "Sec-Fetch-Site": "cross-site" });
ok(r.status === 403, "admin post the browser marks cross-site refused");
r = await fetch(base + "/admin", { method: "POST", headers: adm, body: new URLSearchParams({ name: "x", csrf: await sign(SECRET, { k: "csrf", e: "someone-else", exp: Date.now() + 6e5 }) }) });
ok(r.status === 403, "another admin's form token refused");

r = await get(link);
const invPass = passOf(r);
ok(r.status === 302 && invPass, "invite link sets a pass");
ok((await get("/", { Cookie: invPass })).status === 200, "invite pass opens the app");
ok((await get("/i/" + link.slice(3, -2) + "xx")).status === 403, "altered invite refused");
// S1: only a real pass opens the site, never another signed token used as the cookie
ok((await get("/", { Cookie: "pearls_pass=" + link.slice(3) })).status === 401, "invite link token as a cookie refused");
ok((await get("/", { Cookie: await forged({ t: "dev", id: "d1" }) })).status === 401, "device token as a cookie refused");
ok((await get("/", { Cookie: await forged({ k: "csrf", e: "x" }) })).status === 401, "form token as a cookie refused");
ok((await get("/", { Cookie: await forged({ via: "access", h: "abc", site: "study" }) })).status === 401, "a pass for another site refused");
r = await get("/", { Cookie: await forged({ via: "access", h: "abc" }) });
ok(r.status === 200 && /site/.test(Buffer.from((passOf(r) || "").split("=")[1]?.split(".")[0] || "", "base64url").toString()), "an older pass still works and is given its site");
ok((await get("/", { Cookie: await forged({ via: "invite", id: "nope" }) })).status === 401, "a pass for an invite that doesn't exist refused");
ok((await get("/", { Cookie: "pearls_pass=%E0%A4%A" })).status === 401, "a broken cookie is a 401, not an error");

html = await (await get("/admin", adm)).text();
ok(/opened 1×/.test(html), "admin sees the link was opened");
const id = html.match(/name="cancel" value="([^"]+)"/)?.[1];
await adminPost(adm, { cancel: id });
ok((await get(link)).status === 403, "cancelled link refused");
ok((await get("/", { Cookie: invPass })).status === 401, "cancelling also signs that person out");
ok((await get("/", { Cookie: readerPass })).status === 200, "Access pass unaffected");
// A tester is never an admin, and loses the site when removed
ok((await get("/admin?view=reports", { "Cf-Access-Jwt-Assertion": await jwt("reader@x.org"), Cookie: readerPass })).status === 403, "a tester is kept out of the reader reports");
r = await fetch(base + "/admin", { method: "POST", headers: { "Cf-Access-Jwt-Assertion": await jwt("reader@x.org"), Cookie: readerPass, Origin: base }, body: new URLSearchParams({ testers: "evil@x.org" }) });
ok(r.status === 403, "a tester cannot add testers");
ok(!(await (await get("/admin", adm)).text()).includes("evil@x.org"), "nothing was added by the tester");
const tkey = (await (await get("/admin", adm)).text()).match(/reader@x\.org<\/b>[\s\S]*?name="untest" value="([0-9a-f]+)"/)?.[1];
ok(tkey, "admin sees Remove for each tester");
{
  const tmp = await sign(SECRET, { via: "access", h: "ffff", tester: 1, site: "main", exp: Date.now() + DAY });
  ok((await get("/", { Cookie: "pearls_pass=" + tmp })).status === 401, "a tester pass with no tester on file is refused");
}
r = await adminPost(adm, { untest: tkey });
ok((await r.text()).includes("Tester removed"), "admin removes a tester");
ok((await get("/signin", { "Cf-Access-Jwt-Assertion": await jwt("other@x.org") })).status === 302, "another tester is unaffected");
r = await get("/signin", { "Cf-Access-Jwt-Assertion": await jwt("reader@x.org") });
ok(r.status === 403, "a removed tester cannot sign in again");
await adminPost(adm, { testers: "reader@x.org" });
// S9: an admin can sign one Access reader out early; signing in again gives a new pass that works
const readerPass2 = passOf(await get("/signin", { "Cf-Access-Jwt-Assertion": await jwt("reader@x.org") }));
r = await adminPost(adm, { signout: "Reader@x.org" });
ok(r.status === 200 && (await r.text()).includes("is signed out"), "admin signs a reader out");
ok((await get("/", { Cookie: readerPass2 })).status === 401, "that reader's pass no longer opens the site");
await new Promise(res => setTimeout(res, 20));
const again = passOf(await get("/signin", { "Cf-Access-Jwt-Assertion": await jwt("reader@x.org") }));
ok(again && (await get("/", { Cookie: again })).status === 200, "signing in again works");

// shared password
r = await get("/");
ok((await r.text()).includes('name="password"'), "gate shows the password form");
const post = (pw, ip = "1.1.1.1") => fetch(base + "/password", { method: "POST", redirect: "manual", headers: { "CF-Connecting-IP": ip }, body: new URLSearchParams({ password: pw }) });
r = await post("wrong");
ok(r.status === 401 && !passOf(r), "wrong password refused");
r = await post(" open-sesame ");
const pwPass = passOf(r);
ok(r.status === 303 && pwPass, "right password sets a pass");
ok((await get("/", { Cookie: pwPass })).status === 200, "password pass opens the app");
ok((await get("/app.js", { Cookie: pwPass })).status === 200, "password pass opens static files");
let last; for (let i = 0; i < 9; i++) last = await post("bad" + i, "2.2.2.2");
ok(last.status === 429, "too many wrong tries are limited");
ok((await post("open-sesame", "2.2.2.2")).status === 429, "limit holds even for the right password");

// The privacy policy is open even while the site is private (the app stores link to it), still noindex.
r = await get("/privacy");
ok(r.status === 200 && (await r.text()).includes("privacy policy") && r.headers.get("x-robots-tag")?.includes("noindex"), "privacy page open, noindex");
// SITE_PUBLIC opens the site but keeps search engines out until SITE_INDEX is set as well (the middleware, called directly).
const { onRequest } = await import("./functions/_middleware.js");
const stub = () => new Response("app", { status: 200 });
const call = env => onRequest({ request: new Request("https://x.test/"), env, next: async () => stub() });
r = await call({ SITE_PUBLIC: "1" });
ok(r.status === 200 && r.headers.get("x-robots-tag")?.includes("noindex"), "public: open but noindex");
r = await call({ SITE_PUBLIC: "1", SITE_INDEX: "1" });
ok(r.status === 200 && !r.headers.get("x-robots-tag"), "public + SITE_INDEX: indexable");
r = await onRequest({ request: new Request("https://x.test/api/sync"), env: { SITE_PUBLIC: "1" }, next: async () => stub() });
ok(r.status === 410, "sync API off unless SYNC_ON");
// S9: PASS_SINCE withdraws every pass made before it
{
  const reqWith = c => new Request("https://x.test/", { headers: { Cookie: c } });
  const oldPass = await forged({ via: "access", h: "a", site: "main", made: Date.now() - 5 * DAY });
  const env = { SESSION_SECRET: SECRET, PASS_SINCE: new Date(Date.now() - DAY).toISOString() };
  ok((await onRequest({ request: reqWith(oldPass), env, next: async () => stub() })).status === 401, "PASS_SINCE refuses an older pass");
  const newPass = await forged({ via: "access", h: "a", site: "main", made: Date.now() });
  ok((await onRequest({ request: reqWith(newPass), env, next: async () => stub() })).status === 200, "PASS_SINCE keeps a newer pass");
}
// S6: security headers on every answer, a content security policy on pages
{
  const html = () => new Response("<!doctype html><script>window.A=1</script><p>x</p>", { headers: { "content-type": "text/html; charset=utf-8" } });
  r = await onRequest({ request: new Request("https://x.test/"), env: { SITE_PUBLIC: "1" }, next: async () => html() });
  const csp = r.headers.get("content-security-policy") || "";
  const want = "'sha256-" + Buffer.from(await C.subtle.digest("SHA-256", Buffer.from("window.A=1"))).toString("base64") + "'";
  ok(csp.includes(want) && /frame-ancestors 'self'/.test(csp) && /object-src 'none'/.test(csp) && !/script-src[^;]*unsafe-inline/.test(csp), "page CSP hashes its own inline script");
  ok(r.headers.get("x-content-type-options") === "nosniff" && r.headers.get("x-frame-options") === "SAMEORIGIN"
    && r.headers.get("referrer-policy") && /geolocation=\(\)/.test(r.headers.get("permissions-policy") || ""), "security headers set");
  ok((await r.text()).includes("window.A=1"), "page body unchanged");
  const stamp = new Response("x", { headers: { "content-type": "application/javascript" } });
  const v = Buffer.from(await C.subtle.digest("SHA-256", Buffer.from("x"))).toString("hex").slice(0, 10);
  r = await onRequest({ request: new Request("https://x.test/a.js?v=" + v, { headers: { Cookie: await forged({ via: "access", h: "a", site: "main" }) } }),
    env: { SESSION_SECRET: SECRET }, next: async () => stamp });
  ok(/^private/.test(r.headers.get("cache-control") || "") && !r.headers.get("content-security-policy"), "a stamped file on the private site is kept privately, no CSP on scripts");
}
r = await call({ SESSION_SECRET: "s", SITE_INDEX: "1" });
ok(r.status === 401 && r.headers.get("x-robots-tag")?.includes("noindex"), "SITE_INDEX alone opens nothing");

dev.kill(); certSrv.close();
console.log(`webauth: ${pass}/${n}`);
process.exit(pass === n ? 0 : 1);
