// /api/quiz?s=BB-CC-SS: Har Bracha's own question under a Hebrew section, from the quiz on ph.yhb.org.il (22 Dec 2026).
// Their site sends malformed CORS headers, so the website asks through here, one section at a time, and nothing is
// stored or cached: the question, the check of the answer and their limits all stay with Har Bracha.
// GET gives the question; POST {version, answer_id} gives whether it was right. X-PH-Actor is the random number the
// reader's browser keeps for this (their API requires one); it is passed on and nothing else about the reader is.
const BASE = "https://ph.yhb.org.il/wp-json/ph-quiz/v1/questions/he/";
const UA = "Pearls (web; https://pearlsph.com)";
const ACTOR = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;

const json = (body, status, extra) => new Response(JSON.stringify(body), { status,
  headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store", ...extra } });

async function ask(request, body) {
  const s = new URL(request.url).searchParams.get("s") || "", actor = request.headers.get("X-PH-Actor") || "";
  if (!/^\d\d-\d\d-\d\d$/.test(s) || !ACTOR.test(actor)) return json({ code: "bad_request" }, 400);
  const headers = { "User-Agent": UA, "Accept": "application/json", "X-PH-Quiz-Mode": "live", "X-PH-Actor": actor };
  if (body) headers["Content-Type"] = "application/json";
  let r, text;
  try {
    r = await fetch(BASE + s + (body ? "/answer" : ""), { method: body ? "POST" : "GET", headers, body, redirect: "manual" });
    text = await r.text();
  } catch { return json({ code: "unreachable" }, 502); }
  let data; try { data = JSON.parse(text); } catch { return json({ code: "unreachable" }, 502); }
  if (r.status >= 300 && r.status < 400) return json({ code: "unreachable" }, 502);
  const wait = r.headers.get("Retry-After") || data?.data?.retry_after;
  return json(data, r.status, wait ? { "Retry-After": String(wait) } : {});
}

export const onRequestGet = ({ request }) => ask(request);

export async function onRequestPost({ request }) {
  let b; try { b = JSON.parse((await request.text()).slice(0, 300)); } catch { return json({ code: "bad_request" }, 400); }
  if (!/^[1-9]\d{0,19}$/.test(b?.version) || !/^[0-9a-f]{32}$/.test(b?.answer_id)) return json({ code: "bad_request" }, 400);
  return ask(request, JSON.stringify({ version: b.version, answer_id: b.answer_id }));
}
