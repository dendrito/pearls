// How the AI voice says Hebrew words (www/pearls-say.js). Run: node test_say.js  — must end "say: N/N".
global.window = {};
require("./www/say-words.js"); require("./www/pearls-say.js");
const S = window.PEARLS_SAY;
const cases = [
  // every voice: ch spelled Hebrew words and ĥ become kh; English ch words stay
  ["hebrew", "A berachah and a Bracha.", "A berakhah and a Brakha."],
  ["hebrew", "Berachot, Shulchan Aruch, Orach Chaim", "Berakhot, Shulkhan Arukh, Orakh Khaim"],
  ["hebrew", "Rosh Chodesh, Minchah, Shacharit, le-chatchilah", "Rosh Khodesh, Minkhah, Shakharit, le-khatkhilah"],
  ["hebrew", "Ĥanuka, Minĥa, Pesaḥ, ḥametz", "Khanuka, Minkha, Pesakh, khametz"],
  ["hebrew", "Each teacher in the church reaches children, which is much.", "Each teacher in the church reaches children, which is much."],
  ["hebrew", "the Chachamim’s words and two challahs", "the Khakhamim’s words and two khallahs"],
  // the English-only voices (device, Light): written out the Hebrew way, kh said as h, never as k
  ["english", "Say the berakha before eating.", "Say the beh-rah-hah before eating."],
  ["english", "the berachah", "the beh-rah-hah"],
  ["english", "Berakhot", "Beh-rah-hot"],
  ["english", "Halakha", "Hah-lah-hah"],
  ["english", "Rosh Ĥodesh", "Rosh Ho-desh"],
  ["english", "Pesaḥ and ḥametz", "Peh-sah and hah-mets"],
  ["english", "Mordechai", "Mor-deh-high"],
  ["english", "le-khatḥila", "leh-haht-hee-lah"],
  ["english", "Rav Chaim", "Rav Hah-eem"],
  ["english", "Shabbat, mitzva and the church", "Shabbat, mitzva and the church"],
];
let ok = 0;
for (const [f, input, want] of cases) {
  const got = S[f](input);
  if (got === want) ok++; else console.log(`FAIL ${f}(${JSON.stringify(input)}) = ${JSON.stringify(got)}, want ${JSON.stringify(want)}`);
}
// no English word of the books' own with ch is in the Hebrew list
const english = ["which", "such", "each", "children", "much", "approach", "child", "teach", "reach", "change", "chapter", "choose", "church", "school", "machine", "character", "charity", "kitchen", "cheese", "chicken", "speech", "touch", "search", "check", "watch", "chair", "choice", "chosen"];
const bad = english.filter(w => S.isCh(w));
if (bad.length) console.log("FAIL English words in the Hebrew list:", bad.join(", ")); else ok++;
console.log(`say: ${ok}/${cases.length + 1}`);
if (ok !== cases.length + 1) process.exit(1);
