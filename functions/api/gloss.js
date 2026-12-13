// /api/gloss: the word-by-word layer for one section, for words the ready-made files (www/il/, tools/make_il.py) don't
// have, e.g. a section Har Bracha has revised since. Second site only. It needs the secret ANTHROPIC_API_KEY; without it
// it answers 503 and the page says the section isn't ready yet. What it writes is kept in KV (GLOSS, else INVITES), so a
// section is written once for everyone. The site's pass is checked by _middleware.js before this runs.
// Raw HTTP to the Messages API: Pages Functions here have no build step to bundle the SDK.
const MODEL = "claude-opus-5-5";
const LANG = { en: "English", es: "Spanish", pt: "Brazilian Portuguese", fr: "French" };
const SYSTEM = `You write the word-by-word layer of an interlinear reader for Peninei Halakha (Rabbi Eliezer Melamed, Yeshivat Har Bracha). For every word form in the list return one entry: w (exactly as given), tr, g.
tr: the word as read in this context, Sephardi transliteration (Modern London S&P): b for every bet, h for het, kh for khaf without dagesh, k for kaf with dagesh and qof, ts for tsadi, t for tav, v for consonant vav, y for consonant yod; no accents or dots; apostrophe for ayin/alef between vowels; one-letter prefixes joined with a hyphen (ve-ha-bayit, ba-shabbat); lowercase except names. The Name is read "Hashem", א-לוהים "Elokim". Abbreviations: the full reading. Letter numbers: the Hebrew number.
g: the word's meaning in this sentence, in {LANG}, 1 to 4 words (at most 6), with what its prefixes add. Translate only; no explanations or opinions. Keep Shabbat, Yom Tov, mitzva, halakha, berakha, muktzeh, eruv, Kohen and similar terms. Book and person names as names. Return every form once, in order.`;
const SCHEMA = { type: "object", additionalProperties: false, required: ["words"], properties: { words: { type: "array", items: {
  type: "object", additionalProperties: false, required: ["w", "tr", "g"], properties: { w: { type: "string" }, tr: { type: "string" }, g: { type: "string" } } } } } };
const json = (o, status = 200) => new Response(JSON.stringify(o), { status, headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store" } });

async function digest(s) {
  const b = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(s));
  return [...new Uint8Array(b)].slice(0, 12).map(x => x.toString(16).padStart(2, "0")).join("");
}

export async function onRequestPost({ request, env }) {
  if (env.PEARLS_EDITION !== "study") return json({ error: "off" }, 404);
  let q; try { q = await request.json(); } catch { return json({ error: "bad request" }, 400); }
  const id = String(q.id || ""), sec = String(q.sec || ""), lang = String(q.lang || "en");
  const words = Array.isArray(q.words) ? q.words.map(String).filter(w => /^[א-ת"']{1,30}$/.test(w)).slice(0, 400) : [];
  const text = String(q.text || "").slice(0, 20000);
  if (!/^\d\d-\d\d$/.test(id) || !/^\d{1,3}$/.test(sec) || !LANG[lang] || !words.length || !/[א-ת]/.test(text)) return json({ error: "bad request" }, 400);
  const kv = env.GLOSS || env.INVITES;
  const key = `gl1:${lang}:${id}:${sec}:${await digest(words.join(" "))}`;
  if (kv) { const hit = await kv.get(key); if (hit) return new Response(hit, { headers: { "content-type": "application/json; charset=utf-8" } }); }
  if (!env.ANTHROPIC_API_KEY) return json({ error: "not ready" }, 503);
  // a ceiling on what this can spend in a day (GLOSS_PER_DAY, default 300 sections)
  if (kv) {
    const day = `gl1:day:${new Date().toISOString().slice(0, 10)}`, n = +(await kv.get(day)) || 0;
    if (n >= (+env.GLOSS_PER_DAY || 300)) return json({ error: "limit" }, 429);
    await kv.put(day, String(n + 1), { expirationTtl: 172800 });
  }
  const r = await fetch("https://api.anthropic.com/v1/messages", {
    method: "POST",
    headers: { "x-api-key": env.ANTHROPIC_API_KEY, "anthropic-version": "2023-06-01", "content-type": "application/json" },
    body: JSON.stringify({
      model: env.GLOSS_MODEL || MODEL, max_tokens: 32000,
      output_config: { effort: "low", format: { type: "json_schema", schema: SCHEMA } },
      system: SYSTEM.replace("{LANG}", LANG[lang]),
      messages: [{ role: "user", content: `Section ${id}-${sec.padStart(2, "0")}:\n\n${text}\n\nWord forms (${words.length}):\n${words.join("\n")}` }]
    })
  });
  if (!r.ok) return json({ error: "model " + r.status }, 502);
  const m = await r.json();
  if (m.stop_reason !== "end_turn") return json({ error: m.stop_reason || "no answer" }, 502);
  let out; try { out = JSON.parse((m.content || []).filter(b => b.type === "text").map(b => b.text).join("")); } catch { return json({ error: "bad answer" }, 502); }
  const body = JSON.stringify({ words: (out.words || []).filter(w => w && w.w).map(w => ({ w: String(w.w), tr: String(w.tr || ""), g: String(w.g || "") })) });
  if (kv) await kv.put(key, body);
  return new Response(body, { headers: { "content-type": "application/json; charset=utf-8" } });
}
