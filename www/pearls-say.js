/* Pearls · how the AI voice says Hebrew words in the English text (PEARLS_SAY). Pearls' own step: Estante's voice files
   stay unmodified, and this runs on the text before it reaches any of them.

   hebrew(text), for every voice:
   - ĥ (how Har Bracha prints ח in Shabbat, Zemanim and Women's Prayer) becomes kh, like ḥ. It used to lose its dot and
     be read as a plain h.
   - Hebrew words the books spell with "ch" (berachah, Bracha, Shulchan, Chodesh: www/say-words.js) get kh, because
     every voice reads ch as in "church". English words with ch are not in the list and are left alone.
   After this, the natural voice (Kokoro) says every kh word sound by sound, with the guttural kh.

   english(text), for the voices that only speak English (Light, and the device's own voices such as Daniel): they read
   "berakha" as "buh-RACK-uh". Each Hebrew word with kh is written out the way an English reader says Hebrew:
   be-ra-kha -> "beh-rah-huh", syllable by syllable, every vowel at its Hebrew value, the kh as an h (the nearest sound
   these voices have; they cannot say kh). Words without kh are left to the voice. */
(function () {
  const CH = new Set(window.PEARLS_SAY_CH || []);
  const key = w => w.replace(/['’]/g, "").toLowerCase();
  function isCh(w) {
    const k = key(w);
    return CH.has(k) || /s$/.test(k) && CH.has(k.slice(0, -1));   // plurals and possessives: Chachamim's, challahs
  }
  /* a word, with its apostrophes and hyphens (le-chatchilah, Ko’ach) */
  const WORD = /[A-Za-zḤḥĤĥ]+(?:['’-][A-Za-zḤḥĤĥ]+)*/g;
  function hebrew(text) {
    let t = String(text || "").normalize("NFC").replace(/ĥ/g, "kh").replace(/Ĥ/g, "Kh").replace(/ḥ/g, "kh").replace(/Ḥ/g, "Kh");
    return t.replace(WORD, w => w.split("-").map(p => isCh(p) ? p.replace(/ch/g, "kh").replace(/Ch/g, "Kh").replace(/CH/g, "KH") : p).join("-"));
  }

  /* one Hebrew word (already with kh) as English letters an English voice reads the Hebrew way */
  const CONS = [["kh", "h"], ["tz", "ts"], ["ts", "ts"], ["sh", "sh"], ["zh", "zh"], ["th", "t"], ["ph", "f"], ["q", "k"], ["w", "v"], ["x", "ks"]];
  const VOWS = [["ei", "ay"], ["ai", "igh"], ["ay", "igh"], ["oi", "oy"], ["ee", "ee"], ["oo", "oo"],
    ["a", "ah"], ["e", "eh"], ["i", "ee"], ["o", "o"], ["u", "oo"]];
  function sayPart(p) {
    const w = p.toLowerCase().replace(/['’]/g, "'").replace(/([bdfgklmnprstvz])\1/g, "$1");
    const toks = []; let i = 0;   // [kind, text]: c consonant, v vowel, ' a break (an apostrophe: Sha'arei)
    while (i < w.length) {
      if (w[i] === "'") { toks.push(["'", ""]); i++; continue; }
      const v = VOWS.find(([a]) => w.startsWith(a, i));
      /* ai and ay are one sound only at the end of a word or before a vowel (Mordekhai, Ḥayim); Khaim is kha-im */
      if (v && /^a[iy]$/.test(v[0]) && /[a-z]/.test(w[i + 2] || "") && !/[aeiou]/.test(w[i + 2])) { toks.push(["v", "ah"]); i++; continue; }
      if (v && !(v[0] === "ay" && /[aeiou]/.test(w[i + 2] || ""))) { toks.push(["v", v[1]]); i += v[0].length; continue; }
      const c = CONS.find(([a]) => w.startsWith(a, i));
      if (c) { toks.push(["c", c[1]]); i += c[0].length; continue; }
      if (w[i] === "y") { toks.push(["c", "y"]); i++; continue; }
      if (/[a-z]/.test(w[i])) toks.push(["c", w[i]]);
      i++;
    }
    if (toks.length > 1 && toks.at(-1)[0] === "c" && toks.at(-1)[1] === "h" && toks.at(-2)[0] === "v" && !/kh$/.test(w)) toks.pop();   // final -ah: no h
    /* syllables: each vowel with the consonants before it; a run of consonants between two vowels is split, the last
       one starting the next syllable (be-ra-kha, Shul-khan) */
    const syl = []; let cur = "", pend = [];
    for (const [k, x] of toks) {
      if (k === "c") { pend.push(x); continue; }
      if (k === "'") { if (cur) { cur += pend.join(""); pend = []; syl.push(cur); cur = ""; } continue; }
      if (cur) { const keep = pend.slice(0, -1).join(""); syl.push(cur + keep); pend = pend.slice(-1); }
      cur = pend.join("") + x; pend = [];
    }
    if (cur) syl.push(cur + pend.join("")); else if (pend.length) syl.push(pend.join(""));
    /* a closed syllable keeps a short e (desh, mets), and a final kh is the h that ends it (Peh-sah, Ah-rooh) */
    const out = syl.map(s => s.replace(/eh(?=[^aeiouh-])/, "e").replace(/hh$/, "h").replace(/^h$/, "")).filter(Boolean).join("-");
    /* a word-final "ah" (be-ra-kha, Pesaḥ): the English voices say a closing ɑː as "ar" (Curió, 16 Dec: beh-rah-har), so
       it ends on the short "uh" instead; "tsuh" would be read "tsoo", so its t closes the syllable before (bayt-suh) */
    return out.replace(/ah$/, "uh").replace(/-tsuh$/, "t-suh");
  }
  const HEB = /[A-Za-z'’]*[Kk]h[A-Za-z'’]*(?:-[A-Za-z'’]+)*|[A-Za-z]+(?:-[A-Za-z'’]+)*-[A-Za-z'’]*[Kk]h[A-Za-z'’]*/g;
  function english(text) {
    return hebrew(text).replace(HEB, w => {
      const s = w.split("-").map(sayPart).join("-");
      return /^[A-Z]/.test(w) ? s[0].toUpperCase() + s.slice(1) : s;
    });
  }
  window.PEARLS_SAY = { hebrew, english, sayPart, isCh };
})();
