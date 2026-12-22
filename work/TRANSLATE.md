# Translation brief: Peninei Halakha, Hebrew → English (AI translation for Pearls)

You are translating chapters of *Peninei Halakha* by Rabbi Eliezer Melamed (Yeshivat Har Bracha) from Hebrew into English.
The text is licensed CC BY 4.0 by Har Bracha; the translation will be shown to readers clearly labelled "AI translation".
Readers will use it to learn halakha, so fidelity is the overriding requirement.

Licence evidence (checked 2026-10-27): https://ph.yhb.org.il/terms/ §2.1 "כל התוכן באתר ניתן ברישיון CC BY 4.0"; §2.2 permits
translating, summarising, derivative works and AI training, even commercially, except "direct marketing" (selling a complete
copy, §1.4/§5). §5.2 lists translation as a permitted derivative. The site-footer "All rights reserved" is generic; the terms page governs.

## What a translation is made from, and when (Curió, 21 Dec 2026)
- **The Hebrew is the original. Every translation, Har Bracha's or ours, is an edition of it.** Translate from the Hebrew,
  never from the English or another translation, and never treat the English edition as the base: its sections can be
  divided, ordered or worded differently from the Hebrew's (`src/editions.json` lists where).
- **A chapter gets our AI translation in a language when Har Bracha has no complete translation of it in that language**,
  whatever it has in others. A chapter with an official English still needs an AI Portuguese.
- **Whole chapters only.** Where Har Bracha has some of a chapter's sections, translate all of it from the Hebrew; official and AI
  text are never mixed inside one chapter. Har Bracha's version replaces ours when it is complete.
- **Keep the Hebrew's own sections**, one for one, in its order and numbers.

## Input
`work/he/BB-CC.json` for the books Har Bracha has only in Hebrew, `work/he-en/BB-CC.json` for the chapters that also have an
official English; same shape (BB = book, CC = chapter). Fields: `chapter_he` (chapter title), `sections[]` with
`slug`, `title_he`, `body_he` (HTML: `<p>`, `<strong>`, `<br>`, footnote markers as `<sup>n</sup>`), `notes_he[]` (`{n, he}`).

## Output
Write `work/en/BB-CC.json` (UTF-8, valid JSON) — exactly this shape:
```json
{"book":"10","chapter":"04","chapter_en":"Birkat Ha-mazon","sections":[
  {"slug":"10-04-01","title_en":"The Mitzva of Birkat Ha-mazon","body_en":"<p>…</p>","notes_en":[{"n":1,"en":"…"}]}
]}
```
- One entry per input section, same order, same `slug`. Never skip a section, a paragraph, a sentence or a note.
- `body_en`: one `<p>` per Hebrew `<p>`; keep every `<sup>n</sup>` at the corresponding place; `<strong>` → `<b>`. Allowed tags only: p, sup, b, i, br, blockquote.
- `notes_en`: one item per Hebrew note, same `n`, translated in full (notes are often long — translate all of them).
- Chapter title: Hebrew titles look like "ד - ברכת המזון"; drop the Hebrew numeral, translate the rest. Section titles look like "ב – הטעם הרוחני למצווה": same.
- Write the JSON with a script (python json.dump, ensure_ascii=False) or the Write tool; validate it parses.

## How to translate
- **Faithful and complete.** Translate every sentence. Do not summarise, merge, soften, modernise or add content. Do not add rulings, opinions, caveats or explanations of your own. If a sentence is long, keep it one sentence or split minimally.
- **Register:** clear, natural English prose, as the official Har Bracha English translations read. Second person and "one" as the Hebrew uses them.
  Measured against the official volumes (29 Nov 2026, `docs/translation-rules-audit.md`):
  - **American spelling**, as every official volume: honor, fulfill, fulfillment, neighbor, color, judgment, practice (verb
    and noun), center, favor, labor, recognize, realize, emphasize. The official volumes have none of honour, fulfil, practise.
  - **Curly quotation marks and apostrophes** “ ” ’ (official: 11,758 ’ and 5,025 “, no straight ' or "), so be-di’avad, revi’it.
  - Begin a sentence as English does, not with the Hebrew ו: the official volumes open 26 sentences with "And" per million
    characters, our AI text 1,125. Join it to the previous sentence, or use Moreover, Furthermore, Thus, Therefore; keep "And"
    where a quoted verse begins with it.
- **Hebrew terms** — keep in transliteration where the official English Peninei Halakha does, following its conventions:
  ḥ for ח (Ḥazal, ḥametz, Shulḥan Arukh), kh for כ without dagesh (berakha, melakha, Birkat Ha-mazon), k for ק, v for ב without dagesh, tz for צ, no final -h on feminine -a (berakha, mitzva, Mishna, halakha, se'uda), Ha- prefix with hyphen (Birkat Ha-mazon, Ha-motzi). Capitalise names of blessings and prayers (Ha-motzi, Ha-gafen, Birkat Ha-mazon, Al Ha-miḥya, Borei Nefashot, Shehakol, Ha-tov Ve-hametiv, Ha-gomel, Amida). The prayer is **Amida** (official 1,059 against Shemoneh Esrei 98).
  Translate ordinary words (bread, wine, fruit). Gloss a rare term once in parentheses at first use in the chapter.
  - **ḥ, not ĥ, in an AI chapter.** Har Bracha's own English is split by book (measured 11 Dec 2026 on the site,
    docs/har-bracha-het-spelling.md): ĥ in Shabbat, Women's Prayer and Zemanim 8 and 11–17; ch in Prayer and Zemanim
    1–7, 9 and 10; ḥ in Pesach, Festivals, Sukkot, Simḥat Ha-bayit, Days of Awe and Kashrut I, their newer English.
    Every chapter with an AI English is one they have not translated into English, so it takes that newer form, ḥ. Never ĥ, ch or a bare h for ח
    in an AI chapter. Pearls' own labels beside an official chapter follow that book's spelling (`hetOf()` in
    www/app.js; Curió, 11 Dec 2026), and their text and titles are never respelled.
  - Festivals and prayers, as Har Bracha writes them (official counts): **Ḥanuka** (one k; 239, never Ḥanukka),
    **Rosh Ha-shana** (362, against Rosh Ha-Shana 3), **Shavu’ot** (198, against Shavuot 8), **Ma’ariv** (375; never
    Arvit), **Minḥa**, **Ḥol Ha-mo’ed**, **Erev Shabbat**, **Erev Pesaḥ**. The verb is **kasher** (kashered 134,
    kashering 33; koshering 0). A tractate or a work's title inside a citation keeps its catalogue form
    (Rosh Hashana 16b, Hilkhot Ḥanukka 3:1, Masekhet Shavuot).
  - Also unified (6 Dec 2026): **Ge’onim** (official 56, against Geonim 20), **Tefilat** (Tefilat Ha-derekh, Tefilat
    Nashim), **am ha-aretz** and every ha-aretz with a hyphen, **Ha-Levi** in names (Shevet Ha-Levi, R. Yehuda Ha-Levi),
    **lo teḥonem**, and **Amida**, never Shemoneh Esreh. A citation of the tractate is **Rosh Hashana 16b**.
  - Names and terms as Har Bracha writes them (unified in every AI chapter, 1 Dec 2026): **She-heḥeyanu** (hyphenated),
    **ru’aḥ** (ru’aḥ ha-kodesh), the **Me’iri**, **Yaakov** (no apostrophe), **Mordechai** (the Rishon, Ma’amar
    Mordechai and people alike; the citation links read Ma’amar Mordechai), **ḥazan** (one z), **Bacharach** (a surname
    with a set spelling). A berakha quoted in the text is "Barukh ata Hashem Elokeinu", as Har Bracha writes it.
  - ברכה, the blessing one recites, is **berakha** (pl. **berakhot**), the official volumes' usual word (1,793 berakha against
    560 blessing in the eight volumes that spell kh). Write "blessing" for blessing in the general sense (God's blessing, a
    blessing of wealth), inside translated verses and in a translated blessing formula.
  - לכתחילה → **le-khatḥila**, בדיעבד → **be-di’avad** (official 353 and 174), never "ab initio", "ideally" or "after the fact"
    for these words.
- **Sources and citations** in parentheses: keep every one, expanded to standard English forms:
  שו"ע או"ח קסג, ב → (SA OḤ 163:2); מ"ב → MB; רמ"א → Rema; ברכות מט, א → (Berakhot 49a); רמב"ם ברכות ג, ב → (Rambam, Hilkhot Berakhot 3:2); בה"ל → BHL; שו"ת → Responsa; כה"ח → Kaf Ha-ḥayim; פנה"ל → Peninei Halakha; ירושלמי → Yerushalmi. Hebrew numerals → Arabic. Keep the author's cross-references ("as explained above, 3:4") as references.
  - In a Peninei Halakha cross-reference, an Arabic numeral after the Hebrew chapter (and section) is a **footnote**:
    פנה"ל כשרות ז, ו, 5 → (Peninei Halakha: Kashrut 7:6, note 5); פנה"ל ימים נוראים ט, 4 → (Days of Awe 9, note 4). Never
    write it as one more section number ("7:6:5", "9:4"), which points somewhere else. Spanish and Portuguese write "nota",
    French "note".
  - **Cite exactly what the Hebrew says** (Curió, 8 Dec 2026, after Har Bracha asked for faithful translation). When the
    Hebrew cites a place that plainly does not hold the words it quotes (a verse number off by one, a daf or siman that is
    about something else), keep the Hebrew's numbers, add nothing, and put the slip on `work/corrections/for-har-bracha.md`
    so it can be sent to them. Only a slip of ours (we copied the Hebrew's number wrong) is ours to fix.
- **Quotations** of Bible, Talmud or liturgy: translate them; put the quoted words in double quotes; keep the source in parentheses. For blessing formulas, give the familiar English sense (e.g. "Blessed are You, Lord our God, King of the universe …").
- **Ambiguity:** translate the most likely reading and add [?] directly after the uncertain words. Never guess silently.
  A [?] is for the draft only: before a chapter ships, settle each one against the Hebrew, Sefaria and the other languages, and
  remove the mark. Where the Hebrew itself breaks off, write "[…]". A slip in the Hebrew goes on `work/corrections/for-har-bracha.md`.
- Numbers, measures (kezayit, revi'it, kebeitza) — keep the Hebrew term, with the author's own conversions as given.
- Do not reproduce Hebrew script in the English except where the author is discussing the Hebrew wording itself (then give the Hebrew word, then its transliteration and meaning).

## When Har Bracha revises the Hebrew
The daily refresh compares the words of a revised Hebrew chapter with the Hebrew we translated (`work/he`, or `work/he-en` for chapters with an official English) and opens the issue "Weekly refresh:
something to look at" only when the wording changed (a change of layout or footnote formatting is not listed). Then:
- **Only our AI translations change** (Curió, 20 Dec 2026). A translation that is Har Bracha's own (official English,
  Spanish or French) stays exactly as they published it until Har Bracha revises it themselves; never retranslate it,
  even where their Hebrew now says something new. The issue lists, per chapter, which languages are AI and which are theirs.
- Put the new Hebrew of the listed sections into that same file (as the site sends it), then bring each AI
  translation of those sections in line with it: translate what was added or changed, remove what was taken out, and
  leave the rest as it is. Every rule in this brief and in the language's own brief applies to the new words.
- Run `python3 -I work/check.py --lang <lang> BB-CC` for each language you touched.
- If the new Hebrew has other sections than before, the official translations no longer match it one for one: say in
  `src/editions.json` which Hebrew sections stand behind each of theirs (0 when they can't be matched), then run `make_xl_books.py`.
- Prayer 22 (02-22) is such a chapter: Har Bracha rewrote its Hebrew (3 sections instead of 9) after every translation of it,
  ours included, was made. `work/he-en/02-22.json` is the earlier Hebrew that our Portuguese translates.

## Before you finish each chapter
Run `python3 -I work/check.py BB-CC` and fix anything it reports (missing sections, missing notes, missing footnote markers, Hebrew left in the English, length outliers). A chapter is done only when it passes.

## Common abbreviations (resolve these; don't mark them [?])
ריש"א = Rav Yosef Shalom Elyashiv · רשז"א / הגרשז"א = Rav Shlomo Zalman Auerbach · הגר"א = the Vilna Gaon (Gra) · אג"מ = Igrot Moshe ·
יבי"א / יביע אומר = Yabi'a Omer · יחו"ד = Yeḥaveh Da'at · שו"ע הרב = Shulḥan Arukh Ha-Rav · ט"ז = Taz · ש"ך = Shakh · מג"א = Magen Avraham ·
פמ"ג = Pri Megadim · א"ר = Eliyahu Rabba · ב"ח = Baḥ · ב"י = Beit Yosef · חזו"א = Ḥazon Ish · כה"ח = Kaf Ha-ḥayim · בא"ח = Ben Ish Ḥai ·
ערוה"ש = Arukh Ha-shulḥan · שעה"צ = Sha'ar Ha-tziyun · רמב"ן = Ramban · רשב"א = Rashba · ריטב"א = Ritva · רא"ש = Rosh · תוס' = Tosafot ·
רי"ף = Rif · מהר"ל = Maharal · ראי"ה / הרב קוק = Rav Kook · הרצי"ה = Rav Tzvi Yehuda Kook · פנה"ל = Peninei Halakha (give volume and chapter:section).

**Follow Har Bracha's own published form** (Curió, 8 Dec 2026: "always follow their form"). Wherever Har Bracha has published a translation in the language you are writing, write names, titles, the Divine Name and terms the way it does, even where that is less literal than the Hebrew; measure their text before choosing. Add nothing they don't write.
מרן הרב קוק / מרן הראי"ה / a bare מרן הרב is **Rav Kook**, as Har Bracha's English writes it (not "Maran Rav Kook", not "our master Rav Kook"). מורנו ורבנו stays **our master and teacher**. A bare מרן with no name stays **Maran**. No name in brackets (not "[Rabbi Ovadia Yosef]"). מר"ן can be מ + ר"ן, "from the Ran": "וכן עולה מר"ן" beside the Rema 282:1 (21-15, note 3) is **and so it emerges from the Ran**. Read the context before writing Maran.
ברכ"ה = Birkat Hashem (Rav Moshe Halevi, on the laws of blessings) — not Peninei Halakha Harḥavot.

## Lessons from readers

Approved reader reports that apply beyond one place (work/corrections/README.md). Follow them like the rules above.
