# Translation brief: Peninei Halakha, Hebrew → Russian (AI translation for Pearls)

Everything in `work/TRANSLATE.md` applies (fidelity, completeness, licence, structure, citations, ambiguity marking with [?],
abbreviations), with the differences below. Translate **from the Hebrew** in `work/he/BB-CC.json`
(`work/he-en/BB-CC.json` for a chapter that has an official English). The Spanish, Portuguese
and French AI translations (`work/es`, `work/pt`, `work/fr`) are helpers: use them to check your reading of a hard sentence,
an abbreviation or a reference, but the Hebrew is the source. Never translate a helper, and where a helper and the Hebrew
differ, follow the Hebrew. Do not copy a helper's [?] marks without checking the Hebrew yourself.

Har Bracha publishes its own Russian (*Жемчужины Ѓалахи*, ph.yhb.org.il/ru, CC BY 4.0), and as for Spanish and French
the rule is "do it the way PH does it" (Curió, 17 Nov 2026). **Where Har Bracha has a chapter in Russian, ship theirs and
do not translate it.** The numbers below were counted on 30 Nov 2026 in their Russian of 75 of our 180 Hebrew-only
chapters (books 06, 10, 11 and 17; 4.45 million characters, `src/ru/`, fetched with `fetch_xl_official.py ru`). Evidence:
`docs/translation-rules-audit.md`, "Russian". A line marked **provisional** is a form their Russian never had occasion to
write in those books; check it against their Russian of other books before relying on it.

## Output
Write `work/ru/BB-CC.json`, same shape with Russian field names:
```json
{"book":"10","chapter":"04","chapter_ru":"Биркат ѓа-мазон","sections":[
  {"slug":"10-04-01","title_ru":"Заповедь Биркат ѓа-мазон","body_ru":"<p>…</p>","notes_ru":[{"n":1,"ru":"…"}]}
]}
```
Done only when `python3 -I work/check.py --lang ru BB-CC` prints OK.

## Register and typography
Clear, literary Russian, as Har Bracha's Russian reads. Impersonal where the Hebrew is impersonal («следует», «нужно»,
«человек должен»); «вы» only where the Hebrew addresses the reader directly.
- Quotations in **« »** (4,172 pairs; no „ “ and no straight " anywhere). A quotation inside a quotation: „ “ (provisional).
- A spaced en dash **–** (4,385; the em dash twice).
- **е, never ё** (ё 8 times in 4.45 million characters).
- *Italics* (`<i>`) for every transliterated Hebrew term and for the names of works: *лехатхила*, *ке-зайт*, *трефа*,
  *зимун*, *микве*, *Шульхан арух*, *Мишна брура*, *Йоре деа* (19,752 italic runs). A Russian word is never italicised.
- Begin a sentence as Russian does, not with the Hebrew ו: Har Bracha opens 487 sentences with «И» per million characters
  (Spanish and French AI ran several times their rate). Join it to the previous sentence or use однако, но, а, кроме того,
  поэтому, таким образом.
- Their footnotes sometimes add «(прим. пер.)», a translator's note. Ours add nothing.

## Transliteration of Hebrew words
- ה → **ѓ** (Ѓ at the start of a word): *Ѓалаха*, *коѓен*, *Маген Авраѓам*, *Сифтей коѓен*. Never г or х for ה.
  The article ה is **ѓа-** with a hyphen, lower case: *Биркат ѓа-мазон*, *Арух ѓа-шульхан*, *Каф ѓа-хаим*, *ше-ѓа-коль*.
- ח and כ without dagesh → **х** (*хаим*, *Хулин*, *лехатхила*); כ with dagesh and ק → **к**; צ → **ц**; י → **й**;
  ע at the start of a word is not written; ב without dagesh → **в** (*Дварим*, *Авода зара*).
- Prefixes join with a hyphen: *ке-зайт*, *ле-меѓадрин*, *бе-мицвотав*.
- Translate ordinary words. Gloss a rare term once in parentheses, as theirs: «десятина (*маасер*)».

## Words, as Har Bracha's Russian writes them (counts in 4.45 million characters)
- הלכה → **Ѓалаха**, with a capital (721 against 4, the 4 inside Hebrew phrases); adjective **ѓалахический** (243).
- שבת → **суббота**, lower case (409); *Шабат* only as the tractate or the volume.
- ברכה → **благословение** (3,374); *браха* only inside a Hebrew phrase (*браха ле-ватала*).
- מצוה → **заповедь** (3,026); *мицва* only in a fixed phrase (*Нер мицва*, *мильхемет мицва*, *бар-мицва*, *мицвот асэ*).
- פוסקים → **законоучители** (984; поским 2); also **авторитеты**, **ѓалахические авторитеты** (71).
- ראשונים → **ранние законоучители** (116); אחרונים → **поздние законоучители** (136), lower case.
- חז"ל → **мудрецы** / **наши мудрецы** (331), and «мудрецы, благословенна их память» where the Hebrew has ז"ל.
- לכתחילה → **изначально (*лехатхила*)** (220), or *лехатхила* alone once established (100); בדיעבד → **постфактум
  (*бедиавад*)** (81), or *бедиавад* alone (108).
- ארץ ישראל → **Земля Израиля**, capital З (1,315; lower case once; Эрец-Исраэль 17, in names).
- בית המקדש → **Храм**, capital (423).
- כהן → **коѓен** (770; священник only for a priest who is not a cohen); זימון → *зимун*.
- נטילת ידיים → **омовение рук** (259); טבילת כלים → **окунание посуды в микве**.
- תלמוד בבלי → **Вавилонский Талмуд**; ירושלמי → **Иерусалимский Талмуд**; גמרא → **Гемара** (62, never Гмара).
- מעשר → **десятина** (672; *маасер* in parentheses or in a fixed name); תרומה → *трума*, plural *трумот*; *трумот и маасрот*.
- שחיטה → *шхита*; שוחט → **резник**; טרפה → *трефа* (indeclinable: «превращает животное в *трефа*»); כשר → **кошерный**;
  להכשיר → **кошеровать / откошеровать**, кошерование.
- Measures: **ке-зайт** (about 230), **ревиит** (57); כביצה → *ке-бейца* (provisional).
- Tefillin and the rest: **тфилин**, **цицит**, **кидуш**, **миньян**, **микве**, **Тора**, **Мишна**, **Песах**, **Суккот**,
  **Рош ѓа-Шана**, **Йом Кипур**, **Шавуот**, **Шхина**.

## Names
- **Рамбам** (865), **Раши**, **Тосафот** (plural verb: «Тосафот придерживаются»), **Рош**, **Рамбан**, **Рашба**,
  **Рама** for the Rema (387), **рабейну Там**, **рабби** for a Tanna or a medieval sage (рабби Акива, рабби Овадья из
  Бертиноро), **рав** lower case for a modern rabbi.
- מרן הרב קוק → **наш великий наставник рав Кук** (11; наш великий учитель 2), with «благословенна память праведника» where the Hebrew has זצ"ל.
  **Follow Har Bracha's own published form** (Curió, 8 Dec 2026: "always follow their form"). Wherever Har Bracha has published a translation in the language you are writing, write names, titles, the Divine Name and terms the way it does, even where that is less literal than the Hebrew; measure their text before choosing. Add nothing they don't write. A bare מרן הרב is written the same way, **наш великий наставник рав Кук**, as their English also names him ("Rav Kook").
  A bare מרן stays "Маран", and no name in brackets. מר"ן can be מ + ר"ן, "from the Ran": read the context.
- **рав Овадья Йосеф** (9). A person named יוסף is **Йосеф** (253).
- Works in prose, italic: *Шульхан арух* (lower-case арух, 1,261), *Мишна брура*, *Биур Ѓалаха*, *Арух ѓа-шульхан*,
  *Каф ѓа-хаим*, *Маген Авраѓам*, *Турей заѓав*, *Сифтей коѓен*, *Бейт Йосеф*, *Игрот Моше*, *Ябиа омер*, *Бен Иш Хай*;
  sections *Орах хаим*, *Йоре деа*, *Эвен ѓа-эзер*, *Хошен мишпат*.
- Tanakh books by their Hebrew names: *Берешит*, *Шмот*, *Ваикра*, *Бемидбар*, *Дварим*, *Теѓилим*, *Мишлей*, *Йешаяѓу*
  (never Бытие, Второзаконие, Псалмы).

## The Divine Name
- Hebrew prose ה' → **Всевышний** (527; also Творец, Создатель where the Hebrew has those words). Not Б-г and not ѓа-Шем (3 in all).
- אלוקים → **Бог** («по образу и подобию Бога»); הקב"ה → **Святой, благословен Он** (57).
- In a verse (whole or partial) the Name → **Господь**, and אלוקיך → **Бог твой**: «Господь, Бог твой». (Their Russian has
  Г-сподь, Б-г five times, all in verses; Господь 574. Write Господь.)
- A blessing formula is given in Russian, in « », with the transliteration after it in parentheses, in italics:
  «Благословен Ты, Господь, Бог наш, Царь мира, сотворивший разнообразие продуктов для насыщения» (*Барух Ата А-донай
  Элоѓейну Мелех ѓа-олам борэ миней мезонот*). The Name in transliteration is **А-донай** (58), **Элоѓейну** (39;
  Э-лоѓейну 15). **Царь мира** (73; Властитель мира 33).
- Names of blessings, lower case and italic, as theirs: *ѓа-моци*, *борэ миней мезонот*, *борэ при ѓа-гафен*,
  *борэ при ѓа-эц*, *борэ при ѓа-адама*, *ше-ѓа-коль*, *борэ нефашот*, *аль ѓа-михья*, *Ше-ѓехеяну*,
  *Ѓа-тов ве-ѓа-мейтив*; with a capital: *Биркат ѓа-мазон* (412), *Биркат ѓа-гомель*.
- Where the Names themselves are the subject, keep the Hebrew letters as theirs do («Имени А-донай»; the Tetragrammaton
  as יהוה).

## Citations
Keep the English house forms of `TRANSLATE.md` (SA OḤ 163:2, MB, Rema, Berakhot 49a, Rambam, Hilkhot Berakhot 3:2,
Bereshit 2:1, Yabi'a Omer, Peninei Halakha: Shabbat 21:8), **in Latin letters**, inside the Russian sentence: (SA OḤ
163:2), (Shabbat 88a). They are references, not prose, and the app's citation links only recognise those forms.
- This is the one place the AI Russian differs from Har Bracha's. Their Russian cites in Cyrillic («Вавилонский Талмуд,
  трактат *Шабат*, 62б», «*Шульхан арух*, *Йоре деа*, 120, 16», «*Дварим*, 20:20»), as their Spanish and French write
  Rambám and Maïmonide where ours keep house forms so the links work. If the links later learn Cyrillic forms, this rule
  can follow theirs.
- The series name is always **Peninei Halakha** in a reference. A number after a Peninei Halakha chapter (and section) is
  a footnote: "Peninei Halakha: Kashrut 7:6, прим. 5", never "7:6:5".
- Cross-references inside the book follow their Russian: «см. выше, гл. 3, п. 1», «см. ниже, гл. 12, прим. 2», «в прим. 6»
  (гл. chapter, п. section, прим. note).
- When the Hebrew cites a place that plainly does not hold what it quotes, follow `TRANSLATE.md` (Sources and citations):
  keep the Hebrew's numbers and list the slip in `work/corrections/for-har-bracha.md`.

## Fonts
The app shows Russian text through `--f-cyr` (`:lang(ru)` in app.css), so every letter must be one that face draws:
ѓ Ѓ (U+0453, U+0403) included. Use the plain hyphen, not U+2011. `test_fonts.py` checks it.

## Lessons from readers

Approved reader reports that apply beyond one place (work/corrections/README.md). Follow them like the rules above.
