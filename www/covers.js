/* Cover art for every volume: one flat scene from the book's subject, drawn on a 100x100 grid.
   Flat by rule (test_flat.py): solid shapes only, no gradient, blur or shadow.
   Colours come from the cover's own CSS variables (--c1 ground, --c2 motif, --c3 shade, --cv-ink cream,
   --cv-flame gold), so a skin that re-colours covers re-colours the art too. Keyed by data.js slug. */
(() => {
const k = (cls, s) => s.replace(/<(rect|circle|ellipse|path|polygon)\b/g, `<$1 class="${cls}"`);
const m2 = s => k("m2", s), m3 = s => k("m3", s), ink = s => k("mk", s), m1 = s => k("m1", s), fl = s => k("mf", s);
const range = (n, f) => Array.from({ length: n }, (_, i) => f(i)).join("");
const flame = (x, y) => `<path d="M${x} ${y}c6 6 6 12 0 14c-6-2-6-8 0-14z"/>`;
const M = {
  shabbat: () => m2('<circle cx="74" cy="24" r="13"/>') + m1('<circle cx="80" cy="20" r="11"/>') +
    ink('<rect x="26" y="44" width="10" height="44"/><rect x="48" y="44" width="10" height="44"/>') + fl(flame(31, 28) + flame(53, 28)) +
    m2('<rect x="18" y="86" width="48" height="5"/>'),
  prayer: () => ink('<rect x="0" y="30" width="100" height="40"/>') + m3('<rect x="0" y="38" width="100" height="5"/><rect x="0" y="47" width="100" height="3"/><rect x="0" y="57" width="100" height="5"/>') +
    ink(range(8, i => `<rect x="${8 + i * 12}" y="70" width="2" height="14"/>`)),
  "womens-prayer": () => m2('<path d="M30 92V48a20 20 0 0 1 40 0v44z"/>') + m1('<path d="M38 92V52a12 12 0 0 1 24 0v40z"/>') +
    ink('<circle cx="50" cy="30" r="4"/><rect x="22" y="90" width="56" height="5"/>'),
  pesach: () => m2('<rect x="18" y="30" width="64" height="58" rx="10"/>') + m1(range(20, i => `<circle cx="${28 + (i % 5) * 11}" cy="${41 + Math.floor(i / 5) * 12}" r="1.8"/>`) + '<rect x="18" y="52" width="64" height="2"/>'),
  zemanim: () => ink(range(5, i => `<circle cx="${14 + i * 18}" cy="62" r="7"/>`)) + m1('<circle cx="10" cy="62" r="7"/><circle cx="30" cy="62" r="6"/><circle cx="54" cy="62" r="3"/>') +
    m2('<rect x="6" y="80" width="88" height="3"/>'),
  festivals: () => m2('<path d="M50 14a36 36 0 1 1 0 72a36 36 0 1 1 0-72zm0 8a28 28 0 1 0 0 56a28 28 0 1 0 0-56z"/>') +
    ink('<circle cx="50" cy="18" r="7"/><circle cx="82" cy="50" r="7"/><circle cx="50" cy="82" r="7"/><circle cx="18" cy="50" r="7"/>'),
  sukkot: () => m2(range(7, i => `<rect x="${i * 15 - 4}" y="14" width="5" height="30" transform="rotate(25 ${i * 15} 30)"/>`)) +
    ink('<rect x="16" y="46" width="68" height="4"/><rect x="18" y="50" width="4" height="40"/><rect x="78" y="50" width="4" height="40"/><rect x="49" y="64" width="2" height="5"/>') +
    m2('<ellipse cx="50" cy="76" rx="11" ry="9"/>'),
  "simchat-habayit": () => ink('<path d="M20 52L50 26l30 26v38H20z"/>') + m2('<rect x="43" y="64" width="14" height="26"/>') +
    m1('<rect x="27" y="58" width="10" height="10"/><rect x="63" y="58" width="10" height="10"/>'),
  "yamim-noraim": () => m2('<path d="M16 76C30 74 56 60 70 34l10-12 6 4-6 14C72 66 46 86 18 88z"/>') + ink('<circle cx="80" cy="76" r="5"/><circle cx="70" cy="86" r="3"/>'),
  berakhot: () => m2('<path d="M30 28h40c0 24-8 34-20 34s-20-10-20-34z"/><rect x="47" y="60" width="6" height="20"/><rect x="34" y="80" width="32" height="6"/>') +
    ink('<rect x="30" y="28" width="40" height="5"/>'),
  kashrut: () => m2('<circle cx="50" cy="44" r="28"/>') + m3('<rect x="46" y="64" width="8" height="26"/>') +
    m1('<circle cx="38" cy="38" r="4"/><circle cx="60" cy="34" r="4"/><circle cx="54" cy="52" r="4"/>'),
  "family-purity": () => m2(range(3, i => `<path d="M0 ${44 + i * 16}q12.5-10 25 0t25 0t25 0t25 0v7q-12.5-10-25 0t-25 0t-25 0t-25 0z"/>`)) + ink('<circle cx="50" cy="24" r="6"/>'),
  family: () => m2('<path d="M38 26a24 24 0 1 1 0 48a24 24 0 1 1 0-48zm0 7a17 17 0 1 0 0 34a17 17 0 1 0 0-34z"/>') +
    ink('<path d="M62 26a24 24 0 1 1 0 48a24 24 0 1 1 0-48zm0 7a17 17 0 1 0 0 34a17 17 0 1 0 0-34z"/>'),
  giyur: () => ink('<path d="M26 90V40a24 24 0 0 1 48 0v50z"/>') + m1('<path d="M34 90V42a16 16 0 0 1 32 0v48z"/>') +
    m2('<polygon points="50,34 66,46 66,90 50,90"/>') + ink('<rect x="14" y="88" width="72" height="4"/>'),
  emuna: () => m2('<polygon points="12,88 12,74 30,74 30,60 48,60 48,46 66,46 66,32 84,32 84,88"/>') + ink('<circle cx="76" cy="16" r="5"/><circle cx="24" cy="26" r="2.5"/><circle cx="48" cy="18" r="2"/>'),
  "nation-and-land": () => m2('<circle cx="70" cy="30" r="12"/>') + m3('<path d="M0 74C20 54 38 54 56 70S84 60 100 52V100H0z"/>') + m2('<path d="M0 86C26 72 50 76 100 70V100H0z"/>'),
  sheviit: () => m2(range(5, i => `<rect x="${10 + i * 17}" y="40" width="10" height="50" rx="5"/>`)) + ink('<circle cx="50" cy="22" r="9"/>') + m3('<rect x="0" y="88" width="100" height="12"/>'),
  "hafetzei-kodesh": () => m2('<rect x="38" y="14" width="24" height="74" rx="4"/>') + m1('<rect x="44" y="22" width="12" height="24" rx="2"/>') +
    ink('<path d="M46 26h8v3h-3v12h-2V29h-3z"/><rect x="44" y="56" width="12" height="2"/><rect x="44" y="62" width="12" height="2"/><rect x="44" y="68" width="12" height="2"/>'),
  "likkutim-1": () => ink('<rect x="20" y="58" width="60" height="9"/><rect x="24" y="46" width="54" height="9"/><rect x="18" y="70" width="66" height="9"/>') + m2('<rect x="28" y="34" width="46" height="9"/><rect x="16" y="82" width="70" height="8"/>'),
  "likkutim-2": () => m2('<rect x="20" y="58" width="60" height="9"/><rect x="24" y="46" width="54" height="9"/><rect x="18" y="70" width="66" height="9"/>') + ink('<rect x="28" y="34" width="46" height="9"/><rect x="16" y="82" width="70" height="8"/>'),
};

/* ---- festival scenes (2.9): art for a time of the year rather than a book. Same grid, same classes, same flat rule.
   A calendar event (Home's poster) or a chapter that is about one festival draws its scene instead of the book's. ---- */
const stalk = (a, x, y, l) => `<rect x="${x - 1.5}" y="${y - l}" width="3" height="${l}" transform="rotate(${a} ${x} ${y})"/>`;
const fish = (cx, cy, d) => m2(`<ellipse cx="${cx}" cy="${cy}" rx="17" ry="10"/><polygon points="${cx - d * 14},${cy} ${cx - d * 28},${cy - 11} ${cx - d * 28},${cy + 11}"/>`) +
  ink(`<circle cx="${cx + d * 9}" cy="${cy - 2}" r="2.4"/>`) + m3(`<rect x="${cx - 4}" y="${cy - 10}" width="3" height="20"/>`);
/* the ḥanukkiya as the Rambam and the Shulḥan Arukh (OḤ 671:4) describe it: eight lights in ONE straight row at one
   height, evenly apart, and the shamash set apart and higher. No branches. "lit": 0 = none yet, 1-8 = the lights that
   are lit (the newest, farthest left, first, so the rightmost `lit` of the row); the shamash burns whenever any do. */
const slim = (x, y) => `<path d="M${x} ${y}c4 5 4 10 0 12c-4-2-4-7 0-12z"/>`;
function hanukkiya(lit) {
  const xs = [14, 24, 34, 44, 56, 66, 76, 86];
  return m2('<rect x="6" y="76" width="88" height="5"/><rect x="46" y="81" width="8" height="9"/><rect x="34" y="89" width="32" height="4"/>') +
    ink(xs.map(x => `<rect x="${x - 2}" y="54" width="4" height="22"/>`).join("") + '<rect x="48" y="26" width="4" height="50"/>') +
    (lit > 0 ? fl(xs.map((x, i) => i >= 8 - lit ? slim(x, 41) : "").join("") + slim(50, 13)) : "");
}
const E = {
  hanuka: (o = {}) => hanukkiya(o.lit == null ? 8 : o.lit),
  purim: () => ink('<rect x="20" y="16" width="6" height="46" rx="3"/><rect x="74" y="16" width="6" height="46" rx="3"/>') + m2('<rect x="24" y="20" width="52" height="38"/>') +
    m3('<rect x="31" y="28" width="38" height="3"/><rect x="31" y="36" width="38" height="3"/><rect x="31" y="44" width="26" height="3"/>') + fl('<polygon points="26,70 74,70 50,92"/>'),
  seder: () => m2('<circle cx="50" cy="50" r="42"/>') + m3('<circle cx="50" cy="50" r="35"/>') +
    ink('<circle cx="50" cy="25" r="7"/><circle cx="72" cy="37" r="7"/><circle cx="72" cy="63" r="7"/><circle cx="50" cy="75" r="7"/><circle cx="28" cy="63" r="7"/><circle cx="28" cy="37" r="7"/>') + fl('<circle cx="50" cy="50" r="6"/>'),
  chametz: () => ink('<rect x="30" y="48" width="10" height="42"/>') + fl(flame(35, 32)) + m2('<ellipse cx="66" cy="54" rx="7" ry="26" transform="rotate(24 66 54)"/>') +
    ink('<rect x="62" y="68" width="3" height="24" transform="rotate(24 63 80)"/>') + m3('<rect x="52" y="86" width="40" height="4"/>'),
  fourspecies: () => m2(stalk(0, 50, 80, 70)) + m3(stalk(-9, 50, 80, 56) + stalk(9, 50, 80, 56)) + ink(stalk(-22, 50, 80, 44) + stalk(22, 50, 80, 44)) +
    fl('<ellipse cx="50" cy="84" rx="13" ry="9"/>') + m3('<rect x="38" y="68" width="24" height="4"/>'),
  torah: () => ink('<rect x="20" y="24" width="7" height="58" rx="3.5"/><rect x="73" y="24" width="7" height="58" rx="3.5"/>') + m2('<rect x="27" y="30" width="46" height="46"/>') +
    m3('<rect x="34" y="40" width="32" height="3"/><rect x="34" y="48" width="32" height="3"/><rect x="34" y="56" width="32" height="3"/><rect x="34" y="64" width="20" height="3"/>') +
    fl('<polygon points="34,22 38,8 44,16 50,6 56,16 62,8 66,22"/>'),
  shofar: () => m2('<path d="M14 86C8 56 20 30 46 24C60 21 74 26 86 38L80 44C70 36 58 34 48 38C34 44 28 62 34 86z"/>') +
    ink('<path d="M82 34L92 26L96 36L86 44z"/>') + m3('<rect x="12" y="82" width="24" height="5"/>') + fl('<circle cx="60" cy="62" r="4"/>'),
  kippur: () => m2('<rect x="32" y="46" width="36" height="44" rx="6"/>') + ink('<rect x="44" y="40" width="12" height="40"/>') + fl(flame(50, 20)) + m3('<rect x="32" y="84" width="36" height="6"/>'),
  wall: () => ink(range(4, r => range(4, i => { const x = (r % 2 ? -7 : 6) + i * 26; return r === 0 && i === 2 ? "" : `<rect x="${Math.max(x, 0)}" y="${40 + r * 14}" width="${x < 0 ? 17 : 24}" height="12"/>`; }))) +
    m2('<circle cx="76" cy="20" r="10"/>') + m1('<circle cx="81" cy="17" r="9"/>'),
  omer: () => m2(range(7, i => stalk(-30 + i * 10, 50, 88, 64) + `<ellipse cx="50" cy="24" rx="4" ry="9" transform="rotate(${-30 + i * 10} 50 88)"/>`)) + ink('<rect x="36" y="64" width="28" height="6"/>'),
  fire: () => m2('<rect x="16" y="78" width="68" height="7" transform="rotate(-8 50 82)"/><rect x="16" y="78" width="68" height="7" transform="rotate(8 50 82)"/>') +
    fl('<path d="M50 12c16 18 22 34 0 54c-22-20-16-36 0-54z"/><path d="M28 40c8 10 10 18 0 28c-10-10-8-18 0-28z"/><path d="M72 42c8 10 10 18 0 28c-10-10-8-18 0-28z"/>') + ink('<path d="M50 40c8 8 10 14 0 24c-10-10-8-16 0-24z"/>'),
  moon: () => ink('<path d="M64 14A38 38 0 1 0 64 86A29 29 0 1 1 64 14z"/><circle cx="76" cy="30" r="2.5"/><circle cx="86" cy="52" r="2"/><circle cx="72" cy="72" r="2.5"/>'),
  adar: () => fish(42, 38, 1) + fish(60, 66, -1),
  tree: () => m3('<rect x="46" y="54" width="8" height="38"/>') + m2('<circle cx="50" cy="38" r="26"/><circle cx="32" cy="50" r="14"/><circle cx="68" cy="50" r="14"/>') +
    ink('<circle cx="40" cy="32" r="4"/><circle cx="58" cy="26" r="4"/><circle cx="62" cy="46" r="4"/><circle cx="38" cy="50" r="4"/>'),
  tablets: () => ink('<path d="M16 88V36a17 17 0 0 1 34 0v52z"/><path d="M52 88V36a17 17 0 0 1 34 0v52z"/>') + m3('<rect x="24" y="44" width="18" height="3"/><rect x="24" y="52" width="18" height="3"/><rect x="24" y="60" width="18" height="3"/><rect x="60" y="44" width="18" height="3"/><rect x="60" y="52" width="18" height="3"/><rect x="60" y="60" width="18" height="3"/>') + fl('<circle cx="50" cy="16" r="5"/>'),
};
/* a calendar event (calendar.js ids) to its scene; no entry means "keep the book's art" */
const EVENT = { hanuka: "hanuka", purim: "purim", "taanit-esther": "purim", pesach: "seder", sukkot: "fourspecies", "hoshana-rabba": "fourspecies",
  "shemini-atzeret": "torah", "rosh-hashana": "shofar", elul: "shofar", "ten-days": "shofar", "yom-kippur": "kippur", "asara-be-tevet": "wall", tammuz: "wall",
  "tisha-beav": "wall", omer: "omer", "lag-baomer": "fire", "rosh-hodesh": "moon", adar: "adar", "tu-bishvat": "tree", ilanot: "tree", shavuot: "tablets" };
/* a chapter (book-chapter id) that is about one festival or day */
const CHAPTER = { "05-01": "moon", "05-02": "omer", "05-03": "omer", "05-05": "fire", "05-06": "wall", "05-07": "wall", "05-08": "wall", "05-09": "wall", "05-10": "wall",
  "05-11": "hanuka", "05-12": "hanuka", "05-13": "hanuka", "05-14": "adar", "05-15": "purim", "05-16": "purim", "05-17": "purim", "04-04": "chametz", "04-05": "chametz",
  "04-16": "seder", "13-04": "fourspecies", "13-05": "fourspecies", "13-06": "fourspecies", "13-07": "torah", "15-01": "shofar", "15-02": "shofar", "15-03": "shofar", "15-04": "shofar",
  "15-06": "kippur", "15-07": "kippur", "15-10": "kippur", "10-08": "tree" };
/* the art for one volume, or "" for a slug with no drawing (the cover falls back to its old shapes) */
/* "meet" for a festival scene, so its whole drawing shows even in a wide strip (the ground colour fills the rest) */
const wrap = (body, fit = "slice") => `<svg class="cv" viewBox="0 0 100 100" preserveAspectRatio="xMidYMid ${fit}" aria-hidden="true" focusable="false"><rect class="m1" width="100" height="100"/>${body}</svg>`;
function svg(slug) {
  const f = M[slug]; if (!f) return "";
  return wrap(f());
}
/* the scene for a calendar event ("hanuka"), with options (hanuka: {lit} = the lights lit tonight); "" when it has none */
function scene(eventId, o) { const k = EVENT[eventId]; return k ? wrap(E[k](o), "meet") : ""; }
/* the scene for a chapter id ("05-12"), or "" */
function chapter(id) { const k = CHAPTER[id]; return k ? wrap(E[k](), "meet") : ""; }
window.PEARLS_COVERS = { svg, scene, chapter, has: slug => !!M[slug], slugs: Object.keys(M), events: Object.keys(EVENT), chapters: Object.keys(CHAPTER) };
})();
