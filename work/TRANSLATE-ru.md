# Translation brief: Peninei Halakha, Hebrew → Russian (AI translation for Pearls)

Everything in `work/TRANSLATE.md` applies (fidelity, completeness, licence, structure, citations, ambiguity marking with [?],
abbreviations), with the differences below. Translate **from the Hebrew** in `work/he/BB-CC.json`. The Spanish, Portuguese
and French AI translations (`work/es`, `work/pt`, `work/fr`) are helpers: use them to check your reading of a hard sentence,
an abbreviation or a reference, but the Hebrew is the source. Never translate a helper, and where a helper and the Hebrew
differ, follow the Hebrew. Do not copy a helper's [?] marks without checking the Hebrew yourself.

**Status: provisional (30 Nov 2026).** Har Bracha publishes its own Russian (*Жемчужины Ѓалахи*, ph.yhb.org.il/ru, CC BY 4.0),
and as for Spanish and French the rule is "do it the way PH does it" (Curió, 17 Nov 2026). The forms marked **measured**
below were read off six sections of their Russian (01-01-01, 02-01-01, 02-16-01, 04-01-01, 12-01-01, 14-01-01), copied
verbatim. Everything marked **provisional** is the usual form in Russian Jewish publishing and has **not** been checked
against Har Bracha's Russian yet. Before any chapter is translated, fetch their Russian (see the end of this file), count the
forms as was done for Spanish and French (`docs/translation-rules-audit.md`), and replace each provisional line with what
they write. Six sections is a sample: a form seen once there is a lead, not yet a rule.

## Output
Write `work/ru/BB-CC.json`, same shape with Russian field names:
```json
{"book":"10","chapter":"04","chapter_ru":"Биркат ѓа-мазон","sections":[
  {"slug":"10-04-01","title_ru":"Заповедь Биркат ѓа-мазон","body_ru":"<p>…</p>","notes_ru":[{"n":1,"ru":"…"}]}
]}
```
Done only when `python3 -I work/check.py --lang ru BB-CC` prints OK. Its length-ratio bounds for Russian are a first guess;
set them from Har Bracha's official Russian chapters before the first batch.

## Register
Clear, literary Russian, as Har Bracha's Russian edition reads. Impersonal where the Hebrew is impersonal («следует», «нужно»,
«человек должен»); «вы» only where the Hebrew addresses the reader directly. Russian typography:
- Quotations in **« »** (measured: their quotations and titles all use guillemets); a quotation inside a quotation in „ “ (provisional).
- A spaced en dash **–** between clauses, as theirs («Первое благословение – «Создающий свет»…») (measured).
- **е, not ё** (measured: no ё anywhere in the sample).
- Hebrew terms kept in transliteration and the names of books are in *italics* (`<i>`), as theirs (*мелаха*, *йом тов*,
  *Шхина*, *Берешит раба*) (measured). A translated word is never italicised.

## Hebrew terms (Har Bracha's Russian transliteration)
Measured from words in the sample:
- ה → **ѓ** (Ѓ at the start of a word): ѓалаха, Ѓар-Браха, Рош ѓа-Шана, Зоѓар, Йешаяѓу, Биур Ѓалаха, Маѓараль. Never г or х
  for ה. The article ה is **ѓа-** with a hyphen and lower case: ѓа-Шана, ѓа-Леви, Хаг ѓа-мацот, йецер ѓа-ра.
- ח → **х** (хамец, Шульхан, Хаг); כ without dagesh → **х** (Шхина); כ with dagesh and ק → **к** (Кипур, Ваикра, Акива).
- צ → **ц** (мацот, Ацерет, Йоцер ор); י → **й** (Йом, Йешаяѓу); ע at the start of a word is not written (Акива, Ацерет).
- Established forms seen: **Тора**, **Мишна**, **Песах**, **Суккот** (first day of Суккота), **Рош ѓа-Шана**, **Йом Кипур**,
  **Шавуот**, **Шмини Ацерет**, **Шульхан арух** (lower-case арух), **Мишна брура**, **Биур Ѓалаха**, **Бейт Йосеф**,
  **Рашба**, **Рама** (the Rema), **Аризаль**, **рабби Акива**, **амида** (lower case).
- Provisional (not seen yet): **Гмара**, **Раши**, **Рамбам**, **тфилин**, **цицит**, **кидуш**, **ѓавдала**, **миньян**,
  **коѓен / коѓены**, **казаит**, **ревиит**, **кабейца**, **мезуза**, **Ханука**, **Пурим**, **кашрут**, **кошерный**.
- Translate ordinary words (хлеб, вино, плод). Gloss a rare term once in parentheses.

## Words Har Bracha translates (measured)
Their Russian translates far more than their Spanish or French does:
- שבת → **суббота** in prose (субботний, в субботу). «Шабат» only as the tractate.
- ברכה → **благословение** (браха only as a part of a proper name: Ѓар-Браха). The Hebrew word may follow in brackets where
  the Hebrew itself is the subject: «Благословен» (Барух).
- מצוה → **заповедь**; мицва only inside a fixed Hebrew phrase, as theirs (*мицват она́*).
- הלכה → **ѓалаха** (adjective ѓалахический).
- חז"ל → **наши мудрецы** (lower case mid-sentence); «наши мудрецы, благословенна их память» where the Hebrew has ז"ל.
- תלמוד בבלי → **Вавилонский Талмуд**; ירושלמי → **Иерусалимский Талмуд** (provisional).
- Begin a sentence as Russian does, not with the Hebrew ו: every AI language so far opened sentences with And / Y / E / Et
  8 to 43 times as often as Har Bracha. Join it to the previous sentence or use кроме того, также, поэтому, таким образом.

Provisional, to measure before the first chapter:
- פוסקים → **законоучители** (поским is the other common form).
- לכתחילה / בדיעבד → **изначально** / **постфактум**, or the transliterations *лехатхила* / *бедиэвед*; whichever theirs uses.
- ארץ ישראל → **Страна Израиля** or **Земля Израиля**.
- ראשונים / אחרונים → **ришоним** / **ахароним**, lower case.
- כהן → **коѓен**; נטילת ידיים → **омовение рук**; זימון → **зимун**.

## The Divine Name (measured, except where marked)
- Hebrew prose ה' → **Всевышний** (by far their commonest form; also Творец, Создатель where the Hebrew has those words).
  **Not** Б-г, not ѓа-Шем: neither occurs in their Russian.
- אלוקים → **Бог** (Богу нашему for אלוקינו).
- הקב"ה → **Святой, благословен Он**.
- In a verse (whole or partial) the Name → **Господь**: «Господь один», «Бог вечный Господь…».
- A blessing formula is translated, as theirs: «Благословен Ты, Господь, спасший Израиль!». Whether they also give the formula
  in transliteration (as their Spanish and French do, «Барух Ата А-до-най…») is **not yet seen**; until it is, translate it
  and add nothing.
- Where the Names themselves are the subject, the Hebrew letters stay and are named as theirs: «Четырехбуквенное Божественное
  Имя Ѓавайе (יהוה)».

## Citations
Keep the English house forms of `TRANSLATE.md` (SA OḤ 163:2, MB, Rema, Berakhot 49a, Rambam, Hilkhot Berakhot 3:2,
Yabi'a Omer, Peninei Halakha 3:4), **in Latin letters**, inside the Russian sentence: (SA OḤ 163:2), (Bereshit 2:1),
(Shabbat 88a). They are references, not prose, and the app's citation links only recognise those forms.
- This is the one place the AI Russian differs from Har Bracha's: their Russian cites in Cyrillic («Вавилонский Талмуд,
  трактат *Шабат*, 88а», «Мишна брура, 106, 6», «*Берешит*, 2:1-3»). Spanish and French made the same choice (they keep
  Rambam and Tosafot in house form where Har Bracha writes Rambám or Maïmonide), so the links work in every language.
  If the citation links later learn Cyrillic forms, this rule can follow theirs.
- The series name is always **Peninei Halakha** (their brand is *Пниней Алаха* / *Жемчужины Ѓалахи*; ours stays the same
  in every language, as Spanish and French). A number after a Peninei Halakha chapter (and section) is a footnote:
  "Kashrut 7:6, прим. 5", never "7:6:5". Cross-references in prose: «выше, 3:6», «ниже, 10, прим. 11» (provisional).
- When the Hebrew cites a place that plainly does not hold what it quotes, follow `TRANSLATE.md` (Sources and citations):
  the verified place, the same in every language, listed in `work/corrections/for-har-bracha.md`; otherwise the Hebrew's
  numbers with [?].
- Names of works and Tanakh books keep the house form in a reference (Bereshit, Shemot, Tehilim, Mishlei 3:6; never Genesis
  or Бытие). In running prose a person or a work is named in Russian as above (Шульхан арух, Мишна брура, Рамбам).
- Their footnotes add «(прим. пер.)», translator's notes. Ours add nothing: no translator's notes.

## Har Bracha's own conventions (Curió, 17 Nov 2026: "do it the way PH does it")
- "Maran" (מרן) is always followed by whom it means: in Peninei Halakha it is Rav Kook (**Маран ѓа-рав Кук**, provisional);
  in Rav Ovadia's school a bare "Maran" means the Shulḥan Arukh.
- A person named יוסף is **Йосеф** (Бейт Йосеф, measured); Rav Ovadia Yosef is **рав Овадья Йосеф** (provisional).
- **рав** lower case before a name, **рабби** for a Tanna (рабби Акива, measured).
- A transliterated Name, if their Russian ever writes one, is hyphenated as their other languages do (А-до-най,
  Эло-ѓейну, provisional).

## Fonts
The app shows Russian text through `--f-cyr` (`:lang(ru)` in app.css), so every letter here must be one that face draws:
ѓ Ѓ (U+0453, U+0403) and the stress mark on она́ (U+0301) included. Use the plain hyphen, not U+2011. `test_fonts.py` checks it.

## Before translating: measure their Russian
On Curió's Mac, from the repository folder:
```
python3 fetch_xl_official.py ru
```
This saves Har Bracha's Russian of every chapter we have only in Hebrew into `src/ru/` (their Russian site lists 06 The
Nation and the Land and 11 Family among its books). Their Russian of the official-English books (Shabbat, Tefila, Pesaḥ …)
would be a larger sample; the script fetches only the Hebrew-only chapters, so that needs a small change first. Then replace every provisional line above with a measured one, and record the counts
in `docs/translation-rules-audit.md` as for Spanish and French.

## Lessons from readers

Approved reader reports that apply beyond one place (work/corrections/README.md). Follow them like the rules above.
