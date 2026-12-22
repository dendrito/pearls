# Open-source licence audit (15 Dec 2026)

What Pearls ships or fetches from other people, and where it is credited: `www/licences.js` (read by Credits → "Open-source licences" and `#licences`). Test: `python3 test_licences.py`.

## Things for Curió to decide (licence risks)

1. **eSpeak NG is GPL-3.0-or-later.** It reaches Pearls only as WebAssembly inside the `phonemizer` and `@diffusionstudio/piper-wasm` npm packages, loaded from jsDelivr when a reader downloads a voice (the Apple app saves `phonemizer.js` into its support folder at that moment). It is not in the repo, the APK/AAB, the Windows installer or the Apple bundle, so Pearls' own code is not combined with it at build time. Credits give its name, licence and source link. If a build ever bundles it (offline voices), GPL-3 terms apply to what is distributed, and the App Store is a known conflict. Recommend: keep it fetched, not bundled.
2. **Non-commercial voices.** Hebrew Kokoro (kokoro-hebrew-nc) and the Phonikud Piper voice (Shaul) are non-commercial only. Fine while Pearls is free and not sold; credited as such. Piper voices already on devices: Ryan and Hi-Fi (CC BY-NC-SA), Northern English Male (CC BY-SA), Lessac (research use only). They are off the list but stay usable on devices that downloaded them.
3. **Fonts were modified.** `patch_webfonts.py` adds ḥ ḳ ĥ and marks to OFL fonts, and the files are subset. The OFL allows that. None reserves the name it is shown under (David Libre reserves Hadash, Gentium and SIL; Assistant reserves Source).
4. **Shofar and Keter YG are GPL-2 with the font exception**, shipped unmodified, source linked. Fine.
5. **`tools/bundletool-all-1.17.2.jar` came from the npm package `bundletoolheavy`, which is AGPL-3.0-or-later** (an unofficial wrapper). The jar inside should be Google's Apache-2.0 bundletool, but nobody has compared it with Google's release. It is a build/validation tool and is not shipped in any app. Recommend replacing it with the jar from Google's own release when reachable.
6. **Not rechecked from the cloud** (hosts blocked): Hugging Face model cards, the Nakdimon and Phonikud repositories, the Apple onnxruntime package. Their licences in `licences.js` come from the voice engine's own notes and are marked "not rechecked" where so.

## Checked
npm licences: kokoro-js Apache-2.0, phonemizer Apache-2.0, onnxruntime-web MIT, piper-wasm MIT, piper-tts-web MIT, electron MIT, electron-builder MIT, all 26 Fontsource font packages OFL-1.1.
Android: no third-party library inside the app (system classes only).

## 16 Dec 2026: the voices offered now, rechecked against their model cards

Hugging Face model cards are now reachable; each offered Piper voice was read again:

| Voice | Recordings | Licence | Trained from |
|---|---|---|---|
| Joshua (en_US mike) | OHF voice-datasets | CC0 | rdh base (one Flemish speaker, CC0) |
| Benjamin (en_GB vctk #p243) | VCTK 0.92, CSTR Edinburgh | CC BY 4.0 | hifi_tts_92 (Cori Samuel, CC BY 4.0) |
| Leah (en_GB cori) | Hi-Fi TTS reader 92, NVIDIA (LibriVox) | CC BY 4.0 | hifi_tts_92 |
| Miguel (pt_BR faber) | OHF voice-datasets | CC0 | hifi_tts_92 |
| David José, Leo (pt_BR cadu, jeff) | OHF voice-datasets | CC0 | rdh |
| Jacó (pt_PT) | OHF voice-datasets | CC0 | hifi_tts_92 |
| Moisés (es_ES davefx) | OHF voice-datasets | CC0 | rdh |
| Gabriel (es_MX ald) | Ald Mexican Spanish dataset | Unlicense | rdh |
| Raquel (es_ES sharvard #F) | Sharvard corpus (Aubanel, García Lecumberri, Cooke) | CC BY 3.0 | hifi_tts_92 |
| Yehouda, Nathan (fr_FR mls #1590, #753) | Multilingual LibriSpeech, OpenSLR 94 | CC BY 4.0 | from scratch |
| Sarah (fr_FR siwis) | SIWIS corpus (Idiap) | CC BY 4.0 | hifi_tts_92 |

All clear for a free app with attribution. Every base model is itself clean (rdh CC0, hifi_tts_92 CC BY 4.0). The voice files repository (rhasspy/piper-voices) is MIT. Fixed in Credits: the rdh base and the MIT voice files are now named, Siwis is credited to Idiap (not Edinburgh, which only hosts it), and the Sharvard authors are named as CC BY 3.0 asks.

No new library came in with these voices: they run on the same Piper engine (Estantes, own project; Piper MIT; ONNX Runtime MIT; eSpeak NG GPL-3, fetched, not bundled). `tools/make_piper_lexicon.py` uses `wordfreq` on the build machine only; its word data (CC BY-SA 4.0) is not shipped.
