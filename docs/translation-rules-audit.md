# Translation rules audit: our briefs against Har Bracha's own text (29 Nov 2026)

The briefs (`work/TRANSLATE*.md`) are meant to follow Har Bracha's spelling, words, expressions and transliteration. This
audit measured that, rule by rule, against what Har Bracha actually published, and corrected the briefs where they
disagreed. **No translation was changed.** The list at the end says what the corrected rules would change, for Curió's OK
before anything is applied. Official chapters are never edited.

## What was compared

| Language | Har Bracha's own text | Our AI text |
|---|---|---|
| Spanish | 67 official chapters (Berakhot, Kashrut I and II, Taharat HaMishpajá), body text; they have no footnotes | the same 67 chapters section by section, and the 113 other chapters that ship |
| French | 18 official chapters (Berakhot), with notes | the same 18, and the 162 that ship |
| Portuguese | none (Har Bracha has no Portuguese), so it follows their Spanish | all 180 |
| English | the 153 official chapters (nine volumes) | the 180 AI chapters (other volumes, so compared by rate, not section by section) |

Counts are of the text as it stands on PR #52 (the spelling-cleanup revert), which is the text a fix would start from.
"Per million characters" is used where the two texts differ in size. The scripts are throw-away measurement, not part of
the build.

## What was wrong in the briefs

**Rules that contradicted Har Bracha** (now corrected to their form):

| Brief | Said | Har Bracha writes |
|---|---|---|
| fr | Guemara | **Guémara** (19, never Guemara) |
| fr | ק → k | **ק → q**: Yits‘haq, Aqiba, Ya‘aqov, miqvé, Qidouch, ‘iqar, Pisqé, Yalqout (no k for ק anywhere) |
| fr | 'h with a straight apostrophe | **‘h** with ‘ (3,204), and ’ for elisions (14,028); no straight ' at all |
| fr | Kiddouch (forms list) and Qidouch (terms list) | **Qidouch** (31) |
| fr | Souccot | **Soukot**, Souka |
| fr | kebeitsa | **kabeitsa** (57) |
| fr | Al Ha-miḥya, Méein Chaloch, Ha'adama, Hatov Vehamétiv, Birkat Hamazon | **Al hami‘hia**, **Mé‘ein chaloch**, **Ha-adama**, **Hatov vé-hamétiv**, **Birkat hamazon** (353 against 4) |
| es | « » not required, use "…" | **« »** (2,696; “ 572 for quotes within quotes) |
| es | accents "by Spanish rules" (Séfer, Zóhar, pikúaj néfesh) | accents only on a stressed final syllable: **Sefer**, **Zohar**, **nefesh**, jesed, Kneset, Kodesh (never accented) |
| es | Pésaj (one line) and Pesaj (another) | **Pesaj** |
| es | kezait, reviit, kebeitzá | **kazait** (99), **reviít** (38), **kabeitzá** |
| es | Ha capitalised: HaMazón, HaMotzí, HaGafen | **Hamazón** (190 against 31), **Hamotzí**, **Haadamá**, **Haetz**, **Hagafen**; HaTov VeHameitiv and HaGomel keep the capital |
| es | Iom Kipur | **Yom**, **Ya’akov**, **Itzjak** (corrected 22 Dec 2026: Har Bracha writes Itzjak, see docs/glossary.md), **Yehudá**, **Yovel** (initial Y throughout) |
| es | Rambam in prose | **Rambám** (231), Rambán, Rashbá, Ramá for the Rema (152) |
| es, pt | a verse says "el Eterno" / "o Eterno" | **HaShem** in translated verses («alabad a HaShem desde los cielos»); "el Eterno" once inside a quotation. Curió chose HaShem (30 Nov) |
| en | Shemoneh Esrei | **Amida** (1,059 against 98) |
| en | "blessing when generic" | **berakha** is the official volumes' usual word (1,793 against 560, in the eight volumes that spell kh) |

**Rules that were missing** (now added, with their counts in the briefs): a priori / a posteriori in Spanish (123 and 54;
our Spanish had lejatjilá, bediavad, en principio, de antemano), le-khatḥila / be-di’avad in English (our English also had
"ab initio"), tierra de Israel and terre d’Israël in lower case, rishonim in lower case or sabios medievales, revisar for
בדיקה, ingerir / ingesta, ablución de las manos, Zimún and Zimoun with a capital, cohen (corrected 22 Dec 2026), trefá and taref, matarife, Yossef for
people in French, Séfer in French prose, American spelling and curly quotes in English (every official volume, no exceptions).

**Expression and context rules** (Curió asked for "uses of expressions" and "context"). The strongest finding of the audit:
our translations begin sentences with "and" far more than Har Bracha does, because they carry over the Hebrew ו.

| Opening word | Har Bracha | Our AI text |
|---|---:|---:|
| English "And" | 26 per million characters | 1,125 (43×) |
| Spanish "Y" | 185 | 1,485 (8×) |
| Portuguese "E" (against their Spanish) | 185 | 1,428 |
| French "Et" | 89 | 1,117 (13×) |

In French, "c’est pourquoi" is 19 per million in Har Bracha and 289 in ours, where they mostly write par conséquent, aussi,
ainsi. These are now rules; fixing them means re-reading the sentences, not replacing words.

**Approved exceptions kept as they were**: the Divine Name rules (Dieu, not Hachem; D’s; hyphenated Ad-onai, Elokim, Ado-naï,
Elo-hénou), French 'h/kh, house forms for works, Rishonim and Tanakh books in references and short-form citations (so the
links keep working), téfillines, cohen/Cohanim in French, Ḥullin, Mélech in Portuguese, Peninei Halakha as the series name.

**Limits.** Har Bracha's French is one volume (Berakhot), so a form they never had occasion to write is not a rule. The
English official volumes are not the same chapters as ours, so the English figures are rates. The citation linker already
reads Har Bracha's own forms (Rambám Hiljot, Shulján Aruj, Choul‘han ‘Aroukh, ‘Houlin 106a), so the prose rules above do not
break links; the citation rules were left alone anyway.

## Decided by Curió (30 Nov 2026)

In Spanish and Portuguese the Name inside a translated verse is **HaShem**, as Har Bracha's Spanish writes it. The brief said
"el Eterno" / "o Eterno" until this audit; the 4 Nov rule "any verse = Adonai" stays for transliterated Hebrew.

## What the corrected rules would change

Nothing below has been applied. "Find and replace" items are mechanical and can be done by a script, chapter by chapter,
each chapter re-checked with `work/check.py` and the citation tests. "One script" items are typography (quotes and
apostrophes) and need the citation audit (`node tools/cite_audit.js`) to show no fewer links afterwards. "Re-read each place"
items change wording and need the Hebrew beside them.

### Spanish (shipping AI chapters)

| Rule | Places | How |
|---|---:|---|
| לכתחילה → a priori | 33 | find and replace |
| … also "en principio", "de antemano" where they render לכתחילה | 127 | re-read each place |
| בדיעבד → a posteriori | 42 | find and replace |
| ארץ ישראל → tierra de Israel (lower-case t) | 645 | find and replace |
| בדיקה → revisar / revisación, not examinar | 118 | re-read each place |
| ראשונים → los rishonim (lower case) or sabios medievales | 291 | find and replace |
| זימון → Zimún (capital) | 29 | find and replace |
| blessing names Ha+lower case: Hamazón, Hamotzí, Haadamá, Haetz, Hamijiá, Hagafen | 22 | find and replace |
| Hebrew-initial י → Y: Yom, Ya’akov, Yehudá, Yovel | 536 | find and replace |
| no accent where Har Bracha writes none: Sefer, Zohar, jesed, nefesh, Kneset, Kodesh | 991 | find and replace |
| Rishonim in prose as Har Bracha: Rambám, Rambán, Rashbá, Ramá (outside parentheses; citations keep Rambam, Rema) | 1,256 | find and replace, outside citations |
| כהן → cohanim, not kohen (the singular is cohen: corrected 22 Dec 2026) | 149 | find and replace |
| quotation marks « » (Har Bracha), not " " | 12,477 | one script |
| apostrophe ’ (D’s, Ya’akov), not straight ' | 5,297 | one script |
| sentence opening "Y …" (a calque of the Hebrew ו) | 9,418 | re-read each place |
| ה' inside a translated verse → HaShem (decided 30 Nov; the count is every "el/o Eterno", in verses or not) | up to 610 | re-read each place |
| Melej Haolám (accent) in a quoted blessing | 27 | find and replace |

### Portuguese (all 180)

| Rule | Places | How |
|---|---:|---|
| בדיעבד → a posteriori | 136 | find and replace |
| לכתחילה → a priori | 116 | find and replace |
| ארץ ישראל → terra de Israel (lower-case t, as the Spanish) | 829 | find and replace |
| ראשונים → os rishonim (lower case) or sábios medievais | 186 | find and replace |
| זימון → Zimun (capital) | 366 | find and replace |
| blessing names Ha+lower case: Hamazon, Hamotsí, Haadamá, Haets, Hagafen | 567 | find and replace |
| sentence opening "E …" (a calque of the Hebrew ו) | 13,729 | re-read each place |
| ה' inside a translated verse → HaShem (decided 30 Nov; the count is every "el/o Eterno", in verses or not) | up to 748 | re-read each place |

### French (shipping AI chapters)

| Rule | Places | How |
|---|---:|---|
| Guémara (Har Bracha), not Guemara | 54 | find and replace |
| ק → q in Hebrew words and names in prose: Yits‘haq, Aqiba, miqvé, Ya‘aqov, Qidouch, ‘iqar, Pisqé, Liqoutim, Yalqout | 706 | find and replace |
| זימון → Zimoun (capital) | 30 | find and replace |
| Birkat hamazon (lower case h) | 13 | find and replace |
| blessing names as Har Bracha: Ha-adama, Ha‘ets | 4 | find and replace |
| Soukot / Souka (Har Bracha), not Souccot | 34 | find and replace |
| a person named יוסף → Yossef (works keep Yosef: Beit Yosef, Yalkut Yosef) | 275 | re-read each place |
| ארץ ישראל → terre d’Israël (lower case) | 123 | find and replace |
| חז"ל → nos sages (lower case) | 148 | find and replace |
| Séfer in prose (Har Bracha), not Sefer | 148 | re-read each place |
| apostrophes as Har Bracha: ’ for elision (l’, qu’), ‘ for ח/ע (‘Hanouka, Choul‘han) | 136,501 | one script |
| sentence opening "Et …" (a calque of the Hebrew ו) | 10,723 | re-read each place |

### English (all 180)

| Rule | Places | How |
|---|---:|---|
| American spelling (honor, fulfill, neighbor, color, judgment, practice, center, -ize, favor, labor) | 2,673 | find and replace |
| לכתחילה → le-khatḥila (not "ab initio") | 104 | find and replace |
| בדיעבד → be-di’avad where the Hebrew has it ("after the fact" to check) | 214 | re-read each place |
| ברכה → berakha (pl. berakhot) as the official volumes; blessing only generically | 4,404 | re-read each place |
| sentence opening "And …" (a calque of the Hebrew ו) | 11,248 | re-read each place |
| curly quotes and apostrophes “ ” ’ (every official volume), not " ' | 35,626 | one script |

## What was applied (30 Nov 2026)

Curió approved the whole list. Only our AI translations changed: Har Bracha's official chapters (64 Spanish, 18 French)
and the official English were not touched. A name or title that a citation link reads keeps its house form, so every
link still resolves: after each step the citation audit links as many refs as before in French, Portuguese and English,
and in Spanish 8 refs moved, each now read correctly (Rashi on Deuteronomy, Zohar, Yerushalmi). `check.py` passes in
every language.

| Step | Changed |
|---|---|
| Mechanical spellings and terms (the "find and replace" rows above) | es 4,150 · pt 2,538 · fr 1,119 · en 2,880 |
| Quotes and apostrophes as Har Bracha prints them (one script per language) | every straight quote and apostrophe outside citations |
| Spanish a priori where the Hebrew has לכתחילה / revisar where it has בדיקה | 67 / 37 |
| HaShem for the Name in translated verses | es 949 · pt 1,151 |
| French Yossef for a person (works keep Yosef) / Séfer in prose | 236 / 106 |
| English be-di’avad / le-khatḥila where the Hebrew has them, extra glosses removed | 241 / 213 |
| English berakha for the blessing one recites; "blessing" kept where it is generic (God's blessing, a blessing on the land, "is a blessing"), in quotations, and in after-blessing, cup of blessing, Priestly Blessing | 3,768 changed, 788 kept |
| Sentence-opening "And" re-read: dropped, or given its connective (So, Thus, Likewise, Also…) | about 10,100 (578 kept inside quotations) |
| Sentence-opening Y / E / Et dropped (Portuguese keeps E before a clitic: "E lhe disse") | es 9,142 · pt 13,156 · fr 10,073 |
| French “C’est pourquoi” → Par conséquent / Aussi with inversion (Aussi faut-il) / Dès lors after a Par conséquent | 1,122 / 221 / 1 (84 kept in quotations) |
| French Soukot in prose (Soucca / Souccot stay in citations and titles) | 3 left over, fixed by hand |

Not changed on purpose: quoted verses, Talmud and prayers keep their own "and"; citations keep the catalogue form.

## Russian (30 Nov 2026)

`work/TRANSLATE-ru.md` was written from Har Bracha's own Russian before any AI Russian exists, so there is nothing to
correct yet: the counts are the evidence for each rule. Their Russian of our Hebrew-only chapters was fetched on Curió's
Mac with `fetch_xl_official.py ru`: **73 complete chapters and 2 partial** (06: 9, 10 Berakhot: 18, 11 Family: 10,
17 Kashrut: 38), 4.45 million characters of body and notes. Not on their Russian site: 07, 08, 16, 18, 19, 20, 21 and
06-11. Their Russian of the nine official-English books was not fetched.

Counted in that text (forms per 4.45 million characters):

| Hebrew | Har Bracha's Russian | Other forms |
|---|---|---|
| ה' (prose) | Всевышний 527 | Б-г 5 and Г-сподь 5, all inside verses; Ѓа-Шем/Ѓашем 3 |
| the Name in a verse | Господь 574 | |
| blessing formula | «Благословен Ты, Господь, Бог наш, Царь мира, …» (*Барух Ата А-донай Элоѓейну Мелех ѓа-олам …*) | Барух 103, А-донай 58, Элоѓейну 39, Э-лоѓейну 15, Царь мира 73, Властитель мира 33 |
| הלכה | Ѓалаха 721 (capital) | ѓалаха 4 (in Hebrew phrases), ѓалахический 243 |
| שבת | суббота 409 | Шабат 127, the tractate and the volume only |
| ברכה | благословение 3,374 | браха 27, in phrases |
| מצוה | заповедь 3,026 | мицва/мицвот 131, in fixed phrases |
| פוסקים | законоучители 984 | поским 2 |
| ראשונים / אחרונים | ранние законоучители 116 / поздние законоучители 136 | |
| לכתחילה / בדיעבד | изначально (*лехатхила*) 220 + *лехатхила* 100 / постфактум (*бедиавад*) 81 + *бедиавад* 108 | |
| ארץ ישראל | Земля Израиля 1,315 | Эрец-Исраэль 17 |
| כהן | коѓен 770 | |
| מרן הרב קוק | наш великий наставник рав Кук 11 | наш великий учитель 2; Маран 0 |
| quotation marks | « » 4,172 | „ “ 0, " 0 |
| dash | – 4,385 | — 2 |
| ё | 8 | |

Sentences opening with «И»: 487 per million characters. Words per Hebrew word, section by section where their sections
match ours (911 sections): median 1.52, 5th percentile 1.18, 95th 1.90; `check.py` uses 1.1 to 2.6 for Russian.

Three chapters do not line up with our Hebrew and need a look before any official Russian ships: **06-09** has 14
sections where our Hebrew has 12 (they added «Благословен восстанавливающий предел вдовы» and another), and **17-04**
(3 of 8) and **17-05** (5 of 11) are partial.
