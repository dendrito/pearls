# The study site's design (13 Dec 2026)

The second site (Cloudflare Pages project **pearls-study**, `PEARLS_EDITION=study`) has its own look, made to be
read for a long time and to make the word-by-word layer easy to find. The main site does not change: every rule is
scoped to `html[data-edition="study"]` or to the Study skin, and both exist only when `www/edition.js` says `study`.

## What changed

| Where | Before | After | Why |
|---|---|---|---|
| Default look | Night & Pearl (dark) | **Study**, built on Curió's favourite mockup ("direction G"): midnight chrome (#0B1018), one tekhelet accent (#58A8E6), Newsreader 700 for titles, Inter for the interface. Each book's own colour carries the season's poster and the chapter head, which is one block with the book's art. The text itself sits on a **paper sheet** (#F6F1E7, dark ink). A light counterpart is in Appearance → Light; every other skin is still there. | The first, all-paper version (13 Dec) was "neither slick nor exciting" (Curió). Chrome now carries the colour and the drama; the reading surface stays dark-on-light, which reads better for long stretches (positive polarity wins on acuity and proofreading, more so at small sizes). |
| Reading type | 17px, lines up to the column width | Newsreader 18.5px (19.5px on wide screens), line height 1.62, paragraphs held to 65 characters | Comprehension rises with size up to about 18pt; 50 to 75 characters a line is the comfortable measure (WCAG 1.4.8 caps it at 80). |
| Labels | Uppercase, letter-spaced | Sentence case, 13px, semibold | Uppercase runs are slower to read; one quiet label style across the app. |
| Home | About 15 cards in one long column (4,869px on a phone) | A big greeting, language, Jump back in or the season's poster, then **Read the Hebrew, word by word**: a live sample on paper (the first words of Ḥafetzei Kodesh 1:1, the reading and meaning arriving word by word, labelled AI translation) and three steps. Then Print for Shabbat, Daily Pearl, books, calendar and one **More ways to learn** fold (Pearls FM, quiz, guides, playlists, recommendations). The beta note moved to the foot. No "Hey Pearl!" saying card (Curió, 13 Dec). 3,310px. | Progressive disclosure: the main things first, the rest one tap away. The fold remembers being open. |
| Chapter | Art band, then a separate tinted title card, loud tools | One block in the book's colour: large art, the chapter number, a 46px title, bone Listen pill; then the text on its paper sheet with quieter tools | One strong moment, then nothing between you and the text. |
| Language sheet | Choices cut off ("EspañolPortuguê…") | Choices wrap onto rows; Word by word's two switches sit side by side under their label | Nothing hidden or clipped. |
| Word by word | Gloss 0.62em, long note | Transliteration in italic serif, meaning in sans, both at least 12.5 to 13px; hairline under the Hebrew; shorter note | The gloss has to be readable at a glance without crowding the Hebrew. |
| Hebrew | 20px | 21.5px, line height 1.85, a tekhelet start border when shown beside the English | Pointed Hebrew needs room above and below the line. |

Also fixed for both sites: the "Pearls is in beta" card printed its text in the background colour, so only "What's
new" showed. It now uses the text colour.

## Sources

- Rello, Pielot and Marcos, *Make It Big!* (CHI 2016, 104 readers, eye-tracking): comprehension and readability
  improved up to 18pt. [researchr.org/publication/RelloPM16](https://researchr.org/publication/RelloPM16)
- Nielsen Norman Group, *Dark Mode vs. Light Mode*: light mode reads better for most people, and the gap grows as
  text gets smaller. [nngroup.com/articles/dark-mode](https://www.nngroup.com/articles/dark-mode/)
- Line length review, *Visible Language*: [journals.uc.edu/index.php/vl/article/view/5765](https://journals.uc.edu/index.php/vl/article/view/5765)
- Nielsen Norman Group, progressive disclosure: [nngroup.com/videos/progressive-disclosure](https://www.nngroup.com/videos/progressive-disclosure/)
- Webby Awards 2025, Education winner *Writing Examples*: one column, large serif text, little chrome.
  [winners.webbyawards.com](https://winners.webbyawards.com/2025/websites-and-mobile-sites/general-websites-and-mobile-sites/education/333865/writing-examples)
- Khan Academy's 2025 redesign and colour system (fewer colours, one accent, more spacing):
  [blog.khanacademy.org](https://blog.khanacademy.org/how-we-rebuilt-khan-academys-color-system-from-the-ground-up/)
- Sefaria's 2025–26 split into Library and Voices (reading kept apart from everything else):
  [help.sefaria.org](https://help.sefaria.org/hc/en-us/articles/24910480307612)
- ChavrutAI (Talmud reader with interlinear and a choice of Hebrew fonts):
  [ezrabrand.com](https://www.ezrabrand.com/p/chavrutai-updates-and-talmud-manuscripts)
- Apple Design Awards 2025 (earlier audit, `pearls-audit/ui-audit-2026-11-23/AWARDS-AND-COMPARISON.md`): CapWords,
  Speechify, iA Writer.

## Files

- `www/study.css`: the Study skin, its dark counterpart and every study-only rule.
- `www/app.js`: `STUDY`, `DEF_SKIN`, the Study entry in `SKINS`, `studyHome()` and `studyHowTo()`.
- Rules kept: flat (no soft gradients or blurs), only bundled fonts (Newsreader, Inter; David Libre for Hebrew stays
  the skin's Hebrew face), Har Bracha's text untouched, credit and link back on every page that shows it.
