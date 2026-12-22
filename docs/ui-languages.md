# The interface in the reading language

Pearls' buttons, menus, Settings, hints and messages follow the reading language: Español, Português, Français or
עברית (right to left). English, "Both" and "Side by side" keep the English interface (Both/Side follow the paired
language). Curió asked for no mixing of languages on any page (17 Dec 2026).

## How it works

- `app.js` writes the interface in English, as before. `www/ui-lang.js` (`PEARLS_UI`) swaps each English phrase for
  its translation as it reaches the page (a MutationObserver over `<body>`): exact phrases (`D`) and patterns with
  numbers or names in them (`P`). A phrase not listed stays English, so every new text needs a row:
  `node tools/ui_strings.mjs` fails until it has one. Lines joined with " · " and sentences in a row are looked up piece by piece.
  A function in a pattern returns null when it can't say the phrase, and the next pattern is tried.
- `www/ui-words.js` holds most of the phrases (`PEARLS_UI_WORDS`, rows `[en, es, pt, fr, he]`) and more patterns
  (`PEARLS_UI_PATS`). `{this}` / `{dev}` stand for the device ("this Mac", "Mac").
- Never touched: Har Bracha's text and our AI translations (`.en-body`, `.he-body`, notes, anything in an element whose
  `lang` is not English, `data-noui`). Attributes (tooltips, labels, placeholders) are always ours, so they are
  translated everywhere, text boxes and the reading text included.
- `PEARLS_UI.en(el)` gives the English an element showed before translation; tests use it so they pass in any
  interface language.
- Titles: Hebrew from `www/titles-he.js` (Har Bracha's own, `tools/make_he_titles.py`); Spanish and French from the
  language index (`PH_XL`, Har Bracha's own titles where they publish them); Portuguese from `PH_XL`
  (every chapter has a Portuguese translation since 21 Dec 2026); `www/titles-pt.js` (our AI translation of their Hebrew, English and
  Spanish titles, chosen by Curió 17 Dec 2026), which the chapter page marks "AI translation". `uiTitles()` in app.js.
- Dates follow `uiLoc()`. The Home saying card shows only where official short sayings exist in that language
  (English, Spanish, French); Portuguese and Hebrew get no card rather than an English one.
- Hebrew: `<html dir="rtl" class="ui-rtl">`; `fonts/web/ui-hebrew.css` gives every Latin family Hebrew glyphs; it is made by `tools/make_ui_hebrew.py`, which copies each Latin face's weight exactly (a Hebrew face with its own weight range wins the match and leaves the Latin letters to a fallback font).
- Licence texts on `#licences` stay in English (they are legal texts).

## Adding a string

Add a row to `ui-words.js` (or a pattern), in all four languages, following Har Bracha's own forms
(`work/TRANSLATE-*.md`): Rav Eliezer Melamed (fr Rav Eliézer Melamed), Peninei Halakha as the name, "AI translation" =
traducción con IA / tradução por IA / traduction par IA / תרגום AI, Hebrew "section" = מדור. Then check the page in
each language, and run `node tools/ui_strings.mjs` (must end "untranslated: none").

Text that never reaches the page (`confirm()`, a shared or copied message, a file name) isn't seen by the observer: wrap it in
`uiT("…")`. Dates and times take `uiLoc()` / `uiTime()`.

## The English-leak test

`python3 test_ui_english.py` opens every page (books, library, search, calendar, a chapter of each kind, playlists…), then
every dialog and settings tab reachable from them, with the interface in es, pt, fr and he, and fails if English shows. A
string counts as English when `PEARLS_UI` could translate it and did not, or (es, pt, fr, he) when it holds a word only
English has (`ENGLISH` in the test, minus the words that language's own table uses). Skipped: Har Bracha's text, AI
translations, footnotes, citation names, quotations of Har Bracha, an official-English chapter's own page, `data-noui`,
hidden elements, and licence legal texts. A licence entry with `legal: true` in `licences.js` is wrapped in `data-noui`
for that reason. `FULL=1` prints each leak whole. When it fails, add the row or pattern to `ui-words.js`; do not add the
word to the skip lists. Sentences naming the device go through `PEARLS_UI.dev(name, i)` ("this Mac" in language i).

It opens a new reader's app. `python3 test_language_states.py` is the used one: voices on the device, history, saved passages, no
connection, the iPad app. It presses one of each kind of button and reads every phrase the page showed (`PEARLS_UI_SEEN`, a hook only
tests set), plus what is copied, shared or asked in a system message.
