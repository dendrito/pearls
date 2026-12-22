# Translation brief: Peninei Halakha, Hebrew → French (AI translation for Pearls)

Everything in `work/TRANSLATE.md` applies (fidelity, completeness, licence, structure, citations, ambiguity marking with [?],
abbreviations), with the differences below. Translate **from the Hebrew** in `work/he/BB-CC.json`
(`work/he-en/BB-CC.json` for a chapter that has an official English). The Spanish
(`work/es/BB-CC.json`) and Portuguese (`work/pt/BB-CC.json`) AI translations are helpers: use them to check your reading of
a hard sentence, an abbreviation or a reference, but the Hebrew is the source. Never translate a helper, and where a helper
and the Hebrew differ, follow the Hebrew. Do not copy a helper's [?] marks without checking the Hebrew yourself.

**One form per word: `docs/glossary.md` wins.** Where this brief and the glossary give a word two spellings, use the glossary's: a
script counts Har Bracha's own published text and picks the form, so no rule here rests on memory. Never add a spelling rule with a
count typed by hand: list the word in `work/glossary/forms.json` and run `python3 tools/glossary.py measure`.

## Output
Write `work/fr/BB-CC.json`, same shape with French field names:
```json
{"book":"10","chapter":"04","chapter_fr":"Birkat Hamazon","sections":[
  {"slug":"10-04-01","title_fr":"La mitsva de Birkat Hamazon","body_fr":"<p>…</p>","notes_fr":[{"n":1,"fr":"…"}]}
]}
```
Done only when `python3 -I work/check.py --lang fr BB-CC` prints OK.

## Register
Clear, natural French of France, as written in French Jewish study books. Impersonal where the Hebrew is impersonal
("on doit", "il faut", "la personne"); "vous" only where the Hebrew addresses the reader directly. Quotations in « … »
with non-breaking spaces as French typography requires (a plain space is acceptable if it is consistent).
Two apostrophes, as Har Bracha prints them (14,028 ’ and 3,204 ‘ in their 18 chapters, no straight '): **’** for an elision
(l’homme, qu’il, aujourd’hui) and **‘** for ח and ע inside a Hebrew word (Pessa‘h, ‘Hanouka, Choul‘han ‘Aroukh, ‘Amida,
‘Ovadia, ha‘olam, A‘haronim).

## Hebrew terms (the usage of French-speaking Jewish communities)
- ח → **‘h** (Pessa‘h, ‘Hanouka, Yits‘haq), כ without dagesh → **kh** (berakha, halakha, Birkat).
  Ordinary Hebrew words in prose take ‘h too, never ḥ: **che‘hita**, **cho‘het**, **‘hélev**, **sefi‘him**, **‘hamets**,
  **‘houppa**, **‘hala**; ḥ stays only inside book titles and citations (Ḥullin, Shulḥan Aroukh). טרפה → **tréfa**, plural **tréfot**.
- ש → ch (Chabbat, Qidouch), the u sound → ou (Qidouch, Soukot), צ → ts (mitsva, matsa), **ק → q** as Har Bracha writes it
  (Yits‘haq, Aqiba, Ya‘aqov, miqvé, Qidouch, ‘iqar, Pisqé, Yalqout, Tsadiq; they write no k for ק), final ה not written.
- Prefix ה written **Ha** joined, capitalised when it begins a name: Hamotsi, Haguéfen; after Birkat it is lower case, as Har
  Bracha (Birkat hamazon 353, Birkat Hamazon 4; Birkat hagomel).
- Established forms: Chabbat, Qidouch, Havdala, Pessa‘h, Soukot (Souka), Roch Hachana, Yom Kipour, ‘Hanouka, Pourim, Torah,
  Guémara, Michna, Séfer, Talmud, Rambam, Rachi, téphilines, cohen/Cohanim (as Har Bracha), Ḥullin, tsitsit, cacheroute, cacher, mitsva/mitsvot,
  halakha/halakhot, berakha/berakhot, mélakha/mélakhot.
- Translate ordinary words (pain, vin, fruit, bénédiction when generic). Gloss a rare term once in parentheses.

## The Divine Name
- Hebrew prose ה' → **Dieu** (as Har Bracha's French: Dieu 304, Hachem 28); אלוקים → **Dieu**; הקב"ה → **le Saint béni
  soit-Il** (no comma).
- In a verse (whole or partial) the Name → **l’Éternel**.
- A blessing formula is quoted as Har Bracha quotes it: transliterated first, the French after it in brackets:
  « Baroukh Ata, Ado-naï, Elo-hénou, Mélekh ha‘olam, Boré péri haguéfen » (« Béni sois-Tu, Éternel, notre Dieu, Roi de
  l’univers, qui crées le fruit de la vigne »). A long liturgical text (Birkat hamazon, the seven blessings) may stay in French.
- Where the Names themselves are the subject, write them as the English does (Y-H-V-H, Ado-nai …).

## Citations
Keep the English house forms of `TRANSLATE.md` (SA OḤ 163:2, MB, Rema, Berakhot 49a, Rambam, Hilkhot Berakhot 3:2,
Yabi'a Omer, Peninei Halakha 3:4). They are references, not prose, and the app links them; do not translate them.
The series name is always **Peninei Halakha**, in prose and in citations. A note reference reads "note 4".
A number after a Peninei Halakha chapter (and section) is a footnote: "Kashrut 7:6, note 5", never "7:6:5". When the
Hebrew cites a place that plainly does not hold what it quotes, follow `TRANSLATE.md` (Sources and citations):
keep the Hebrew's numbers and list the slip in `work/corrections/for-har-bracha.md`.
**Names of works keep the house spelling of `TRANSLATE.md` too, wherever they appear**, because the app's citation links
only recognise those forms: Arukh Ha-shulḥan (not Aroukh Hachoul'han), Kaf Ha-ḥayim (not Kaf Ha'hayim), Mishnah Berurah,
Beur Halakha, Shulḥan Arukh, Halikhot Shlomo, Yabi'a Omer, Ben Ish Ḥai and so on. Check a helper (`work/es`, `work/pt`) to see
the form used. The same goes for tractates with a page (Pesaḥim 7a), Rishonim cited as sources (Rashi, Tosafot, Rosh)
and Tanakh books in a reference, by their Hebrew names (Bereshit, Shemot, Vayikra, Bamidbar, Devarim, Tehilim, Mishlei 3:6, Yeshayahu, Kohelet; never Genesis, Exodus, Exode, Psaumes). The French spelling rules above are for Hebrew words in running prose.

## Numbers and measures
Arabic numerals; **kazaït**, **revi‘it**, **kabeitsa** (Har Bracha's forms) keep the Hebrew term, with the author's own conversions.

## Settled in the first chapters (match these)
- Cross-references: "plus haut 3:6", "plus loin 10, note 11".
- Blessing names as Har Bracha writes them: Hamotsi, Mézonot, Al hami‘hia, Mé‘ein chaloch, Boré Néfachot, Haguéfen,
  Chéhakol, Ha‘ets, Ha-adama, Hatov vé-hamétiv, Birkat hamazon, Birkat hagomel, Zimoun (with a capital, 307 against 1).
- "a priori" / "a posteriori" for lekhatḥila / bediavad, never « après coup » for the halakhic בדיעבד; « après coup » only
  where the Hebrew means "in hindsight" (11-01-18).
- A person's name follows the French prose rules (Rav Mordekhaï Eliyahou); a book title keeps the house form.

## Words and expressions, measured against Har Bracha's French (29 Nov 2026)
Counted in the 18 official chapters Pearls had then (Berakhot; it has 170 now) against our AI text; evidence and the places each rule would change are in
`docs/translation-rules-audit.md`. Their Berakhot is one volume, so a form they never had occasion to write is not a rule.
- **Guémara** (19, never Guemara).
- ארץ ישראל → **terre d’Israël**, lower-case t (61, never Terre); חז"ל → **nos sages**, lower case mid-sentence.
- A person named יוסף is **Yossef** (Rav Ovadia Yossef; 78, never Yosef); a work keeps its house form (Beit Yosef, Yalkut
  Yosef, Birkei Yosef), so citations link.
- **Séfer** in prose (26, never Sefer); a work's title in a reference keeps the house form (Sefer Ha-ḥinukh).
- Begin a sentence as French does, not with the Hebrew ו: Har Bracha opens 89 sentences with "Et" per million characters,
  our AI text 1,117. Join it to the previous sentence or use de plus, en outre, ainsi.
- For "therefore" Har Bracha mostly writes **par conséquent**, **aussi**, **ainsi** (90, 108 and 181 per million characters)
  and rarely **c’est pourquoi** (19); our AI text has c'est pourquoi 289 times per million. Vary it as they do.

## Har Bracha's own conventions (Curió, 17 Nov 2026: "do it the way PH does it")
- God: **Dieu** or **l’Éternel** (as Har Bracha's French; not "D.ieu"); prose **Dieu**.
- A Name in transliteration is hyphenated: **Ado-naï**, **Elo-hénou** (never Adonaï, Elohénou).
- Spellings: **Chabbat** (tractate citations stay "Shabbat 21a"), **Richonim**, **A‘haronim**, **Rabbénou** (Rabbénou Tam), a rabbi named יצחק is **Yits‘haq**, and the people of the Bible have their French names, as Har Bracha writes them (Isaac, Moïse, Jacob, Salomon: see the glossary), and the work is **Nimukei Yosef**.
- **Follow Har Bracha's own published form** (Curió, 8 Dec 2026: "always follow their form"). Wherever Har Bracha has published a translation in the language you are writing, write names, titles, the Divine Name and terms the way it does, even where that is less literal than the Hebrew; measure their text before choosing. Add nothing they don't write. מרן הרב קוק and a bare מרן הרב are **le Rav Kook** (du Rav Kook, au Rav Kook), as Har Bracha's French writes it; « notre maître » only where they use it (Rav Tsvi Yehouda, Rav Avraham Shapira). A bare מרן is **Maran** ; no name in brackets. מר"ן can be מ + ר"ן, "from the Ran" : « וכן עולה מר"ן » beside the Rema 282:1 is **c’est aussi ce qui ressort du Ran**.

## Terms Har Bracha's French uses (Curió, 22 Nov 2026: "fully, terms too")
Measured on Har Bracha's 18 French Berakhot chapters (`/mnt/project-files/pearls-languages/glossary-measured-es-fr.md`):
- **bénédiction** (berakha only where the Hebrew word itself is discussed), **décisionnaires** for poskim,
  **nos sages** for 'Hazal, **ablution des mains** for netilat yadayim (the blessing name « Al nétilat yadaïm » stays).
- **Qidouch** (kiddouchin, the marriage, unchanged), **kazaït**, **revi'it**, **Mézonot**, **Chabbat**.
- In prose **le Talmud de Babylone** / **le Talmud de Jérusalem**; a reference keeps the house form (Bavli Pesaḥim 21b,
  Yerushalmi Orla 3:1) so it links to the right work.
- **mitsva** stays: Har Bracha's French keeps it (with commandement where the Hebrew is ציווי).
- Rambam, Rashi, Tosafot and the codes keep the house form even in prose, so citations link (Har Bracha writes Maïmonide,
  Rachi, Tossephot).

## Lessons from readers

Approved reader reports that apply beyond one place (work/corrections/README.md). Follow them like the rules above.
