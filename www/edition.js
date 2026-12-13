/* Which edition of Pearls this is. The apps and the main site are "main". The second site (Cloudflare Pages project
   "pearls-study") sets the plain variable PEARLS_EDITION=study, and functions/_middleware.js answers this file with it,
   which turns on the word-by-word glosses and transliteration (interlinear.js). Nothing else differs. */
window.PEARLS_EDITION = window.PEARLS_EDITION || "main";
