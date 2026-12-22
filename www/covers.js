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
  // a scroll standing open over hills and fields: Torah, people and land
  "torah-am-vaaretz": () => m3('<path d="M0 72C22 58 40 60 58 70S86 66 100 60V100H0z"/>') + m2('<path d="M0 88C28 76 60 80 100 76V100H0z"/>') +
    ink('<rect x="22" y="14" width="6" height="58" rx="3"/><rect x="72" y="14" width="6" height="58" rx="3"/>') + m1('<rect x="28" y="20" width="44" height="44"/>') +
    ink('<rect x="34" y="28" width="14" height="2"/><rect x="34" y="34" width="14" height="2"/><rect x="34" y="40" width="14" height="2"/><rect x="34" y="46" width="14" height="2"/><rect x="34" y="52" width="9" height="2"/><rect x="52" y="28" width="14" height="2"/><rect x="52" y="34" width="14" height="2"/><rect x="52" y="40" width="14" height="2"/><rect x="52" y="46" width="9" height="2"/>'),
  "likkutim-1": () => ink('<rect x="20" y="58" width="60" height="9"/><rect x="24" y="46" width="54" height="9"/><rect x="18" y="70" width="66" height="9"/>') + m2('<rect x="28" y="34" width="46" height="9"/><rect x="16" y="82" width="70" height="8"/>'),
  "likkutim-2": () => m2('<rect x="20" y="58" width="60" height="9"/><rect x="24" y="46" width="54" height="9"/><rect x="18" y="70" width="66" height="9"/>') + ink('<rect x="28" y="34" width="46" height="9"/><rect x="16" y="82" width="70" height="8"/>'),
};

/* ---- festival scenes (2.9): art for a time of the year rather than a book. Same grid, same classes, same flat rule.
   A calendar event (Home's poster) or a chapter that is about one festival draws its scene instead of the book's. ---- */
const stalk = (a, x, y, l) => `<rect x="${x - 1.5}" y="${y - l}" width="3" height="${l}" transform="rotate(${a} ${x} ${y})"/>`;
const fish = (cx, cy, d) => m2(`<path d="M${cx + d * 19} ${cy}C${cx + d * 10} ${cy - 13} ${cx - d * 8} ${cy - 11} ${cx - d * 14} ${cy}C${cx - d * 8} ${cy + 11} ${cx + d * 10} ${cy + 13} ${cx + d * 19} ${cy}z"/><path d="M${cx - d * 12} ${cy}Q${cx - d * 20} ${cy - 3} ${cx - d * 28} ${cy - 12}Q${cx - d * 24} ${cy} ${cx - d * 28} ${cy + 12}Q${cx - d * 20} ${cy + 3} ${cx - d * 12} ${cy}z"/>`) +
  m3(`<path d="M${cx + d * 2} ${cy - 11}Q${cx - d * 1} ${cy} ${cx + d * 2} ${cy + 11}l${d * 3} 0Q${cx + d * 1} ${cy} ${cx + d * 5} ${cy - 11}z"/>`) + ink(`<circle cx="${cx + d * 11}" cy="${cy - 2}" r="2.2"/>`);
/* the ḥanukkiya as the Rambam and the Shulḥan Arukh (OḤ 671:4) describe it: eight lights in ONE straight row at one
   height, evenly apart, and the shamash set apart and higher. No branches. "lit": 0 = none yet, 1-8 = the lights that
   are lit (the newest, farthest left, first, so the rightmost `lit` of the row); the shamash burns whenever any do. */
/* a teardrop flame whose tip is at (x, y), about 7 wide and 12 tall; `inner` adds the small bright core */
const tear = (x, y, k = 1) => `<path d="M${x} ${y}c${2.6 * k} ${3.2 * k} ${3.6 * k} ${5.8 * k} ${3.6 * k} ${8 * k}a${3.6 * k} ${3.6 * k} 0 0 1 ${-7.2 * k} 0c0-${2.2 * k} ${1 * k}-${4.8 * k} ${3.6 * k}-${8 * k}z"/>`;
const core = (x, y, k = 1) => tear(x, y + 5.4 * k, 0.42 * k);
/* a flame that can be lit in order: --i is its place in the lighting (0 = the shamash, then the newest light first) */
const hflame = (x, y, i) => tear(x, y).replace("<path ", `<path style="--i:${i}" `);
const hcore = (x, y, i) => core(x, y).replace("<path ", `<path style="--i:${i}" `);
/* the lighting as one timeline, in seconds (Shulḥan Arukh OḤ 676:5, Peninei Halakha Zemanim 12:12): with o.place tonight's candles
   are first set out from the right, one at a time; the shamash is lit; o.pause holds it still (the berakhot); then it is lifted,
   carried to the newest light (the leftmost of tonight's), tilted to it, on to each one to its right, and set back.
   The "How to light" card (light.js) reads the same plan to time its captions. */
function hplan(lit, o = {}) {
  const STEP = .45, DW = .2, PL = .32, n = Math.max(1, lit);
  const placeEnd = o.place ? .2 + n * PL : 0, shOn = placeEnd + .1, pause = o.pause || 0, LIFT = placeEnd + .9 + pause;
  const arr = k => LIFT + k * STEP + (STEP - DW), tail = arr(n - 1) + DW;
  return { place: k => .2 + k * PL, placeEnd, shOn, lift: LIFT, arr, DW, tail, end: tail + .6 };
}
let hseq = 0;
function hanukkiya(lit, animate, o = {}) {
  const xs = [14, 24, 34, 44, 56, 66, 76, 86], yc = 62, t = 1.2, first = 8 - lit;
  /* oil and wick, the ideal mitzva: four curved arms a side, nested U's off one stem; every arm ends in a small oil cup at the same
     height, so the eight lights stand in one straight row, each with air round it; the shamash is a small lamp of its own on a stand
     at the centre, above them */
  const arm = (x, i) => {
    const e = x < 50 ? x : 100 - x, r = (50 - e) / 2, cx = (50 + e) / 2, R = r + t, Ri = r - t;
    const d = `<path d="M${e - t} 52V${yc}A${R} ${R} 0 0 0 ${cx + R} ${yc}H${cx + Ri}A${Ri} ${Ri} 0 0 1 ${e + t} ${yc}V52z"/><path d="M${e - 4.8} 45h9.6l-2 8h-5.6z"/>`;
    return x < 50 ? d : `<g transform="translate(100 0) scale(-1 1)">${d}</g>`;
  };
  /* every animated drawing gets its own names (u), so two on one page (Home's poster and the How to light card) keep their own timing */
  const u = "h" + (++hseq).toString(36);
  const FY = 29.2;   // the flame tip of a light in the row; the shamash lamp's is at 11
  let sty = "", shOpen = "", shClose = "", on = (i, inner) => inner, put = (i, inner) => inner;
  if (animate && lit > 0) {
    const p = hplan(lit, o), D = p.end, pc = v => (+(v / D * 100).toFixed(2)) + "%";
    /* the shamash lamp is lifted off its stand and tilted so that its flame (19 above its base) meets the wick of the light it lights */
    const ang = 35, dx = 19 * Math.sin(ang * Math.PI / 180), dy = 19 * Math.cos(ang * Math.PI / 180);
    const pose = i => { const x = xs[i], l = x < 50; return `transform:translate(${(l ? x - (50 - dx) : x - (50 + dx)).toFixed(1)}px,${(FY + 6.3 - (36 - dy)).toFixed(1)}px) rotate(${l ? -ang : ang}deg)`; };
    let kf = `0%,${pc(p.lift - .35)}{transform:none}${pc(p.lift)}{transform:translate(0,-5px)}`;
    for (let k = 0; k < lit; k++) kf += `${pc(p.arr(k))},${pc(p.arr(k) + p.DW)}{${pose(first + k)}}`;
    kf += "100%{transform:none}";
    sty = `<style>@keyframes ${u}s{${kf}}@keyframes ${u}n{from{opacity:0;transform:scale(.2)}60%{opacity:1}to{opacity:1;transform:scale(1)}}` +
      `@keyframes ${u}p{from{opacity:0;transform:translateY(-7px)}to{opacity:1;transform:none}}` +
      `.${u}s{transform-origin:50px 36px;animation:${u}s ${D.toFixed(2)}s ease-in-out both}` +
      `.${u}o{transform-box:fill-box;transform-origin:50% 100%;animation:${u}n .45s ease-out backwards}` +
      `.${u}p{animation:${u}p .3s ease-out backwards}</style>`;
    shOpen = `<g class="${u}s">`; shClose = "</g>";
    on = (i, inner) => `<g class="${u}o" style="animation-delay:${i < 0 ? p.shOn.toFixed(2) : (p.arr(i - first) + .08).toFixed(2)}s">${inner}</g>`;
    if (o.place) put = (i, inner) => `<g class="${u}p" style="animation-delay:${p.place(7 - i).toFixed(2)}s">${inner}</g>`;   // the rightmost first
  }
  /* o.place: only tonight's cups are filled with oil and given a wick (the others stand empty); otherwise all eight are, as on the poster. Each wick carries data-light, which test_light.py counts */
  const oil = xs.map((x, i) => !o.place || i >= first ? put(i, `<rect x="${x - 3.8}" y="45.6" width="7.6" height="1.8" rx=".6"/>`) : "").join("");
  const wicks = xs.map((x, i) => !o.place || i >= first ? put(i, `<rect data-light="${i}" x="${x - .7}" y="40" width="1.4" height="6.2" rx=".5"/>`) : "").join("");
  /* o.badges: a numbered disc under each of tonight's cups, on its arm, its place in the lighting (1 = the newest, on the left) */
  const badges = o.badges ? xs.map((x, i) => i >= first ? on(i, `<circle class="hb" cx="${x}" cy="57.5" r="3.6"/><text class="hbt" x="${x}" y="59.2" text-anchor="middle">${i - first + 1}</text>`) : "").join("") : "";
  const lights = xs.map((x, i) => i >= first ? on(i, hflame(x, FY, 0)) : "").join(""), lcore = xs.map((x, i) => i >= first ? on(i, hcore(x, FY, 0)) : "").join("");
  return sty + m2(xs.map(arm).join("") + '<path d="M48.4 44h3.2l1 40h-5.2z"/><path d="M30 93C35 86 43 83.5 50 83.5S65 86 70 93z"/><circle cx="50" cy="63" r="3.4"/><circle cx="50" cy="76" r="2.6"/><path d="M44.4 36h11.2l-2.4 8.4h-6.4z"/>') +
    m3(oil) + ink(wicks) + badges +
    (lit > 0 ? fl(lights) + ink(lcore) : "") +
    shOpen + m2('<path d="M45 28h10l-1.8 8h-6.4z"/>') + m3('<rect x="46.2" y="28.4" width="7.6" height="1.6" rx=".5"/>') + ink('<rect x="49.3" y="22" width="1.4" height="7" rx=".5"/>') +
    (lit > 0 ? fl(on(-1, hflame(50, 11, 0))) + ink(on(-1, hcore(50, 11, 0))) : "") + shClose;
}
const E = {
  hanuka: (o = {}) => hanukkiya(o.lit == null ? 8 : o.lit, o.animate, o),
  purim: () => ink('<rect x="20" y="16" width="6" height="46" rx="3"/><rect x="74" y="16" width="6" height="46" rx="3"/>') + m2('<rect x="24" y="20" width="52" height="38"/>') +
    m3('<rect x="31" y="28" width="38" height="3"/><rect x="31" y="36" width="38" height="3"/><rect x="31" y="44" width="26" height="3"/>') + fl('<polygon points="26,70 74,70 50,92"/>'),
  seder: () => m2('<circle cx="50" cy="50" r="42"/>') + m3('<circle cx="50" cy="50" r="35"/>') +
    ink('<circle cx="50" cy="25" r="7"/><circle cx="72" cy="37" r="7"/><circle cx="72" cy="63" r="7"/><circle cx="50" cy="75" r="7"/><circle cx="28" cy="63" r="7"/><circle cx="28" cy="37" r="7"/>') + fl('<circle cx="50" cy="50" r="6"/>'),
  chametz: () => ink('<rect x="30" y="48" width="10" height="42"/>') + fl(flame(35, 32)) + m2('<ellipse cx="66" cy="54" rx="7" ry="26" transform="rotate(24 66 54)"/>') +
    ink('<rect x="62" y="68" width="3" height="24" transform="rotate(24 63 80)"/>') + m3('<rect x="52" y="86" width="40" height="4"/>'),
  fourspecies: () => m2(stalk(0, 50, 80, 70)) + m3(stalk(-9, 50, 80, 56) + stalk(9, 50, 80, 56)) + ink(stalk(-22, 50, 80, 44) + stalk(22, 50, 80, 44)) +
    fl('<ellipse cx="50" cy="84" rx="13" ry="9"/>') + m3('<rect x="38" y="68" width="24" height="4"/>'),
  torah: () => ink('<rect x="20" y="26" width="7" height="58" rx="3.5"/><rect x="73" y="26" width="7" height="58" rx="3.5"/><circle cx="23.5" cy="22" r="4"/><circle cx="76.5" cy="22" r="4"/>') + m2('<rect x="27" y="32" width="46" height="46" rx="2"/>') +
    m3('<rect x="34" y="40" width="32" height="3"/><rect x="34" y="48" width="32" height="3"/><rect x="34" y="56" width="32" height="3"/><rect x="34" y="64" width="20" height="3"/>') +
    fl('<path d="M34 22L36 9L43 15L50 6L57 15L64 9L66 22z"/><circle cx="50" cy="4.5" r="2"/>'),
  shofar: () => m2('<path d="M8 82C2 50 18 26 48 22C66 20 82 28 92 40L87 46C77 38 66 35 54 37C36 40 28 58 33 80C25 86 13 87 8 82z"/>') +
    m3('<ellipse cx="20.5" cy="82" rx="12.5" ry="3.8" transform="rotate(-9 20.5 82)"/>') +
    ink('<path d="M86 41L93 33a3.6 3.6 0 0 1 5 5L91 46z"/>'),
  kippur: () => m2('<path d="M30 44h40l-4 46H34z"/>') + m3('<path d="M32 78h36l-1 12H33z"/>') + ink('<rect x="45" y="30" width="10" height="50" rx="3"/>') + fl(tear(50, 8, 1.35)) + ink(core(50, 8, 1.35)) + m1('<rect x="49.2" y="26" width="1.6" height="6" rx=".8"/>'),
  /* the gap in the top row: on Home the brick is there at first and falls out (the breach) */
  wall: () => ink(range(4, r => range(4, i => { const x = (r % 2 ? -7 : 6) + i * 26; return r === 0 && i === 2 ? "" : `<rect x="${Math.max(x, 0)}" y="${40 + r * 14}" width="${x < 0 ? 17 : 24}" height="12" rx="2"/>`; }))) +
    '<rect class="mk wb" x="58" y="40" width="24" height="12" rx="2"/>' +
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
const wrap = (body, fit = "slice", at = "") => `<svg class="cv"${at} viewBox="0 0 100 100" preserveAspectRatio="xMidYMid ${fit}" aria-hidden="true" focusable="false"><rect class="m1" width="100" height="100"/>${body}</svg>`;
function svg(slug) {
  const f = M[slug]; if (!f) return "";
  return wrap(steps(f()), "slice", ` data-sc="${slug}"`);
}
/* 2.9 motion: every shape carries its place in the drawing (--d), so a card that Home asks to play (.cvplay on an ancestor,
   app.css) builds its picture up shape by shape, once per app open; the scene's name (sc-wall...) picks its own small
   loop (a flame that flickers, a moon that drifts, stalks that sway). The ḥanukiya keeps its own timeline (hanukkiya). */
const steps = body => { let n = 0; return body.replace(/<(rect|circle|ellipse|path|polygon)\b(?![^>]*\bstyle=)/g, m => `${m} style="--d:${Math.min(n++, 24)}"`); };
/* the scene for a calendar event ("hanuka"), with options (hanuka: {lit} = the lights lit tonight); "" when it has none */
function scene(eventId, o) { const k = EVENT[eventId]; return k ? wrap(k === "hanuka" ? E[k](o) : steps(E[k](o)), "meet", ` data-sc="${k}"`) : ""; }
/* the scene for a chapter id ("05-12"), or "" */
function chapter(id) { const k = CHAPTER[id]; return k ? wrap(E[k](), "meet") : ""; }
window.PEARLS_COVERS = { svg, scene, chapter, hplan, has: slug => !!M[slug], slugs: Object.keys(M), events: Object.keys(EVENT), chapters: Object.keys(CHAPTER) };
})();
