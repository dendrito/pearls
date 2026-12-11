# How Har Bracha spell ח in English (measured 11 Dec 2026)

Fresh fetch of every official English chapter from ph.yhb.org.il/en (153 chapters in 9 volumes, plus Kashrut I),
the chapter names (the site's categories) and the book names on its menu. Counts are letters in the text with the
HTML removed. "ch" counts only frequent ח words written with ch (Chodesh, Chanukah, Pesach, Mincha, Shacharit…).

## By book: text, section titles, chapter titles

| Book | Body text | Section titles | Chapter titles |
|---|---|---|---|
| Shabbat | ĥ 2,149 (ḥ 3, all in citations: Ḥayim, Ḥai, OḤ) | ĥ 31 | ĥ: Moĥek, Ĥoresh, Teĥum Shabbat |
| Prayer | ch (about 885 words) | ch 21 | ch: Chazan, Nusach, Shacharit, Minchah |
| Women's Prayer | ĥ 1,255 | ĥ 27 | ĥ: Birkhot Ha-shaĥar, Shaĥarit, Minĥa, Nusaĥ |
| Pesach | ḥ 3,011 | ḥ 61 | ḥ: Ḥametz, Pesaḥ. Book name: "Pesah" / "Laws of Pesah" (plain h) |
| Zemanim | mixed by chapter: ch in 1–7, 9, 10 (433); ĥ in 8, 11–17 (998) | mixed the same way (ch 6, ĥ 15) | mixed, see below |
| Festivals | ḥ 1,248 | ḥ 16 | ḥ: Ḥol Ha-mo’ed |
| Sukkot | ḥ 630 | ḥ 4 | ḥ: Simḥat Torah |
| Simḥat Ha-bayit | ḥ 608 (one ĥ: Ĥavot, 9) | ḥ 4 | ḥ |
| Days of Awe | ḥ 768 | ḥ 11 | ḥ: Seliḥot |
| Kashrut I | ḥ 1,740 | ḥ 23 | ḥ: Ḥadash, Ḥalla, Sheḥita |

So in eight books the titles follow the text. **Zemanim is the exception**: its titles and its text disagree.

## Zemanim: titles against the text

| Chapter | Chapter title | Section titles | Body text |
|---|---|---|---|
| 1 | Rosh **Ĥ**odesh | Rosh **Ch**odesh (5 titles) | Rosh **Ch**odesh ×165, no Ĥodesh |
| 11 | **H**anuka | **Ĥ**anuka (3 titles) | **Ĥ**anuka ×81 |
| 12 | Lighting the **Ch**anukah Candles | The Mitzva to Light **Ĥ**anuka Candles | **Ĥ**anuka ×78 |
| 13 | When and Where to Light **Ĥ**anuka Candles | **Ĥ**anuka | **Ĥ**anuka ×53 |
| (group) | Laws and Customs of **Ch**anukah | | |

Three spellings of Ḥanuka in three consecutive chapter titles (Hanuka, Chanukah, Ĥanuka), over chapters whose text
writes Ĥanuka every time. Chapter 1 is the reverse: the title has Ĥodesh, the text Chodesh. Chapters 1–10 are the
2010 translation (ch) and 8, 11–17 the newer one (ĥ); the chapter names were partly renamed, partly not.

Book names on the site's menu: Shabbat · Laws Of Prayer · Laws of Women’s Prayer · Laws of Pesah · Zemanim ·
Laws of the Festivals · Simḥat Ha-bayit U-virkhato · Yamim Nora’im (Laws of the Days of Awe) · The Laws of Sukkot.

## What Pearls showed, and what changed

- **The text was never changed.** `src/en` matches the site word for word (the only differences are the site's own
  later HTML edits in Shabbat 6:1 and 24), `www/en` is built from it unchanged, and since 8 Dec nothing turns ĥ into
  ḥ on screen (`HB.asPublished`). PR #59 changed the AI translations and the app's own labels only; PR #48, #49 and
  #78 changed AI files only; #75's Sefaria Zemanim and on-screen ĥ→ḥ were undone by #83.
- **Spanish and French official chapters** (`src/es`, `src/fr`, 170 and 170 shipped) match the site exactly, titles
  included, and `www/xl` is built from them unchanged.
- **Titles were not as published, though not because of a spelling pass:**
  - Pesach's 14 chapter titles were an older edition: "Ĥametz Mixtures", "Pesaĥ Kashrut", "Koshering the Kitchen".
    The site now has "Ḥametz Mixtures", "Laws of Kashrut on Pesaḥ", "Kashering the Kitchen for Pesaḥ" (ḥ, like the
    text Pearls already shows).
  - 122 titles (21 chapter, 101 section) had straight apostrophes and quotes (Mishlo'aĥ, Ma'ariv) where the site has
    curly ones (Mishlo’aĥ, Ma’ariv); one had lost its quotes ("Wasting Seed").
  - All are now the site's own (`catalog_en.json`). Two section titles keep Pearls' clean form because the site's
    has an HTML slip: Shabbat 4:1 ("…Candles[1]") and 6:1 ("em>Zakhor and Shamor").
- The citation sheet's heading no longer turns ĥ into ḥ when it quotes a citation from Har Bracha's text.
- Left as they are (Pearls' own words, not Har Bracha's): topic chips and labels ("Ḥanuka", "Pesaḥ"), short book
  labels ("Pesach", "Simchat Ha-bayit"), and the volume names "Laws of Shabbat", "Laws of Prayer", "Laws of Sukkot",
  which come from the site's own credits line ("The Laws of Shabbat (1+2) – Yocheved Cohen").
- The weekly refresh (`tools/weekly_refresh.py`) now also sets these titles in `catalog_en.json` from the site when it
  pulls an updated English chapter (`catalog_titles()`), so they can't fall behind again the way Pesach's did.
