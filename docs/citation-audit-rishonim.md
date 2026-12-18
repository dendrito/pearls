# The Gra, the Rosh and the Rashba: sweep of 18 Dec 2026

Curió asked to link the citations of the Bi'ur Ha-Gra, the Rosh and the Rashba that were marked "Sefaria has …, but
Pearls cannot point to this place in it yet". Rule followed: trust the source, test each reading against the passage,
link only on a clear win, and list the rest here, each copied from the book with its chapter id.

## How it links (`rishonim()` in `www/pearls-cite-links.js`)

- **The Rosh on a tractate**, by chapter and siman: "Rosh (Beitza 2:17)", רא"ש ב"מ ז, ו. Also
  his Hilkhot Ketanot (רא"ש ס"ת א).
- **The Rosh's responsa**, by klal and siman: "Responsa Rosh 2:4", שו"ת הרא"ש טז, א.
- **The Rashba's responsa**, by part and responsum: "Rashba 1:413", רשב"א ח"א תיד. Sefaria has parts I and IV–VII;
  of part I only responsa 98, 150, 253, 395 and 413.
- **The Rashba's novellae on a folio** ("Rashba ibid. 36a", "Rashba 51b"), when the tractate is the one just cited.
- Every place is checked against the shape of the book on Sefaria (`RISHONIM`, written by
  `node tools/make_cite_rishonim.mjs`): a siman that Sefaria does not have stays plain, with a note that says so.
- **A number that could be more than one place** goes through `RISHON_MAP`, by chapter, and links only where one
  reading was read against the passage and clearly won:
  - the Gra's number can be his se'if katan (his own running number on the siman, as Sefaria numbers him on YD, EH and
    CM) or the se'if of the Shulchan Arukh he comments on (Sefaria numbers him on OC as Siman:Se'if:Comment).
    `node tools/gra_readings.js` prints both readings for every Gra place beside the sentence that cites him. A bare
    number takes its siman from the Shulchan Arukh or commentary cited just before it, or from the Levush or the Pri
    Ḥadash beside it ("Levush 73:2; Gra 8").
  - a bare "Rosh 14:9" can be a tractate or his responsa; "Rosh 1" in 21-14 is the Rosh on Megilla 4:1.
- Not the Rosh: Besamim Rosh, Keter Rosh, Tosafot HaRosh (Sefaria has it only on Berakhot, Kiddushin, Niddah and
  Horayot) and commentaries on the Rosh (Korban Netanel, Pilpula Ḥarifta).
- A Hebrew name with no place after it ("ולרא"ש", "הגר"א שעלו לארץ") is a name, not a citation, and is not marked.
  "רא"ש לנדרים לח, א" links the folio only.
- Official text is untouched: only link markup is added.

## Coverage, before and after (`node tools/cite_audit.js --xl www/xl --fr work/fr`, baseline main 182e72d)

| Text | Linked before | Linked after | Added | Marked, not linked, before | after |
|---|---|---|---|---|---|
| en (Har Bracha) | 13870 | 13918 | 48 | 2892 | 2844 |
| ai-en | 14706 | 14812 | 106 | 3083 | 2977 |
| he | 14585 | 14658 | 73 | 2356 | 2194 |
| es | 18787 | 18847 | 60 | 1817 | 1757 |
| pt | 15871 | 15972 | 101 | 2594 | 2493 |
| fr | 15861 | 15963 | 102 | 2837 | 2735 |
| **All** | **93680** | **94170** | **490** | **15579** | **15000** |

Notes on the three works alone (every language): 800 before, 221 after.

| Work | Before | After | What is left |
|---|---|---|---|
| Bi'ur Ha-Gra | 258 | 29 | the places below |
| Rosh | 287 | 23 | other books with Rosh in the name, and one number Sefaria does not have |
| Rashba | 255 | 169 | responsa Sefaria does not have (part I: 139, parts II–III: 28), Torat HaBayit 2 |

Some Hebrew notes went because they were never citations: a bare name ("לרא"ש רק") or "מערכת ראש השנה" read as the
Rosh.

## Notes in the reader's language

Every citation note now reads in Spanish, Portuguese, French and Hebrew (305 distinct notes, none left in English). In
Hebrew the books inside a note are named in Hebrew ("אגרות משה אינו בספריא, ולכן אין קישור."), from
`PEARLS_UI_HE_NAMES` in `www/ui-words.js`; before, 10,601 Hebrew notes carried an English name.

## Left for a person

Copied from the book, with the chapter id. Each one stays plain, with its note.

### The Gra, no clear reading

- **20-15**, after SA YD 141:8: “(Shakh 36; Gra 39; Ḥakham Tzvi 60)”; Hebrew “(ש"ך לו; גר"א לט; חכ"צ ס)”. Sefaria's
  Gra on YD 141 has 35 comments, so there is no number 39, and none of his comments on se'if 8 fits.
- **21-14**, OC 153: “Magen Avraham 153:14; Eliya Rabba 17; Gra 31; Mishna Berura 37”. Read as his se'if katan, 31
  falls on se'if 10 (an individual selling his own Torah scroll), while the Magen Avraham and the Mishna Berura cited
  with him are on se'if 7; OC 153 has no se'if 31.
- **17-34**: “(Pri Ḥadash 99:21; Gra 11)”; Hebrew “(פר"ח צט, כא; גר"א יא)”. The Gra's comment 11 on YD 99 is about
  dry and liquid mixtures (חתיכה נעשית נבילה); the passage is about “kamma kamma batel” and the mixture reawakening.
  Not clear enough.

### The Gra, no siman given

- **11-01** (ai-en): “See the Rishon Le-Tziyon, and the Be’ur Ha-Gra 14, and Shevet Ha-Levi”.
- **18-10**: “(Gra 34; Responsa Rabbi Akiva Eiger 39)” (ai-en); Hebrew “(גר"א לד; שו"ת רעק"א לט)”. Also Hebrew “הגר"א צו, הקשה על שו"ע שפסק שרק זחילה ניכרת פוסלת”, Portuguese “O Gra 96 levantou uma dificuldade”.
- **20-24**: Hebrew “מנגד, הגר"א יא, נטה להקל”; Spanish “En cambio, el Gra 11 se inclinó a ser indulgente”
- **21-03**: “So wrote the Baḥ, Eliya Rabba, Gra 1, Torat Ḥayim Sofer 1”; Hebrew “כ"כ ב"ח, אליה רבה, גר"א א, תורת חיים סופר א”.

### The Rashba's responsa Sefaria does not have

Part I (Sefaria has only 98, 150, 253, 395 and 413), with the chapters that cite each:

- 04-07 “Rashba 1:499”
- 07-01 “Rashba 1:414”, “הרשב"א ח"א תיד”
- 10-02 “Rashba (1:192)”
- 10-16 “Rashba (1:82)”
- 10-17 “Rashba 1:245”, “Rashba (1:245)”, “רשב"א א, רמה”
- 12-01 “Rashba 1:247”
- 14-02 “Rashba 1:693”
- 14-05 “Rashba 1:614”
- 15-01 “Rashba 1:148”
- 17-04 “רשב"א א, רנט”, “Rashbá 1:259”, “Rashba 1:259”
- 17-16 “הרשב"א א, יח”, “Rashba 1:18”
- 17-19 “Rashba 1:18”, “הרשב"א א, יח”
- 17-23 “Rashba 1:274”, “Rashba (1:275)”, “רשב"א א, רעד”
- 17-27 “Rashba 1:248”, “הרשב"א א, רמח”, “Rashbá 1:248”
- 17-33 “Rashba 1:372”, “רשב"א א, שעב”
- 17-38 “Rashba 1:20”, “רשב"א א, כ”, “Rashbá 1:20”, “Rashba (1:109)”
- 20-04 “Rashba 1:10”, “רשב"א א, י”, “Rashbá 1:10”
- 20-14 “Rashba 1:8”, “הרשב"א א, ח”, “Rashbá 1:8”
- 20-15 “Rashba 1:167”, “רשב"א א, קסז”, “Rashbá 1:167”
- 20-16 “Rashba 1:548”, “רשב"א א, תקמח”
- 20-20 “Rashba 1:220”, “הרשב"א א, רכ”
- 20-25 “Rashba 1:148”, “רשב"א א, קמח”
- 20-27 “Rashba 1:132”, “רשב"א א, קלב”
- 20-29 “Rashba 1:167”, “הרשב"א א, קסז”
- 20-30 “Rashba 1:194”, “הרשב"א א, קצד”
- 21-02 “Rashba (1:434)”, “Rashbá (1:434)”
- 21-03 “Rashba (1:123)”, “Rashbá (1:123)”
- 21-04 “Rashba (1:639)”, “Rashbá (1:639)”
- 21-07 “Rashba 1:90”, “הרשב"א א, צ”, “Rashbá 1:90”
- 21-09 “Rashba 1:144”, “רשב"א א, קמד”, “Rashbá 1:144”
- 21-10 “Rashbá (1:1056)”, “Rashba (1:1056)”
- 21-14 “Rashba 1:617”, “רשב"א א, תריז”
- 21-15 “Rashba 1:119”, “Rashba 1:185”, “Rashba (1:206)”, “רשב"א א, קיט”, “רשב"א א, קפה”, “Rashbá (1:206)”

Parts II and III:

- 10-12 “Rashba 3:283”, “רשב"א ג, רפג”
- 17-37 “Rashba 3:214”, “הרשב"א ג, ריד”
- 19-08 “Rashba 2:16”, “הרשב"א ב, טז”
- 20-20 “Rashba 2:281”, “רשב"א ב, רפא”, “הרשב"א ב, רפא”
- 21-02 “Rashba (3:280)”, “Rashbá (3:280)”
- 21-03 “Rashba (3:282)”, “Rashbá (3:282)”

### Other

- **04-12** (en): “Responsa Rosh 3:23”: Sefaria’s responsa of the Rosh have no klal 3, siman 23.
- **17-32, 17-34**: “רשב"א תוה"ב ד, א”, “רשב"א תה"ב ד, א” (Torat HaBayit): Sefaria has it, but Pearls cannot point to this place yet.
- **20-20**: “ראש השנה א, ב” (in “מערכת ראש השנה”) keeps its Talmud note; it is not the Rosh.
