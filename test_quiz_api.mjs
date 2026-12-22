// /api/quiz (functions/api/quiz.js) passes one section's question and answer check to Har Bracha and nothing else.
// Their server is a stand-in. Must end "quiz api: N/N".
import { onRequestGet, onRequestPost } from "./functions/api/quiz.js";
let ok = 0, total = 0; const check = (c, label) => { total++; if (c) ok++; console.log(c ? "ok  " : "FAIL", label); };
const calls = []; let answer = () => new Response('{"version":"1"}');
globalThis.fetch = async (url, o) => { calls.push({ url, ...o }); return answer(); };
const actor = "12345678-1234-4123-8123-123456789012", id = "a".repeat(32);
const req = (s, o = {}) => new Request("https://pearlsph.com/api/quiz?s=" + s, { headers: { "X-PH-Actor": actor, cookie: "pass=secret" }, ...o });
let r = await onRequestGet({ request: req("05-12-01") });
check(r.status === 200 && calls[0].url === "https://ph.yhb.org.il/wp-json/ph-quiz/v1/questions/he/05-12-01", "asks for that section, in Hebrew");
check(calls[0].headers["X-PH-Actor"] === actor && calls[0].headers["X-PH-Quiz-Mode"] === "live" && !JSON.stringify(calls[0].headers).includes("secret"), "passes the random number, never the reader's cookie");
check(r.headers.get("cache-control") === "no-store", "nothing is cached");
for (const bad of ["1", "05-12-01/answer", "..%2F..%2Fusers", ""]) check((await onRequestGet({ request: req(bad) })).status === 400, `refuses section "${bad}"`);
check((await onRequestGet({ request: req("05-12-01", { headers: {} }) })).status === 400 && calls.length === 1, "refuses a missing number, without asking them");
r = await onRequestPost({ request: req("05-12-01", { method: "POST", body: JSON.stringify({ version: "886", answer_id: id, extra: 1 }) }) });
check(calls[1].url.endsWith("/05-12-01/answer") && calls[1].body === JSON.stringify({ version: "886", answer_id: id }), "sends only the version and the answer");
check((await onRequestPost({ request: req("05-12-01", { method: "POST", body: "x" }) })).status === 400 && calls.length === 2, "refuses a bad body");
answer = () => new Response('{"code":"ph_quiz_rate_limited","data":{"retry_after":30}}', { status: 429 });
r = await onRequestGet({ request: req("05-12-01") });
check(r.status === 429 && r.headers.get("Retry-After") === "30", "their limit and wait come through");
answer = () => new Response("<html>down</html>", { status: 200 });
check((await onRequestGet({ request: req("05-12-01") })).status === 502, "a page instead of an answer is a plain error");
console.log(`quiz api: ${ok}/${total}`); process.exit(ok === total ? 0 : 1);
