# Sections whose word timings may not match the recording

The forced aligner scores every word. A section whose mean score is under 0.2 is listed in `www/align/index.js` as
`window.PEARLS_ALIGN_DOUBT`. The timings stay in `www/align/BB-CC.js` (nothing was deleted), but the app does not use them
for those sections: Follow along uses the even estimate there (the same as a chapter with no timings) and tapping a sentence
uses the estimate too. `tools/align/align_ph.py` rewrites the list every time it runs.

To listen: open the chapter, play the section's English recording, and see whether the text matches what is said (a different
edition, or a long spoken introduction, would explain a low score). If it matches, remove the section from the list (lower
`DOUBT_BELOW` in `align_ph.py` or delete the entry) and the timings are used again.

| Chapter | Sections | Mean score |
|---|---|---|
| 02-08 (Morning washing) | 1 to 8 | 0.12 to 0.16 |
| 05-03 | 1, 10 | 0.056, 0.017 |
| 05-08 | 4, 14 | 0.189, 0.106 |
