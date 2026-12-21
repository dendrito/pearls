// For tools/xl_lint.py: the places (siman, folio, chapter:verse...) the Hebrew of each section cites that the translation
// does not show. Reads them with Meldar's citation grammar (www/meldar-cite.js, Hebrew side) and looks for the same
// numbers, in the same order, in the translation. Prints JSON {slug: [place, ...]}.
//   node tools/xl_cites.js work/he-en/01-02.json work/pt/01-02.json pt
global.window = global;
global.localStorage = {getItem() { return null; }, setItem() {}, removeItem() {}, key() { return null; }, length: 0};
const path = require("path"), fs = require("fs");
require(path.join(__dirname, "..", "www", "meldar-cite.js"));
const C = window.MELDAR_CITE;
const [heF, xlF, lang] = process.argv.slice(2);
const he = JSON.parse(fs.readFileSync(heF, "utf8")), xl = JSON.parse(fs.readFileSync(xlF, "utf8"));
const strip = h => (h || "").replace(/<[^>]+>/g, " ");
const places = arr => C.extract(arr, "", true).cites.filter(c => c.loc).map(c => String(c.loc).split(/[~|]/).pop());
const X = {}; for (const s of xl.sections) X[s.slug] = s;
const out = {};
for (const s of he.sections) {
  const t = X[s.slug]; if (!t) continue;
  const text = strip(t["body_" + lang]) + " " + (t["notes_" + lang] || []).map(n => n[lang] || "").join(" ");
  const miss = [...new Set(places(s.notes_he.map(n => n.he).concat([strip(s.body_he)])))].filter(l => {
    const nums = l.match(/\d+[ab]?/g) || [];
    if (nums.length < 2 && !/[ab]$/.test(nums[0] || "")) return false;   // a lone number is too often a misread word
    if (/[\u0590-\u05ff]/.test(l)) return false;                         // a Hebrew word read as part of a place
    if (nums.slice(1).some(n => +n >= 30)) return false;                   // ל, מ, שמ, שעה... read as numbers (checked 21 Dec)
    const ROMAN = ["", "I", "II", "III", "IV", "V", "VI", "VII", "VIII", "IX", "X"];
    const alts = [nums];
    if (nums.length === 2 && /^[12]$/.test(nums[1])) alts.push([nums[0] + (nums[1] === "1" ? "a" : "b")]);   // ל, א is also folio 30a
    if (+nums[0] <= 10 && nums.length > 1) alts.push([ROMAN[+nums[0]]].concat(nums.slice(1)));               // Igrot Moshe YD II, 68
    return !alts.some(a => new RegExp("(^|[^\\dIVX])" + a.join("\\D{1,12}") + "($|[^\\dIVX])").test(text));
  });
  if (miss.length) out[s.slug] = miss;
}
console.log(JSON.stringify(out));
