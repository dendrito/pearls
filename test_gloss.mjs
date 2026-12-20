// /api/gloss (study site): the cache key carries the section text, and the daily ceiling is reserved before the model is
// asked. Offline, with a stand-in KV and model.   node test_gloss.mjs   (must end "gloss: 7/7")
import { onRequestPost } from "./functions/api/gloss.js";
const mem = new Map();
const kv = { get: async k => mem.get(k) ?? null, put: async (k, v) => mem.set(k, v), delete: async k => mem.delete(k),
  list: async ({ prefix }) => ({ keys: [...mem.keys()].filter(k => k.startsWith(prefix)).map(name => ({ name })), list_complete: true }) };
let calls = 0;
globalThis.fetch = async () => { calls++; return new Response(JSON.stringify({ stop_reason: "end_turn", content: [{ type: "text", text: JSON.stringify({ words: [{ w: "שבת", tr: "shabbat", g: "Sabbath" }] }) }] })); };
const env = { PEARLS_EDITION: "study", ANTHROPIC_API_KEY: "x", GLOSS: kv, GLOSS_PER_DAY: "3" };
const req = b => ({ request: new Request("https://x/api/gloss", { method: "POST", body: JSON.stringify(b) }), env });
let ok = 0, n = 0; const t = (c, m) => { n++; if (c) ok++; else console.log("FAIL", m); };
const base = { id: "01-01", sec: "1", lang: "en", words: ["שבת"], text: "שבת שלום" };
let r = await onRequestPost(req(base)); t(r.status === 200 && calls === 1, "first call asks the model");
r = await onRequestPost(req(base)); t(r.status === 200 && calls === 1, "same text: cached");
r = await onRequestPost(req({ ...base, text: "שבת אחרת" })); t(r.status === 200 && calls === 2, "other text: other key, not the cached answer of the real text");
r = await onRequestPost(req({ ...base, lang: "es" })); t(r.status === 400, "not English: refused");
r = await onRequestPost(req({ ...base, words: ["חמץ"] })); t(r.status === 400 && calls === 2, "a word not in the text: refused");
const res = await Promise.all([1,2,3,4,5,6].map(i => onRequestPost(req({ ...base, text: "שבת " + "א".repeat(i) }))));
t(calls <= 3, "daily ceiling holds under a burst: " + calls);
t(res.some(x => x.status === 429), "burst gets 429");
console.log(`gloss: ${ok}/${n}`);
