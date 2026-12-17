# The interface in the reading language

Pearls' buttons, menus, Settings, hints and messages follow the reading language: Español, Português, Français or
עברית (right to left). English, "Both" and "Side by side" keep the English interface (Both/Side follow the paired
language). Curió asked for no mixing of languages on any page (17 Dec 2026).

## How it works

- `app.js` writes the interface in English, as before. `www/ui-lang.js` (`PEARLS_UI`) swaps each English phrase for
  its translation as it reaches the page (a MutationObserver over `<body>`): exact phrases (`D`) and patterns with
  numbers or names in them (`P`). A phrase not listed stays English rather than becoming something wrong.
- `www/ui-words.js` holds most of the phrases (`PEARLS_UI_WORDS`, rows `[en, es, pt, fr, he]`) and more patterns
  (`PEARLS_UI_PATS`). `{this}` / `{dev}` stand for the device ("this Mac", "Mac").
- Never touched: Har Bracha's text and our AI translations (`.en-body`, `.he-body`, notes, anything in an element whose
  `lang` is not English, `data-noui`). Attributes (tooltips, labels, placeholders) are always ours, so they are
  translated everywhere, text boxes and the reading text included.
- `PEARLS_UI.en(el)` gives the English an element showed before translation; tests use it so they pass in any
  interface language.
- Titles: Hebrew from `www/titles-he.js` (Har Bracha's own, `tools/make_he_titles.py`); Spanish and French from the
  language index (`PH_XL`, Har Bracha's own titles where they publish them); Portuguese from `PH_XL`, and for the 153
  chapters Har Bracha publishes only in English from `www/titles-pt.js` (our AI translation of their Hebrew, English and
  Spanish titles, chosen by Curió 17 Dec 2026), which the chapter page marks "AI translation". `uiTitles()` in app.js.
- Dates follow `uiLoc()`. The Home saying card shows only where official short sayings exist in that language
  (English, Spanish, French); Portuguese and Hebrew get no card rather than an English one.
- Hebrew: `<html dir="rtl" class="ui-rtl">`; `fonts/web/ui-hebrew.css` gives every Latin family Hebrew glyphs; it is made by `tools/make_ui_hebrew.py`, which copies each Latin face's weight exactly (a Hebrew face with its own weight range wins the match and leaves the Latin letters to a fallback font).
- Licence texts on `#licences` stay in English (they are legal texts).

## Adding a string

Add a row to `ui-words.js` (or a pattern), in all four languages, following Har Bracha's own forms
(`work/TRANSLATE-*.md`): Rav Eliezer Melamed (fr Rav Eliézer Melamed), Peninei Halakha as the name, "AI translation" =
traducción con IA / tradução por IA / traduction par IA / תרגום AI, Hebrew "section" = מדור. Then check the page in
each language.
