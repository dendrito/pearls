# Cited works with no link: sweep of 16 Dec 2026

Curió asked why "Maharal, Netiv Ha-avoda 16" was never linked though Sefaria has it. Earlier passes fixed the
missed-citation list from the top, and the Maharal was split across about eight spellings at 4-13 citations each, so it
never reached the cut-off. This sweep merged the whole tail by work (a spelling-blind key, `gfold()`), matched every
cluster against Sefaria's title list, and checked each candidate's shape before linking anything.

## How it links

- `GEN_WORKS` in `www/pearls-cite-links.js`: one row per work (its spellings in every reading language, its Hebrew
  names, the Sefaria title, or one title per part or per Shulḥan Arukh section). `GEN_EN` / `GEN_HE` link
  "name + number" and "name + part:number".
- A number links only when that chapter exists and has text on Sefaria: `WORKS_BOUNDS`, written by
  `node tools/make_cite_works.mjs` from Sefaria's `/api/shape` (refresh it after adding a row). Sparse works
  (Mahari Bruna, Rashbash, Nishmat Adam) therefore link only where Sefaria has the siman.
- `GEN_ALIAS` rewrites es/pt/fr spellings of works the grammar already knows (Moré Nevujim, Kuzarí, Biur Halajá,
  Aruj Hashulján, Baj, Shaj, Minjat Jinuj, Sefer HaJinuj…) to the house name, so the grammar links them.
- Guards: Tiferet Yisrael and Netzaḥ Yisrael link only after "Maharal" or a chapter label (the Mishna commentary
  shares the name); Kuntres Aḥaron only after Shabbat Ha-Aretz; Hilkhot Talmud Torah only after Shulḥan Arukh
  Ha-Rav; Soferim not after Kin'at / Divrei Soferim or Kisse Raḥamim.
- Official text is untouched: only link markup is added. `test_cite_links.js` has the fixtures (117/117).

## Coverage, before and after (`node tools/cite_audit.js --xl www/xl --fr work/fr`)

| Text | Linked before | Linked after | Added | Missed before | Missed after |
|---|---|---|---|---|---|
| en (Har Bracha) | 11152 | 11305 | 153 | 2395 | 2271 |
| ai-en | 11786 | 12089 | 303 | 4626 | 4455 |
| he | 12770 | 12918 | 148 | 12496 | 12429 |
| es | 14518 | 15261 | 743 | 7070 | 6398 |
| pt | 12204 | 12791 | 587 | 6648 | 6154 |
| fr | 12647 | 13153 | 506 | 6263 | 5855 |
| **All** | **75077** | **77517** | **2440** | | |

There is no Russian text in the repository yet, so Russian is not counted. "Missed" also counts Hebrew words the audit
takes for names (יו"ד, שם, וכ"כ), so it never reaches zero.

## Works added (links in all languages)

- Avkat Rokhel  (37)
- Chakham Tzvi  (55)
- Da'at Tevunot  (13)
- Derashot HaRan  (29)
- HaElef Lekha Shlomo, Even HaEzer  (2)
- HaElef Lekha Shlomo, Orach Chayim  (26)
- HaElef Lekha Shlomo, Yoreh Deah  (7)
- Halakhot Ketanot, Part I  (36)
- Halakhot Ketanot, Part II  (15)
- Hilkhot Talmud Torah  (52)
- Lishkat HaSofer  (41)
- Nefesh HaChayim, Gate I  (14)
- Nefesh HaChayim, Gate II  (14)
- Nefesh HaChayim, Gate III  (10)
- Nefesh HaChayim, Gate IV  (10)
- Netivot Olam, Netiv Ahavat Reia  (4)
- Netivot Olam, Netiv Gmilut Chasadim  (4)
- Netivot Olam, Netiv Ha'Avodah  (49)
- Netivot Olam, Netiv Hatorah  (32)
- Netzach Yisrael  (18)
- Nishmat Adam  (20)
- Orot HaTorah  (26)
- Pirkei DeRabbi Eliezer  (64)
- Resisei Layla  (14)
- Sefer Chasidim  (207)
- Sefer HaIkkarim, Maamar 1  (19)
- Sefer HaIkkarim, Maamar 2  (4)
- Sefer HaIkkarim, Maamar 3  (58)
- Sefer HaIkkarim, Maamar 4  (24)
- Shabbat HaAretz, Kuntres Acharon  (89)
- Tanna DeBei Eliyahu Rabbah  (22)
- Tashbetz Katan  (40)
- Tiferet Yisrael  (34)
- Tractate Soferim  (93)
- Tzidkat HaTzadik  (44)

## Cited, but not on Sefaria (left unlinked)

Shemirat Shabbat Ke-hilkhata (SSK), Yalkut Yosef, Yabi'a Omer, Yeḥaveh Da'at, Or Le-Tziyon, Igrot Moshe, Tzitz Eliezer,
Minḥat Yitzḥak, Piskei Teshuvot, Ma'amar Mordekhai, Mishpat Kohen, Da'at Kohen, Mishpetei Eretz, Masoret Ha-giyur,
Aseh Lekha Rav, Mabit, Shevut Yaakov, Aḥiezer, Si'aḥ Naḥum, Taharat Ha-bayit, Darkhei Teshuva, Darkhei Tahara, Sidrei
Tahara, Beit Avi, Zaken Aharon, Olat Tamid, Mikdash Me'at, Torat Ha-mo'adim, Katif Shevi'it, Shevitat Ha-sadeh, Pe'at
Ha-shulḥan, Peri To'ar, Da'at Kedoshim, Tiferet Tzvi, Alei Hadas. Maharsham has only volumes 1-3 on Sefaria (the grammar
links those); Benei Banim volume 1 only.

## On Sefaria but left for later (the section needs a reading, not a guess)

- Peri Megadim (Mishbetzot Zahav, Eshel Avraham, Siftei Da'at) and Kol Yaakov: separate titles per section.
- Shulḥan Arukh Ha-Rav with a bare siman: Oraḥ Ḥayim or Yoreh De'ah depends on the chapter.
- Eliyah Rabbah vs Tanna De-vei Eliyahu Rabba: es/pt/fr spell both "Eliyahu Rabá".
- Minḥat Ḥinukh: Sefaria numbers mitzva:passage:line, Peninei Halakha cites mitzva:ot.
- Pitḥei Teshuva in Portuguese, Rambam book names in es/pt (Tefilá, Mezuzá, Issurei Biá): need the book map extended.
- Excluded after checking: Yesodei Ha-Torah in pt (it is the Rambam), Sha'arei Tzedek (a Kabbalah book), Pardes Rimonim
  in Kashrut (another book), Binat Adam (siman numbering differs), Ner Mitzva, Mishpetei Uziel (section unclear),
  Torat Ha-bayit, Emunot Ve-de'ot, Ahavat Ḥesed, Maḥzor Vitry, Orot Ha-teshuva, Kol Ha-tor (shapes don't match the citations).
