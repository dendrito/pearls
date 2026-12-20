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
  // Word by word is English only until Curió has checked it (CLAUDE.md), so the other languages are refused here too.
  if (lang !== "en") return json({ error: "English only for now" }, 400);
  const words = Array.isArray(q.words) ? q.words.map(String).filter(w => /^[א-ת"']{1,30}$/.test(w)).slice(0, 400) : [];
  const text = String(q.text || "").slice(0, 20000);
  // only forms that stand in the section's text, so the model is never asked about words the page doesn't show
  for (let i = words.length - 1; i >= 0; i--) if (!text.includes(words[i])) words.splice(i, 1);
  if (!/^\d\d-\d\d$/.test(id) || !/^\d{1,3}$/.test(sec) || !LANG[lang] || !words.length || !/[א-ת]/.test(text)) return json({ error: "bad request" }, 400);
  const kv = env.GLOSS || env.INVITES;
  // The section's own text is part of the key (security audit S3): glosses made from other words than the section's
  // are kept under those words, so they never reach a reader who sends the real text.
  const key = `gl2:${lang}:${id}:${sec}:${await digest(words.join(" "))}:${await digest(text)}`;
  if (kv) { const hit = await kv.get(key); if (hit) return new Response(hit, { headers: { "content-type": "application/json; charset=utf-8" } }); }
  if (!env.ANTHROPIC_API_KEY) return json({ error: "not ready" }, 503);
  // A ceiling on what this can spend in a day (GLOSS_PER_DAY, default 300 sections), reserved BEFORE the model is asked.
  // Each call takes a place (gl2:day:<day>:<time>-<random>) and goes on only if it is among the first N of the day, so
  // requests sent all at once can't all pass a count they read at the same moment. KV is slow to agree between
  // Cloudflare's data centres, so this is best effort; without KV there is no ceiling and no model call.
  if (!kv) return json({ error: "not ready" }, 503);
  {
    const cap = +env.GLOSS_PER_DAY || 300, pre = `gl2:day:${new Date().toISOString().slice(0, 10)}:`;
    const places = async () => { const out = []; let cursor; do { const r = await kv.list({ prefix: pre, cursor }); out.push(...r.keys.map(k => k.name)); cursor = r.list_complete ? null : r.cursor; } while (cursor); return out; };
    if ((await places()).length >= cap) return json({ error: "limit" }, 429);
    const mine = pre + Date.now().toString(36).padStart(9, "0") + "-" + crypto.randomUUID().slice(0, 8);
    await kv.put(mine, "1", { expirationTtl: 172800 });
    if ((await places()).sort().indexOf(mine) >= cap) { try { await kv.delete(mine); } catch {} return json({ error: "limit" }, 429); }
  }
  const r = await fetch("https://api.anthropic.com/v1/messages", {
    method: "POST",
    headers: { "x-api-key": env.ANTHROPIC_API_KEY, "anthropic-version": "2023-06-01", "content-type": "application/json" },
    body: JSON.stringify({
      model: env.GLOSS_MODEL || MODEL, max_tokens: Math.min(32000, 400 + words.length * 60),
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
  await kv.put(key, body);
  return new Response(body, { headers: { "content-type": "application/json; charset=utf-8" } });
}
