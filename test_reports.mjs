import { addTester } from "./test_addtester.mjs";
// Reader reports: the API (limits, spam, CORS), the /admin inbox (approve, edit, set aside, export), a browser
// sending one from a chapter, and tools/apply_reports.py on the export.
//   WRANGLER=/path/to/wrangler NODE_PATH=$(npm root -g) node test_reports.mjs     (must end "reports: N/N")
//   SHOTS=dir also saves screenshots.
import { spawn, execFileSync } from "node:child_process";
import http from "node:http";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { webcrypto as C } from "node:crypto";
import { createRequire } from "node:module";
const { chromium } = createRequire(import.meta.url)("playwright");

let pass = 0, n = 0;
const ok = (c, msg) => { n++; if (c) pass++; else console.log("FAIL", msg); };
const sleep = ms => new Promise(r => setTimeout(r, ms));

const W = process.env.WRANGLER || "npx wrangler";
const PORT = 8798, CERTS = 8797, base = `http://localhost:${PORT}`;
const b64u = b => Buffer.from(b).toString("base64url");
const kp = await C.subtle.generateKey({ name: "RSASSA-PKCS1-v1_5", modulusLength: 2048, publicExponent: new Uint8Array([1, 0, 1]), hash: "SHA-256" }, true, ["sign", "verify"]);
const jwk = { ...(await C.subtle.exportKey("jwk", kp.publicKey)), kid: "k1" };
const certSrv = http.createServer((q, r) => { r.setHeader("Content-Type", "application/json"); r.end(JSON.stringify({ keys: [jwk] })); }).listen(CERTS);
async function jwt(email) {
  const h = b64u(JSON.stringify({ alg: "RS256", kid: "k1" })), c = b64u(JSON.stringify({ email, aud: ["AUD1"], iss: "https://team.cloudflareaccess.com", exp: Date.now() / 1000 + 600 }));
  return h + "." + c + "." + b64u(await C.subtle.sign("RSASSA-PKCS1-v1_5", kp.privateKey, Buffer.from(h + "." + c)));
}
const vars = { SESSION_SECRET: "test-secret-0123456789", ACCESS_TEAM: "team", ACCESS_AUD: "AUD1", ADMIN_EMAILS: "admin@x.org", ACCESS_CERTS_URL: `http://localhost:${CERTS}/` };
const args = ["pages", "dev", "www", "--port", String(PORT), "--kv", "INVITES", ...Object.entries(vars).flatMap(([k, v]) => ["--binding", `${k}=${v}`])];
fs.rmSync(".wrangler/state", { recursive: true, force: true });
const [cmd, ...pre] = W.split(" ");
const dev = spawn(cmd, [...pre, ...args], { stdio: "ignore", env: { ...process.env, WRANGLER_SEND_METRICS: "false" } });
for (let i = 0; i < 60; i++) { try { await fetch(base + "/signout"); break; } catch { await sleep(1000); } }

// Every report carries a ticket from GET /api/report, at least 2.5 seconds old, and a small proof of work over its words
// (webauth/reports.js). Tickets are fetched once per address and aged together, so the test waits only once.
const { reportDigest, powOk, fenceSafe } = await import("./webauth/reports.js");
const tickets = {};
const ticketFor = async ip => {
  if (!tickets[ip]) { tickets[ip] = (async () => { const t = await (await fetch(base + "/api/report", { headers: { "CF-Connecting-IP": ip } })).json(); await sleep(t.wait + 200); return t; })(); }
  return tickets[ip];
};
const solve = async (c, body) => { const d = await reportDigest(body); for (let k = 0; ; k++) if (await powOk(c, d, k)) return k; };
const rawSend = (body, ip, headers = {}) => fetch(base + "/api/report", { method: "POST",
  headers: { "Content-Type": "application/json", "CF-Connecting-IP": ip, ...headers }, body: JSON.stringify(body) });
const send = async (body, ip = "10.0.0.1", headers = {}) => { const { c } = await ticketFor(ip); return rawSend({ ...body, pow: { c, n: await solve(c, body) } }, ip, headers); };
const good = { kind: "translation", ch: "06-01", sec: 1, lang: "en", text: "ai", scheme: "neo", quote: "equal to all the mitzvot", fix: "equivalent to all the mitzvot", note: "Closer to the Hebrew", ms: 9000, app: { ver: "2.6.5", shell: "android" } };
const adm = { "Cf-Access-Jwt-Assertion": await jwt("admin@x.org") };
const inbox = async (tab = "new") => (await fetch(base + "/admin?view=reports&tab=" + tab, { headers: adm })).text();

/* ---- the API ---- */
let r = await send(good), j = await r.json();
ok(r.status === 200 && j.ok && j.id, "an app with no account can send a report");
ok(r.headers.get("access-control-allow-origin") === "*", "reports answer the apps (CORS)");
const pf = await fetch(base + "/api/report", { method: "OPTIONS", headers: { Origin: "https://appassets.androidplatform.net", "Access-Control-Request-Method": "POST", "Access-Control-Request-Headers": "content-type" } });
ok(pf.status === 204, "CORS preflight for reports");
j = await (await send({ ...good, website: "http://spam.example", note: "BUY NOW" })).json();
ok(j.ok && !j.id, "the hidden field: answered as if sent, but not kept");
j = await (await send({ ...good, ms: 300, note: "too quick" })).json();
ok(j.ok && !j.id, "a form filled in under 2.5 seconds is not kept");
ok((await send({ ...good, quote: "", fix: "", note: "" })).status === 400, "an empty report is refused");
ok((await send({ ...good, ch: "" })).status === 400, "a passage report needs its chapter");
ok((await send({ kind: "message", note: "Thank you for Pearls!", ms: 5000, contact: "reader@x.org" })).status === 200, "a message needs no chapter");
ok((await send({ ...good, note: "x".repeat(20000) })).status === 413, "an oversize report is refused");
let last;
for (let i = 0; i < 14; i++) last = await send({ ...good, note: "flood " + i }, "10.9.9.9");
ok(last.status === 429, "one address can't send more than a dozen a day");
ok((await send(good, "10.0.0.2")).status === 200, "another address still can");
// S2: the bot checks are the server's own, and the daily limit holds when everything arrives at once
r = await rawSend(good, "10.0.0.3");
ok(r.status === 400 && /update Pearls/.test((await r.json()).error), "a report with no ticket is refused, saying to update");
{ const { c } = await ticketFor("10.0.0.4"), d = await reportDigest(good); let k = 0; while (await powOk(c, d, k)) k++;
  r = await rawSend({ ...good, pow: { c, n: k } }, "10.0.0.4"); }
ok(r.status === 409, "a wrong proof of work is refused");
{ const { c } = await ticketFor("10.0.0.5"); r = await rawSend({ ...good, pow: { c, n: await solve(c, good) } }, "10.0.0.6"); }
ok(r.status === 409, "a ticket from another address is refused");
{ const t = await (await fetch(base + "/api/report", { headers: { "CF-Connecting-IP": "10.0.0.8" } })).json();
  r = await rawSend({ ...good, pow: { c: t.c, n: await solve(t.c, good) } }, "10.0.0.8"); }
ok(r.status === 409, "a ticket used at once (before 2.5 seconds) is refused");
{ const { c } = await ticketFor("10.0.0.9"); const n0 = await solve(c, good);
  r = await rawSend({ ...good, note: "other words", pow: { c, n: n0 } }, "10.0.0.9"); }
ok(r.status === 409, "a proof made for other words is refused");
{ const bodies = Array.from({ length: 30 }, (_, i) => ({ ...good, note: "burst " + i }));
  await ticketFor("10.7.7.7");
  const res = await Promise.all(bodies.map(b => send(b, "10.7.7.7")));
  const kept = res.filter(x => x.status === 200).length;
  ok(kept > 0 && kept <= 12, `30 reports at once from one address: at most a dozen kept (kept ${kept})`); }
ok(fenceSafe("```js\n@all <b>") === "\\u0060\\u0060\\u0060js\n\\u0040all \\u003cb>", "a report quoted on GitHub can't close its code block, mention anyone or open a tag");
const page0 = await inbox();
ok(!page0.includes("BUY NOW") && !page0.includes("too quick"), "spam is not in the inbox");

/* ---- the inbox ---- */
ok((await fetch(base + "/admin?view=reports")).status === 403, "the inbox is the admin's only");
ok((await fetch(base + "/admin?view=reports", { headers: { "Cf-Access-Jwt-Assertion": await jwt("someone@x.org") } })).status === 403, "not for other signed-in readers either");
ok(page0.includes("equal to all the mitzvot") && page0.includes("Closer to the Hebrew") && page0.includes("android 2.6.5"), "the inbox shows the words, the note and the app");
ok(page0.includes("Thank you for Pearls!") && !page0.includes("reader@x.org"), "messages show, and a reply address sent anyway is not kept");
const ids = [...page0.matchAll(/name="id" value="([^"]+)"/g)].map(m => m[1]);
const idOf = txt => { const i = page0.indexOf(txt); return [...page0.slice(0, i).matchAll(/id="r-([^"]+)"/g)].pop()[1]; };
const repId = idOf("Closer to the Hebrew"), msgId = idOf("Thank you for Pearls!");
ok(ids.length >= 3, "each report has its own form");
const csrf = page0.match(/name="csrf" value="([^"]+)"/)?.[1];
const post = (form, headers = {}) => fetch(base + "/admin?view=reports", { method: "POST", headers: { ...adm, Origin: base, ...headers }, body: new URLSearchParams({ csrf, ...form }) });
ok((await fetch(base + "/admin?view=reports", { method: "POST", headers: { ...adm, Origin: base }, body: new URLSearchParams({ id: "x", act: "approve" }) })).status === 403, "an inbox post without its form token is refused");
ok((await post({ id: repId, act: "approve" }, { Origin: "https://evil.example" })).status === 403, "a cross-site approve is refused");
r = await post({ id: repId, act: "approve", find: "equal to all the mitzvot", fixed: "equivalent to all the mitzvot", rule: "שקולה is 'equivalent', not 'equal'", target: "ai" });
ok(r.status === 200 && (await r.text()).includes("Approved."), "approve, with the fix and a rule");
await post({ id: msgId, act: "reject", reason: "A thank-you" });
const flood = idOf("flood 0");
await post({ id: flood, act: "delete" });
const approvedTab = await inbox("approved");
ok(approvedTab.includes("Closer to the Hebrew") && !approvedTab.includes("Thank you for Pearls!"), "the Approved tab holds the approved one");
ok((await inbox("rejected")).includes("A thank-you"), "set aside, with its reason");
ok(!(await inbox("all")).includes(`id="r-${flood}"`), "delete removes a report");
ok(approvedTab.includes("Download the approved fixes (1)"), "the inbox offers the approved list");
r = await fetch(base + "/admin?view=reports&export=approved", { headers: adm });
const exp = await r.json();
ok(/attachment; filename="pearls-approved-reports-/.test(r.headers.get("content-disposition") || ""), "the list downloads as a file");
ok(exp.format === "pearls-reports/1" && exp.reports.length === 1 && exp.reports[0].fix === "equivalent to all the mitzvot" && exp.reports[0].rule.includes("שקולה") && !JSON.stringify(exp).includes("@x.org"),
  "the file holds the approved fix and its rule, and no email");
ok((await fetch(base + "/admin?view=reports&export=approved")).status === 403, "the file is the admin's only");
await post({ act: "applied-all" });
ok((await inbox("applied")).includes("Closer to the Hebrew") && !(await inbox("approved")).includes("Closer to the Hebrew"), "Mark all approved as applied empties the waiting list");

/* ---- a reader in the browser ---- */
await addTester(base, await jwt("admin@x.org"), "reader@x.org");
const passCookie = (await fetch(base + "/signin", { headers: { "Cf-Access-Jwt-Assertion": await jwt("reader@x.org") }, redirect: "manual" })).headers.get("set-cookie").match(/pearls_pass=([^;]+)/)[1];
const browser = await chromium.launch();
const errors = [];
const ctx = await browser.newContext({ viewport: { width: 420, height: 860 }, deviceScaleFactor: process.env.SHOTS ? 2 : 1 });
await ctx.addCookies([{ name: "pearls_pass", value: passCookie, url: base }]);
await ctx.addInitScript(() => { window.PEARLS_REPORT_BASE = ""; window.PEARLS_SYNC_MODE = { base: "", token: false }; if (!localStorage.getItem("pearls:interests")) localStorage.setItem("pearls:interests", '["shabbat"]'); });
const page = await ctx.newPage();
page.on("pageerror", e => errors.push(String(e)));
const shot = async name => { if (!process.env.SHOTS) return; await sleep(500); await page.screenshot({ path: path.join(process.env.SHOTS, name) }); };
await page.goto(base + "/#ch-06-01");
await page.waitForSelector("#sec-2 .sectools [data-act=reportsec]", { timeout: 20000 });
ok(await page.isVisible("#sec-2 [data-act=reportsec]"), "every section has a Report button");
// select a few words in section 2
const picked = await page.evaluate(() => {
  const p = document.querySelector("#sec-2 .ai-sec p"); const tn = [...p.childNodes].find(x => x.nodeType === 3 && x.nodeValue.trim().length > 30);
  const rg = document.createRange(); const st = tn.nodeValue.search(/\S/); rg.setStart(tn, st); rg.setEnd(tn, st + 24);
  const s = getSelection(); s.removeAllRanges(); s.addRange(rg); return String(s);
});
await page.waitForSelector(".reppill:not([hidden])", { timeout: 3000 }).catch(() => {});
ok(await page.isVisible(".reppill"), "selecting words offers “Report these words”");
await shot("report-pill.png");
await page.click(".reppill");
await page.waitForSelector("#repQuote");
ok((await page.inputValue("#repQuote")) === picked.trim(), "the selected words fill the report");
ok((await page.textContent(".dialog")).includes("AI translation"), "the form says it's an AI translation");
await page.click('[data-kind="typo"]');
await page.fill("#repFix", "a corrected phrase");
await page.fill("#repNote", "Seen on my phone");
await shot("report-form.png");
await sleep(2600);   // a person takes more than 2.5 seconds
await page.click(".dialog [data-ok]");
await page.waitForSelector(".toast", { timeout: 15000 });
ok((await page.textContent(".toast")).includes("Thank you"), "the reader is thanked");
const after = await inbox();
ok(after.includes("Seen on my phone") && !after.includes("reader@x.org") && after.includes("06-01 §2") && after.includes("Typo"), "it arrives with its chapter, section and kind, and no name or email");

// offline: the report waits on the device and goes when the connection is back
await ctx.setOffline(true);
await page.click("#sec-3 [data-act=reportsec]");
await page.fill("#repQuote", "words while offline");
await sleep(2600);
await page.click(".dialog [data-ok]");
await page.waitForSelector(".toast");
await page.waitForFunction(() => [...document.querySelectorAll(".toast")].some(t => /online/.test(t.textContent)), null, { timeout: 8000 }).catch(() => {});
ok(await page.evaluate(() => [...document.querySelectorAll(".toast")].some(t => t.textContent.includes("when you're online"))), "offline: the report waits");
ok(await page.evaluate(() => JSON.parse(localStorage.getItem("pearls:reportOutbox") || "[]").length === 1), "it is kept on the device");
await ctx.setOffline(false);
await page.evaluate(() => window.dispatchEvent(new Event("online")));
await page.waitForFunction(() => JSON.parse(localStorage.getItem("pearls:reportOutbox") || "[]").length === 0, null, { timeout: 15000 }).catch(() => {});
ok(await page.evaluate(() => JSON.parse(localStorage.getItem("pearls:reportOutbox") || "[]").length === 0) && (await inbox()).includes("words while offline"), "and is sent when the connection is back");

// Contact us, from Settings
await page.click('[data-act="spelling"]');
await page.click("[data-sgtab=more]");
await page.click("[data-contact]");
await page.waitForSelector("#repNote");
ok(!(await page.$("#repQuote")) && !(await page.$("#repContact")) && (await page.textContent(".dialog h3")) === "Contact us", "Settings → Contact us asks only for a message, and no email");
await page.fill("#repNote", "A general question");
await shot("report-contact.png");
await page.click(".dialog [data-x]");
if (process.env.SHOTS) {
  const ap = await ctx.newPage(); await ap.setExtraHTTPHeaders(adm); await ap.goto(base + "/admin?view=reports");
  await ap.click("details >> nth=0"); await sleep(300); await ap.screenshot({ path: path.join(process.env.SHOTS, "admin-inbox.png"), fullPage: false });
}
ok(!errors.length, "no page errors: " + errors.join(" | "));
await browser.close();

/* ---- applying the approved list (in a copy of work/, so the real files stay as they are) ---- */
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "pearls-rep-"));
fs.mkdirSync(path.join(tmp, "tools")); fs.cpSync("work", path.join(tmp, "work"), { recursive: true });
fs.copyFileSync("tools/apply_reports.py", path.join(tmp, "tools/apply_reports.py"));
fs.writeFileSync(path.join(tmp, "approved.json"), JSON.stringify(exp));
const py = (...a) => execFileSync("python3", ["-I", path.join(tmp, "tools/apply_reports.py"), path.join(tmp, "approved.json"), ...a], { encoding: "utf8" });
let out = py();
ok(/\[changed\] 06-01 §1/.test(out) && out.includes("looking only"), "a look first says what would change");
ok(fs.readFileSync(path.join(tmp, "work/en/06-01.json"), "utf8").includes("equal to all the mitzvot"), "looking changes nothing");
const before = fs.readFileSync(path.join(tmp, "work/en/06-01.json"), "utf8");
out = py("--write");
const now = fs.readFileSync(path.join(tmp, "work/en/06-01.json"), "utf8");
ok(now.includes("equivalent to all the mitzvot") && !now.includes("equal to all the mitzvot in the Torah"), "--write applies the approved fix");
ok(now.split("\n").length === before.split("\n").length, "the file keeps its layout (one line changes)");
ok(fs.readFileSync(path.join(tmp, "work/TRANSLATE.md"), "utf8").includes("שקולה is 'equivalent', not 'equal'"), "the rule joins the translation brief");
ok(fs.readFileSync(path.join(tmp, "work/corrections/applied.jsonl"), "utf8").includes(exp.reports[0].id), "the ledger records it");
ok(/0 to do/.test(py("--write")), "a report is never applied twice");
fs.rmSync(tmp, { recursive: true, force: true });

dev.kill(); certSrv.close();
console.log(`reports: ${pass}/${n}`);
process.exit(pass === n ? 0 : 1);
