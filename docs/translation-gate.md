# The translation gate

Nobody's word is enough for a translation to pass, the AI's included. Four parts, each with a job the others can't do.

| Part | Who decides | What it stops |
|---|---|---|
| **Glossary** (`tools/glossary.py measure`) | A script that counts | Claims about usage that nobody measured |
| **Gate** (`check` and `rules`, on every pull request) | The copy of the script already on main | New mistakes, and quiet changes to the rules |
| **Reviewer** (`tools/review_xl.py`) | A separate AI that sees only the Hebrew and the translation, checked by a script | Wrong meaning, missing or added sentences |
| **Curió** | Curió | Everything the scripts can't judge |

## Glossary

`work/glossary/forms.json` lists the forms seen for each word. The script counts them in Har Bracha's chapters and in ours, and picks:

1. the form Curió decided;
2. else Har Bracha's form, when it has at least 5 uses and 60% of them;
3. else the form we use most, with the same bar;
4. else the word stays **open**, for Curió.

A second *word* that Har Bracha also uses (3% or more) is allowed. A second *spelling* of the same word never is.
Notes, brackets, citations and rabbis' names are left out: they keep their own forms. The result is `docs/glossary.md`.

## Gate

The "Translation gate" workflow shows three checks on a pull request. Each writes its findings on the run's summary page.

- **Translations:** every chapter is complete in structure; no wrong form is more frequent than on main; no word is newly written
  a second way, listed or not; a listed form really stands for its Hebrew word; `docs/glossary.md` matches the texts.
- **Rules:** red when a form is no longer checked, a decision is recorded in Curió's name, a word is excused, or the checking itself
  changes. It can't turn green by itself. Curió reads the list and merges if it is right.
- **Gate test:** plants mistakes and fails unless each is caught (`python3 test_glossary.py`).

A word that is truly different from the one the gate names goes in `different` in `forms.json`, with the reason. That turns Rules red.

Names of people, places, works and festivals go in `work/glossary/names.json` (`lang`, `name`, `kind`, `source`), written as Har
Bracha writes them where they do. The gate then reads them as names: their words are not counted (Har Bracha is not a spelling of
berakha, Menuḥat Ahava is not Aḥav), and each name may be written one way only, so another spelling of a listed name fails
("Yonadav Zer" for Yonadav Zar: the same consonants, close in letters). A name inside a longer listed name is that name. Adding or
removing a name turns Rules red, like `different`. The translator's prompt lists the names with their spellings.

## Reviewer

It runs on GitHub through "Translate chapters", with a command in `work/xl-batch/run.txt`:

    review plan --lang es --sample 24      # what it would cost; sends nothing
    review submit --lang es --sample 24    # costs API credit: Curió's OK first
    review fetch

- It must quote the Hebrew and the translation for each finding. A script looks both quotes up; a finding with a false quote is thrown out.
- It must copy the last words of every paragraph and note, so a skipped part shows.
- At least 6 sections, and 1 in 10 of a larger run, carry a mistake planted by the script. If the reviewer finds under 80% of them, the whole run is void.

Its findings are proposals. Each fix still goes through the gate.

## Language check

The gate reads the translations; `test_language.py` and `tools/creep.py` look for the wrong language in the app itself and in the
text. They run on every pull request and after each daily refresh (`.github/workflows/language-check.yml`; CLAUDE.md, "One language on a page").

## What it can't do

- It catches mistakes; it can't promise there are none. A finding with true quotes can still be a wrong judgement.
- The glossary knows only the words in `forms.json`. The search for words written two ways covers the rest, but only by their consonants.
- Main isn't protected on GitHub, so a red check warns but doesn't block the merge button.
