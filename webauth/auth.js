// Sign-in for the web edition (pearls.pages.dev). Two ways in, one pass:
//   1. Cloudflare Access (Google or an emailed code) on /signin and /admin. We verify Access's JWT ourselves.
//   2. A personal invite link /i/<token>, made on /admin and stored in the INVITES KV namespace, so it can be revoked.
// Either one sets the same signed, HttpOnly cookie ("pearls_pass") for PASS_DAYS.
// Settings (Pages → Settings → Variables and secrets / Bindings):
//   SESSION_SECRET  secret, long random string (signs the pass and invite links; changing it signs everyone out)
//   ACCESS_TEAM     your Zero Trust team name (the "xyz" in xyz.cloudflareaccess.com)
//   ACCESS_AUD      the Access application's Audience (AUD) tag
//   ADMIN_EMAILS    comma-separated emails allowed on /admin
//   ACCESS_CERTS_URL  (tests only) where to fetch Access's signing keys
//   SITE_PASSWORD   secret, optional: one shared password (functions/password.js). Changing it signs out everyone who used the old one.
//   INVITES         KV namespace binding (invite links; without it /admin cannot make links)
//   PASS_SINCE      optional: a date (2026-12-20 or 2026-12-20T15:00Z). Every pass made before it stops working, on this
//                   site only, without changing SESSION_SECRET (which would also cancel every invite link)
//   PEARLS_EDITION  which site this is (main, study, review, candidate). A pass names its site and opens no other.
//
// Everything is signed with SESSION_SECRET, so each kind of token says what it is: a pass carries `via`, an invite
// link's token `k: "inv"`, a form token `k: "csrf"`, an app's old device token `t: "dev"`. readPass() takes only a pass,
// so an invite link's own token, or an app's device token, never opens the site (security audit S1, 20 Dec 2026).
export const PASS = "pearls_pass";
export const PASS_DAYS = 90;
const enc = new TextEncoder();

export const b64u = b => btoa(String.fromCharCode(...new Uint8Array(b))).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
export const unb64u = s => Uint8Array.from(atob(s.replace(/-/g, "+").replace(/_/g, "/") + "===".slice((s.length + 3) % 4)), c => c.charCodeAt(0));

async function hmacKey(secret) {
  return crypto.subtle.importKey("raw", enc.encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign", "verify"]);
}
export async function sign(secret, obj) {
  const body = b64u(enc.encode(JSON.stringify(obj)));
  const mac = await crypto.subtle.sign("HMAC", await hmacKey(secret), enc.encode(body));
  return body + "." + b64u(mac);
}
export async function unsign(secret, tok) {
  if (!tok || typeof tok !== "string") return null;
  const [body, mac] = tok.split(".");
  if (!body || !mac) return null;
  let ok = false;
  try { ok = await crypto.subtle.verify("HMAC", await hmacKey(secret), unb64u(mac), enc.encode(body)); } catch { return null; }
  if (!ok) return null;
  try {
    const o = JSON.parse(new TextDecoder().decode(unb64u(body)));
    if (o.exp && Date.now() > o.exp) return null;
    return o;
  } catch { return null; }
}

// A reader's sync records are filed under a one-way code of their sign-in email, never the email itself
// (Curió, 11 Dec 2026). It is a plain SHA-256, so it survives a new SESSION_SECRET.
export async function emailCode(email) {
  const h = new Uint8Array(await crypto.subtle.digest("SHA-256", enc.encode("pearls|" + String(email || "").trim().toLowerCase())));
  return [...h.slice(0, 16)].map(x => x.toString(16).padStart(2, "0")).join("");
}

export function cookie(req, name) {
  const m = (req.headers.get("Cookie") || "").match(new RegExp("(?:^|;\\s*)" + name + "=([^;]+)"));
  if (!m) return null;
  try { return decodeURIComponent(m[1]); } catch { return null; }   // a broken cookie counts as none, never a 500
}
// Which site a pass belongs to. The four Pages projects (main, study, review, candidate) may share SESSION_SECRET.
export const siteOf = env => String(env.PEARLS_EDITION || "main");
export async function passCookie(env, who, exp) {
  exp = exp || Date.now() + PASS_DAYS * 864e5;
  const tok = await sign(env.SESSION_SECRET, { ...who, site: siteOf(env), made: +who.made || Date.now(), exp });
  const age = Math.max(0, Math.round((exp - Date.now()) / 1000));
  return `${PASS}=${tok}; Path=/; Max-Age=${age}; HttpOnly; Secure; SameSite=Lax`;
}
// A pass from before 20 Dec 2026 (no site in it), made again with this site in and the same end date and made time.
export async function renewPass(env, p) {
  const { exp, site, made, ...who } = p;
  return passCookie(env, { ...who, made: madeAt(p) }, exp);
}
export const clearPass = `${PASS}=; Path=/; Max-Age=0; HttpOnly; Secure; SameSite=Lax`;

// A short fingerprint of the shared password (keyed with SESSION_SECRET), so a pass dies when the password changes.
export async function pwTag(env) {
  const mac = await crypto.subtle.sign("HMAC", await hmacKey(env.SESSION_SECRET), enc.encode("pw:" + (env.SITE_PASSWORD || "")));
  return b64u(mac).slice(0, 16);
}
// Constant-time-ish comparison of two strings, by comparing HMACs of both.
export async function sameSecret(env, a, b) {
  const k = await hmacKey(env.SESSION_SECRET);
  const [x, y] = await Promise.all([crypto.subtle.sign("HMAC", k, enc.encode(a)), crypto.subtle.sign("HMAC", k, enc.encode(b))]);
  const u = new Uint8Array(x), v = new Uint8Array(y);
  let d = 0; for (let i = 0; i < u.length; i++) d |= u[i] ^ v[i];
  return d === 0;
}

// When a pass was made. Passes from before 20 Dec 2026 have no `made`; they were all made PASS_DAYS before they end.
export const madeAt = p => +p.made || (+p.exp ? p.exp - PASS_DAYS * 864e5 : 0);
const since = env => { const t = env.PASS_SINCE ? Date.parse(env.PASS_SINCE) : NaN; return isNaN(t) ? 0 : t; };
// Someone signed in with Google or an email code can be signed out from /admin: out:<code> holds the time.
export const outKey = h => "out:" + h;
// Testers (Curió, 20 Dec 2026): people invited with their email on /admin. They sign in with Access's emailed code and
// need no site password. A tester is kept under tst:<emailCode> (the admin page shows the email; nothing else reads it).
// A tester is a reader and never an admin: /admin and the reader reports answer only to ADMIN_EMAILS (isAdmin).
export const testerKey = h => "tst:" + h;
export const normEmail = s => String(s || "").trim().toLowerCase();
export const looksLikeEmail = s => s.length <= 200 && /^[^\s@<>,;"']+@[^\s@<>,;"']+\.[^\s@<>,;"']+$/.test(s);
export async function isTester(env, email) {
  if (!env.INVITES || !email) return false;
  return !!(await env.INVITES.get(testerKey(await emailCode(email)), { cacheTtl: 60 }));
}

// The pass is valid if its signature holds, it is a pass (not another kind of signed token), it is for this site, it
// was made after PASS_SINCE and after any withdrawal on /admin, and, for an invite, the invite is still in KV.
// Passes made before 20 Dec 2026 name no site; they still work (nobody is signed out) and middleware renews them
// with the site in, so each carries over to no other site from then on.
export async function readPass(req, env) {
  const p = await unsign(env.SESSION_SECRET, cookie(req, PASS));
  if (!p || typeof p !== "object") return null;
  if (!["access", "password", "invite"].includes(p.via) || p.t || (p.k && p.k !== "pass")) return null;
  if (p.site != null && p.site !== siteOf(env)) return null;
  if (madeAt(p) < since(env)) return null;
  if (p.via === "access" && p.h && env.INVITES) {
    const out = +(await env.INVITES.get(outKey(p.h), { cacheTtl: 60 }) || 0);
    if (out && madeAt(p) <= out) return null;
  }
  if (p.tester) {   // a tester's pass lasts only while they are still on the Testers list
    if (!env.INVITES || !p.h || !(await env.INVITES.get(testerKey(p.h), { cacheTtl: 60 }))) return null;
  }
  if (p.via === "password") {
    if (!env.SITE_PASSWORD || p.pv !== await pwTag(env)) return null;
  }
  if (p.via === "invite") {
    if (!env.INVITES) return null;
    const rec = await env.INVITES.get("inv:" + p.id, { cacheTtl: 60 });
    if (!rec) return null;
  }
  return p;
}

// Cloudflare Access JWT (RS256), from the Cf-Access-Jwt-Assertion header. Checks signature, issuer, audience, expiry.
let certCache = { at: 0, keys: null };
export async function accessEmail(req, env, fetchCerts) {
  const jwt = req.headers.get("Cf-Access-Jwt-Assertion") || cookie(req, "CF_Authorization");
  if (!jwt || !env.ACCESS_TEAM || !env.ACCESS_AUD) return null;
  const parts = jwt.split(".");
  if (parts.length !== 3) return null;
  let head, claims;
  try { head = JSON.parse(new TextDecoder().decode(unb64u(parts[0]))); claims = JSON.parse(new TextDecoder().decode(unb64u(parts[1]))); } catch { return null; }
  if (head.alg !== "RS256") return null;
  const iss = `https://${env.ACCESS_TEAM}.cloudflareaccess.com`;
  if (claims.iss !== iss) return null;
  const auds = String(env.ACCESS_AUD).split(",").map(s => s.trim());
  if (![].concat(claims.aud).some(a => auds.includes(a))) return null;
  if (!claims.exp || Date.now() / 1000 > claims.exp) return null;
  if (!certCache.keys || Date.now() - certCache.at > 3600e3) {
    const r = await (fetchCerts || fetch)(env.ACCESS_CERTS_URL || iss + "/cdn-cgi/access/certs");   // override: tests only
    if (!r.ok) return null;
    certCache = { at: Date.now(), keys: (await r.json()).keys || [] };
  }
  const jwk = certCache.keys.find(k => k.kid === head.kid);
  if (!jwk) return null;
  const key = await crypto.subtle.importKey("jwk", jwk, { name: "RSASSA-PKCS1-v1_5", hash: "SHA-256" }, false, ["verify"]);
  const ok = await crypto.subtle.verify("RSASSA-PKCS1-v1_5", key, unb64u(parts[2]), enc.encode(parts[0] + "." + parts[1]));
  return ok && claims.email ? String(claims.email).toLowerCase() : null;
}
// A form token for /admin, so a page elsewhere can't post to it (S11). Tied to the admin's email code, 12 hours.
export async function csrfToken(env, email) {
  return sign(env.SESSION_SECRET, { k: "csrf", e: await emailCode(email), exp: Date.now() + 12 * 36e5 });
}
export async function csrfOk(env, email, tok) {
  const t = await unsign(env.SESSION_SECRET, String(tok || ""));
  return !!t && t.k === "csrf" && t.e === await emailCode(email);
}
export const isAdmin = (env, email) => !!email && String(env.ADMIN_EMAILS || "").toLowerCase().split(",").map(s => s.trim()).includes(email);

export const esc = s => String(s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
export function page(title, body, status = 200, extra = {}) {
  return new Response(`<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="robots" content="noindex"><title>${esc(title)}</title><style>
:root{--bg:#12110F;--ink:#EFE7D8;--mute:#a79f90;--line:#3a362f;--acc:#EFE7D8}
@media (prefers-color-scheme:light){:root{--bg:#EFE7D8;--ink:#12110F;--mute:#5f584c;--line:#cfc5b2;--acc:#12110F}}
body{margin:0;background:var(--bg);color:var(--ink);font:16px/1.5 system-ui,sans-serif}
main{max-width:560px;margin:0 auto;padding:48px 16px}h1{font-size:26px;margin:0 0 8px}p{color:var(--mute)}
a.btn,button{display:inline-block;background:var(--acc);color:var(--bg);border:0;border-radius:8px;padding:10px 16px;font:inherit;text-decoration:none;cursor:pointer}
button.ghost{background:none;color:var(--ink);border:1px solid var(--line)}
input{font:inherit;padding:9px 10px;border:1px solid var(--line);border-radius:8px;background:none;color:var(--ink);width:100%;box-sizing:border-box}
table{width:100%;border-collapse:collapse;margin-top:16px}td{padding:8px 4px;border-top:1px solid var(--line);vertical-align:top;font-size:14px}
code{word-break:break-all;font-size:13px}.dot{display:inline-block;width:14px;height:14px;border-radius:50%;background:var(--ink);vertical-align:-1px;margin-right:6px}
</style></head><body><main>${body}</main></body></html>`, { status, headers: { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store", ...extra } });
}
