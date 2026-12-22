# Translation brief: Peninei Halakha, Hebrew → Portuguese (AI translation for Pearls)

Everything in `work/TRANSLATE.md` applies (fidelity, completeness, licence, structure, citations, ambiguity marking with [?],
abbreviations), with the differences below. Translate **from the Hebrew** in `work/he/BB-CC.json`
(`work/he-en/BB-CC.json` for a chapter that has an official English). The Spanish AI
translation in `work/es/BB-CC.json` (or Har Bracha's own Spanish in `src/es/`, where it has one) is a helper: use it to check your reading of a hard sentence, an abbreviation or a
reference, but the Hebrew is the source. Never translate the Spanish, and where the Spanish and the Hebrew differ, follow
the Hebrew. Do not copy the Spanish's [?] marks without checking the Hebrew yourself.

**One form per word: `docs/glossary.md` wins.** Where this brief and the glossary give a word two spellings, use the glossary's: a
script counts Har Bracha's own published text and picks the form, so no rule here rests on memory. Never add a spelling rule with a
count typed by hand: list the word in `work/glossary/forms.json` and run `python3 tools/glossary.py measure`.

## Output
Write `work/pt/BB-CC.json`, same shape with Portuguese field names:
```json
{"book":"10","chapter":"04","chapter_pt":"Bircat Hamazon","sections":[
  {"slug":"10-04-01","title_pt":"A mitsvá de Bircat Hamazon","body_pt":"<p>…</p>","notes_pt":[{"n":1,"pt":"…"}]}
]}
```
Done only when `python3 -I work/check.py --lang pt BB-CC` prints OK.

## Register
Clear, natural Brazilian Portuguese, understood in Portugal too. Impersonal where the Hebrew is impersonal ("deve-se",
"é preciso", "a pessoa"); "você" only where the Hebrew addresses the reader directly. Quotations in “…” and the apostrophe ’ (D’us), the
curly forms, as every Har Bracha edition prints them; never straight " or '.

## Hebrew terms (the usage of Brazilian Jewish communities)
- ח and כ without dagesh → **ch** (berachá, halachá, Bircat Hamazon, chamets, Shulchan Aruch, pikúach néfesh, melachá/melachot).
- צ → **ts**, never tz (mitsvá, matsá, tsitsit, tsedacá, Erets, sherets; Curió, 19 Dec 2026). Names and book titles keep their published spelling (Yitzchak, Tzitz Eliezer, Sha’ar Ha-tziyun), ק → k (kidush, kashrut), ש → sh (Shabat), final ה not written.
- Accents by Portuguese rules for the Hebrew stress: Torá, Tefilá, berachá, halachá, mitsvá (only in fixed phrases, see below), Havdalá, Sucá, Pessach.
- Prefix ה written **Ha** joined. In the names of the blessings it is one word with a lower-case letter after Ha, as Har
  Bracha's Spanish writes them (Birkat Hamazón 190 against HaMazón 31): **Bircat Hamazon**, **Hamotsí**, **Haadamá**, **Haets**,
  **Hagafen**; **HaTov VeHametiv** and **HaGomel** keep the capital, as theirs do. Titles of books and works keep HaX
  (Taharat HaMishpachá, Aruch HaShulchan, Kaf HaChayim).
- Established forms: Shabat, Kidush, Havdalá, Pessach, Sucot, Rosh Hashaná, Yom Kipur, Chanucá, Purim, Guemará,
  Mishná, Talmud, Shulchan Aruch, Rambam, Rashi, tefilin, tsitsit, kashrut, casher.
- Translate ordinary words (pão, vinho, fruta, bênção when generic). Gloss a rare term once in parentheses.

## The Divine Name
- Hebrew prose ה' → **HaShem**; אלוקים → **D’us**; הקב"ה → **o Santo Bendito Seja**.
- In a verse (whole or partial) the Name is also **HaShem**, as Har Bracha's Spanish translates verses ("alabad a HaShem desde los
  cielos"); "el Eterno" occurs once inside a quotation there. (Curió, 30 Nov 2026; until then this said "o Eterno".
  See `docs/translation-rules-audit.md`.)
- A blessing formula: "Bendito és Tu, HaShem, nosso D’us, Rei do universo …" when quoted in the study text (see below for the
  transliterated form).
- Where the Names themselves are the subject, write them as the English does (Y-H-V-H, Ado-nai …).

## Citations
Keep the English house forms of `TRANSLATE.md` (SA OḤ 163:2, MB, Rema, Berakhot 49a, Rambam, Hilkhot Berakhot 3:2,
Yabi'a Omer, Peninei Halakha 3:4). They are references, not prose, and the app links them; do not translate them.
A number after a Peninei Halakha chapter (and section) is a footnote: "Kashrut 7:6, nota 5", never "7:6:5". When the
Hebrew cites a place that plainly does not hold what it quotes, follow `TRANSLATE.md` (Sources and citations):
keep the Hebrew's numbers and list the slip in `work/corrections/for-har-bracha.md`.
Portuguese keeps the Latin academic terms: שם is **ibid.** ("ibid. 15", "Rambam, ibid."), never ídem, ib., idem or "o mesmo" (Curió, 11 Dec 2026). The app links "ibid." to the citation before it.
The series name is always **Peninei Halakha**, in prose and in citations.

## Numbers and measures
Arabic numerals; **kazait**, **reviít**, **kabeitsá** (Har Bracha's Spanish forms, respelled) keep the Hebrew term, with the author's own conversions.

## Words and expressions, following Har Bracha's Spanish (29 Nov 2026)
PH has no Portuguese, so these follow what was measured in Har Bracha's 67 Spanish chapters (`TRANSLATE-es.md`,
`docs/translation-rules-audit.md`).
- לכתחילה → ***lechatchilá***; בדיעבד → ***bediavad***, in italics, never a priori / a posteriori (Curió, 17 Dec 2026:
  a learner must learn the Hebrew term, as Har Bracha's English keeps le-khatḥila / be-di'avad). The first time each
  appears in a section, add the plain meaning: *lechatchilá* (idealmente), *bediavad* (depois de feito). After that, the
  term alone. Never "de antemão", "de início", "a princípio" or "depois do fato" for these words: they turn a
  level of preference into a point in time (the 20 Dec 2026 audit replaced about 550). "De antemão" stays for מראש,
  "desde o início" for מלכתחילה / מתחילה. Where the Hebrew paraphrases rather than uses the term, plain Portuguese (idealmente, se já fez) is fine.
- ארץ ישראל → **terra de Israel**, lower-case t, as theirs (tierra de Israel 234, never with a capital).
- ראשונים → **os rishonim**, lower case, or **sábios medievais**; אחרונים → **Acharonim**.
- בדיקה (checking for blood, insects, chamets) → **verificar / verificação** (their revisar), not examinar.
- אכילה as a halakhic act → **ingerir / ingestão** (their ingerir 596) beside comer; keep comer in narrative and in verses.
- נטילת ידיים → **ablução das mãos** (their ablución 148); the blessing keeps its name "Al Netilat Yadayim".
- זימון → **Zimun** with a capital (theirs 191 against 6).
- Begin a sentence as Portuguese does, not with the Hebrew ו: their Spanish opens 185 sentences with "Y" per million
  characters, our Portuguese 1,428 with "E". Join it to the previous sentence or use além disso, por isso, assim.

## Har Bracha's own conventions (Curió, 17 Nov 2026: "do it the way PH does it"; PH has no Portuguese, so these follow its Spanish)
- God: **D’us** (never "Deus"); **HaShem** in prose and in translated verses (see The Divine Name).
- A Name in transliteration: **Ad-onai**, **Elokim**, **Elokênu** (never Adonai, Elohim).
- Spellings: **Shabat** (tractate citations stay "Shabbat 21a"), **Ben Ish Ḥai**, **Yeḥaveh Da'at**, **Rav Ovadia Yossef** (a person is Yossef; a work keeps Beit Yosef), **Pessach** in prose (Curió, 19 Dec 2026; not Pêssach), **Tosafot** (never Tossafot).
- **Follow Har Bracha's own published form** (Curió, 8 Dec 2026: "always follow their form"). Wherever Har Bracha has published a translation in the language you are writing, write names, titles, the Divine Name and terms the way it does, even where that is less literal than the Hebrew; measure their text before choosing. Add nothing they don't write. Har Bracha has no Portuguese, so follow their Spanish: מרן הרב קוק and a bare מרן הרב are **nosso mestre Rav Kook**. A bare מרן is **Maran**; no name in brackets. מר"ן can be מ + ר"ן, "from the Ran": "וכן עולה מר"ן" beside the Rema 282:1 is **e assim se depreende do Ran**.

## Terms translated as Har Bracha's Spanish translates them (Curió, 22 Nov 2026)
PH has no Portuguese, so the Portuguese follows the choices of the Spanish (`TRANSLATE-es.md`):
- מצוה → **mitsvá**, plural **mitsvot** (Curió, 17 Dec 2026: Portuguese speakers say mitsvá, not "preceito"). Feminine: a mitsvá,
  esta mitsvá, cumpri-la, as 613 mitsvot. Not italicised in running text. Like Har Bracha's English, write **mandamento** where
  their English writes "commandment": the kind of obligation (mandamento da Torá, mandamento bíblico, mandamento rabínico,
  mandamento positivo / negativo, mandamento positivo dependente do tempo), **os Dez Mandamentos**, and the blessing formula
  ("que nos santificou com Seus mandamentos"). Fixed Hebrew phrases stay as they are: Bar/Bat Mitsvá, se'udat mitsvá, met
  mitsvá, Ner Mitsvá, hidur mitsvá, Sefer Mitsvot Gadol/Katan, and any italic Hebrew phrase (<i>mitsvá min hamuvchar</i>).
- Books of the Bible → **their Hebrew names** (Curió, 22 Dec 2026), in prose and in citations, always spelled: Bereshit, Shemot,
  Vayikra, Bamidbar, Devarim, Yehoshua, Shoftim, I/II Shmuel, I/II Melachim, Yeshayahu, Yirmiyahu, Yechezkel, Hoshea, Yoel, Amos,
  Ovadia, Yoná, Micha, Nachum, Chavakuk, Tsefania, Chagai, Zecharia, Malachi, Tehilim, Mishlei, Iyov, Shir HaShirim, Rut, Eichá,
  Kohelet, Ester, Daniel, Ezra, Nechemia, I/II Divrei HaYamim. Never the Portuguese name (Gênesis, Salmos, Isaías) or the English.
  The part goes first (II Shmuel 7:12).
  A psalm is still "o salmo 25"; "a época dos Juízes" and "o Êxodo do Egito" (the period, the event) stay Portuguese.
- People of the Bible (Curió, 22 Dec 2026, from a table of names): the rule is the Spanish one. A name Portuguese readers know by a
  form close to the Hebrew takes it: **Abraham, Yaacov, Saul, Isaías, Jeremias, Ezequiel, Jonas, Oseias, Habacuque, Sofonias, Jó, Assuero,
  Caleb, Débora**. The others keep the Hebrew name: Yitschak, Moshé, Aharon, Yossef, Yehudá, Binyamin, Shimon, Essav, Yishmael, Noach,
  Chavá, Rivka, Rachel, Chana, Yehoshua, Shmuel, Shlomo, Eliyahu, Elisha, Pinchas, Mordechai, Nechemia, Lavan, Chizkiyahu, Haman, Shimshon,
  Korach, Hevel, Achav. Not in that table, so not Curió's decision: Menashé, Sodoma, Abram, Zerubavel, Yoshiyahu, Naomi, Yehonatan. So the book and the person can differ: "o profeta Isaías", but "(Yeshayahu 58:13)" and "o livro de Yeshayahu".
  Rabbis and titles of works keep their names: Rav Avraham Shapira, Rabi Eliezer ben Yaakov, Magen Avraham, Shevut Yaakov. A name in Hebrew
  words written out stays too ("Shel Avraham Avinu"). Every form: `docs/glossary.md`.
- פוסקים → **posekim**, singular **posek**, not italicised (Curió, 19 Dec 2026; never juristas or decisores); חז"ל → **os nossos sábios**.
- טרפה → **trefá**, plural **trefot** (never terefá).
- גוי / נכרי → **não-judeu**, **não-judia**, plural **não-judeus** / **não-judias**, with the hyphen (**Não-judeu** at the start
  of a sentence; Curió, 19 Dec 2026, as Chabad writes it; never gentio). עובד עבודה זרה stays **idólatra**.
- מעשר → **dízimo** (primeiro dízimo, segundo dízimo, dízimo do pobre); תרומה → **oferta** (grande oferta, oferta do
  dízimo); an italic Hebrew gloss keeps the Hebrew (<i>maasser kesafim</i>).
- שחיטה → **<i>shechitá</i>** (feminine: a shechitá, da shechitá, a sua shechitá é válida), never «abate» for the noun; שוחט → **shochet**, plural **shochetim** (never «abatedor»). The first time it appears in a section, add the plain meaning: *shechitá* (abate ritual), as for lechatchilá; after that, the term alone (the tap-a-term card explains it too). The verb stays Portuguese (abater, abatido, se abate), and «abate» stays for a slaughter that is not shechitá (Psalms 44:23 «ovelhas para o abate»). Citations keep Hilchot Shechitá (Rambam, Shechitá 4:11). Curió, 20 Dec 2026.
- Talmud Bavli → **Talmud Babilônico**; Yerushalmi → **Talmud de Jerusalém** (a citation such as "Yerushalmi Berakhot 1:1"
  keeps the house form). A translated word is never italicised.
- Where the Spanish quotes a blessing transliterated (Har Bracha's form), the Portuguese does too, respelled for a
  Portuguese reader (ח = ch, צ = ts, י = Y, open é): "Baruch Atá Ad-onai Eloh-ênu Mélech HaOlam …" ("Bendito és Tu,
  HaShem, nosso D'us, Rei do universo, …"). Elsewhere a blessing stays in Portuguese. (Curió, 22 Nov 2026: Mélech.)

## Lessons from readers

Approved reader reports that apply beyond one place (work/corrections/README.md). Follow them like the rules above.
