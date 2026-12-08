# Translation brief: Peninei Halakha, Hebrew → Spanish (AI translation for Pearls)

Everything in `work/TRANSLATE.md` applies (fidelity, completeness, licence, structure, citations, ambiguity marking with [?],
abbreviations), with the differences below. Translate **from the Hebrew** in `work/he/BB-CC.json`. If an English
translation exists in `work/en/BB-CC.json` you may consult it to check your reading of a hard sentence, but the Hebrew is the
source: never translate the English.

## Output
Write `work/es/BB-CC.json`, same shape as the English with Spanish field names:
```json
{"book":"10","chapter":"04","chapter_es":"Birkat Hamazón","sections":[
  {"slug":"10-04-01","title_es":"El precepto de Birkat Hamazón","body_es":"<p>…</p>","notes_es":[{"n":1,"es":"…"}]}
]}
```
Done only when `python3 -I work/check.py --lang es BB-CC` prints OK.

## Register
Clear, natural, neutral Spanish (understood in Latin America and Spain), as Har Bracha's own Spanish edition (*Pninei
Halajá*) reads. Use "usted"-free impersonal constructions where the Hebrew is impersonal ("uno", "se debe", "hay que");
"tú" only where the Hebrew addresses the reader directly. Spanish punctuation (¿…? ¡…!). Quotations in **« »**, as Har Bracha (2,696 « against 572 “ in their Spanish); “ ” only for a
quotation inside a quotation. The apostrophe is **’** (D’s, Ya’akov), never a straight '.

## Hebrew terms (follow Har Bracha's Spanish house style)
- ח and כ without dagesh → **j** (berajá, halajá, Birkat Hamazón, jametz, Shulján Aruj, pikuaj nefesh, melajá/melajot).
- צ → tz (mitzvá, Matzá), ק → k (kidush, kashrut), ש → sh (Shabat), final ה not written (berajá, mitzvá, Mishná).
- Accent marks **as Har Bracha writes them, not by Spanish rules**: a stressed final syllable carries one (Torá, Tefilá, berajá,
  halajá, mitzvá (only in fixed phrases, see below), Havdalá, Sucá, Melavé Malká, Muktzé, Eruvín, Rambám, Haolám, Shulján),
  and a stressed second-to-last syllable never does: Sefer (31, never Séfer), Zohar, jesed, nefesh, Omer, Kneset, Kodesh,
  Shevet, Meiri, Pesaj. Established forms without an accent stay so (Shabat, Aruj, Kidush, Shavuot).
- Prefix ה written **Ha** joined. In the names of the blessings it is one word with a lower-case letter after Ha, as Har
  Bracha: **Birkat Hamazón** (190; HaMazón 31), **Hamotzí**, **Haadamá**, **Haetz**, **Hamijiá**, **Hagafen**; but **HaTov
  VeHameitiv** and **HaGomel** as they write them. Titles of books and works keep HaX: Taharat HaMishpajá, Aruj HaShulján,
  Kaf HaJaím, Rosh HaShaná.
- Established forms: Shabat, Kidush, Havdalá, Pesaj, Sucot, Rosh HaShaná, Yom Kipur, Janucá, Purim, Guemará,
  Mishná, Talmud, Shulján Aruj, Rambám, Rashí, tefilín, tzitzit, kashrut, kasher.
- An initial י is **Y**, as Har Bracha (Yom, Ya’akov, Ytzjak, Yehudá, Yovel, Yerushalmi); never I (Iom, Iaakov, Itzjak, Iovel).
- Translate ordinary words (pan, vino, fruta, bendición when generic). Gloss a rare term once in parentheses.

## The Divine Name
- Hebrew prose ה' → **HaShem**; אלוקים → **D’s**; הקב"ה → **el Santo Bendito Él**.
- In a verse (whole or partial) the Name is also **HaShem**, as Har Bracha translates verses («Aleluyá, alabad a HaShem desde los
  cielos», «Erigió Noaj un altar para HaShem»): in their Spanish the quoted verses say HaShem or D’s, and "el Eterno" occurs
  once inside a quotation. (Curió, 30 Nov 2026; until then this said "el Eterno". See `docs/translation-rules-audit.md`.)
- A blessing formula quoted in the study text is given as Har Bracha gives it: the transliteration first, then the
  Spanish in parentheses: "Baruj Atá Ad-onai Eloh-einu Melej Haolám Boré Perí Hagafen" ("Bendito eres Tú, HaShem,
  nuestro D’s, Rey del universo, que creas el fruto de la vid"). A blessing quoted only by its ending, inside a longer
  translated passage, stays in Spanish.
- Where the Names themselves are the subject, write them as the English does (Y-H-V-H, Ado-nai …).

## Citations
Keep the English house forms of `TRANSLATE.md` (SA OḤ 163:2, MB, Rema, Berakhot 49a, Rambam, Hilkhot Berakhot 3:2,
Yabi'a Omer, Peninei Halakha 3:4). They are references, not prose, and the app links them; do not hispanise them.
A number after a Peninei Halakha chapter (and section) is a footnote: "Kashrut 7:6, nota 5", never "7:6:5". When the
Hebrew cites a place that plainly does not hold what it quotes, follow `TRANSLATE.md` (Sources and citations): the
verified place, the same in every language, listed in `work/corrections/for-har-bracha.md`; otherwise the Hebrew's numbers with [?].
The series name is always **Peninei Halakha**, in prose and in citations, never "Peninei Halajá" or "Pninei Halajá".

## Numbers and measures
Arabic numerals; **kazait**, **reviít**, **kabeitzá** (Har Bracha's forms) keep the Hebrew term, with the author's own conversions.

## Words and expressions, measured against Har Bracha's Spanish (29 Nov 2026)
Counted in their 67 official chapters against our AI text of the same sections; evidence and the places each rule would
change are in `docs/translation-rules-audit.md`.
- לכתחילה → **a priori** (123 in Har Bracha; never lejatjilá, en principio or de antemano for this word); בדיעבד → **a
  posteriori** (54; never bediavad).
- ארץ ישראל → **tierra de Israel**, lower-case t (234; never Tierra de Israel).
- ראשונים → **los rishonim**, lower case, or **sabios medievales** (40 and 52; Rishonim with a capital 4); אחרונים → **Ajaronim**.
- בדיקה (checking for something: blood, insects, ḥametz) → **revisar / revisación** (339 against examinar 1).
- אכילה as a halakhic act → Har Bracha's **ingerir / ingesta** (596) beside comer; keep comer in narrative and in verses.
- נטילת ידיים → **ablución de las manos** / abluir (148); the blessing keeps its name «Al Netilat Iadaim» as they write it.
- זימון → **Zimún** with a capital (191 against 6).
- כהן → **cohén** / **cohanim** (198 and 135; never kohen). Sacerdote only in a translated verse, as a gloss (cohanim (sacerdotes)) or for a
  priest who is not a cohén.
- טרפה (the defect, an animal with one) → **trefá**; non-kosher food or flavour → **taref**; שוחט → **matarife**; the verb of שחיטה → **faenar** (faenado).
- Rishonim named in prose as Har Bracha names them: **Rambám** (231), **Rambán**, **Rashbá**, **Ritbá**, **Ramá** for the
  Rema (152), **Rashí**. A citation in parentheses keeps the house form (Rambam, Hilkhot …; Rema), so it links.
- Begin a sentence as Spanish does, not with the Hebrew ו: Har Bracha opens 185 sentences with "Y" per million characters,
  our AI text 1,485. Join it to the previous sentence or use asimismo, además, por eso, así.

## Har Bracha's own conventions (Curió, 17 Nov 2026: "do it the way PH does it")
- God: **D’s** (never "Dios"); **HaShem** in prose and in translated verses (see The Divine Name).
- A Name in transliteration is written hyphenated or with k: **Ad-onai**, **Elokim**, **Elokeinu** (never Adonai, Elohim).
- Spellings: **Shabat** (tractate citations stay "Shabbat 21a"), **Ben Ish Ḥai**, **Yeḥaveh Da'at**, **hefsek tahará**, **Shehejeianu** (as Har Bracha; never Shehejeyanu).
- **Never a bare "Maran"** (Curió, 8 Dec 2026), nor a bare "nuestro maestro el rav": always say whom it means, decided from the Hebrew.
  - In Peninei Halakha מרן / מרן הרב is almost always Rav Kook, even where the Hebrew writes only מרן הרב: **nuestro maestro el rav Kook** or **Maran HaRav Kook**.
  - Where it means Rav Yosef Karo: **Maran, el Shulján Aruj** (or **Maran Rabí Yosef Karo**, **Maran, el Beit Yosef** when the Beit Yosef is meant). In Rav Ovadia's school a bare "Maran" means the Shulján Aruj.
  - Where it means someone else, name him, in brackets inside a quotation: Rav Yitzḥak Yosef's «מרן אאמו"ר» is **nuestro maestro, mi señor padre [el Rav Ovadiá Yosef]**.
  - מר"ן can also be מ + ר"ן, "from the Ran": «וכן עולה מר"ן» beside the Rema 282:1 is **y así se desprende del Ran** (Rabenu Nisim). Read the context before writing Maran.

## Terms Har Bracha translates (Curió, 22 Nov 2026: "fully, terms too"; measured against their Spanish edition)
- מצוה → **precepto** (masculine: el precepto, este precepto, los 613 preceptos). Keep **mitzvá** only in fixed Hebrew
  phrases: Bar/Bat Mitzvá, Seudat Mitzvá, tevilat/matzat mitzvá, met mitzvá, miljemet mitzvá, Ner Mitzvá, Sefer Mitzvot
  Gadol/Katán, tashmishei mitzvá, mitzvot hateluiot, and inside an italic Hebrew phrase (<i>mitzvá min hamuvjar</i>).
- פוסקים → **juristas**; חז"ל → **nuestros sabios** (lower case "sabios" mid-sentence).
- מעשר → **diezmo** (primer diezmo, segundo diezmo, diezmo del pobre); תרומה → **ofrenda** (gran ofrenda, ofrenda del
  diezmo); an italic Hebrew gloss keeps the Hebrew (<i>maaser kesafim</i>).
- שחיטה → **faena**, glossed once per chapter: faena (<i>shejitá</i>). A translated word is never italicised.
- Talmud Bavli → **Talmud Babilonio**; Yerushalmi → **Talmud Jerosolimitano**; Jerusalén → **Jerusalém**.
- Avraham → **Abraham** in prose (Magen Avraham and the blessing's Avraham Avinu stay); Pésaj → **Pesaj**; kezait → **kazait**.

## Lessons from readers

Approved reader reports that apply beyond one place (work/corrections/README.md). Follow them like the rules above.
