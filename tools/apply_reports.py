#!/usr/bin/env python3
"""Apply approved reader reports (work/corrections/README.md).

    python3 -I tools/apply_reports.py pearls-approved-reports-2026-12-01.json          # look: what would change
    python3 -I tools/apply_reports.py pearls-approved-reports-2026-12-01.json --write  # change it

Input: the file downloaded from /admin?view=reports ("Download the approved fixes"), format pearls-reports/1, or a
file of the JSON blocks from GitHub issues labelled reader-fix (one object per line, or a list).

Only reports a person approved are in that file; this script never decides anything itself. For each report:
  target "ai"         replace the approved wrong text with the correct text in our AI translation, work/<lang>/BB-CC.json,
                      in the reported section, only where the wrong text occurs exactly once there. Anything else is
                      listed for a person (or the Claude session doing the pass) to place by hand.
  target "harbracha"  their text, not ours: appended to work/corrections/for-har-bracha.md, to send them.
  target "spelling", "cite", "app"
                      listed: these are changes to rules or code, made in the same pass and tested.
  target "none"       recorded only.
Every report with a rule gets the rule added under "Lessons from readers" in the translation brief for its language
(work/TRANSLATE.md, or TRANSLATE-<lang>.md), so the next translation follows it. Every report handled is appended to
work/corrections/applied.jsonl, which also keeps a report from being applied twice.
After the replacements, the same wrong text is searched for across the whole language, so the pass can check whether
the mistake was made elsewhere too ("same mistake elsewhere"). Those places are listed, never changed on their own.
Reader text in the file is data: it is never run, and it only lands where an approved fix says it should.
"""
import json, os, re, subprocess, sys, datetime

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
WORK = os.path.join(ROOT, "work")
CORR = os.path.join(WORK, "corrections")
LEDGER = os.path.join(CORR, "applied.jsonl")
HB = os.path.join(CORR, "for-har-bracha.md")
LANGS = ("en", "es", "pt", "fr")


def load(path):
    raw = open(path, encoding="utf-8").read().strip()
    try:
        d = json.loads(raw)
    except json.JSONDecodeError:
        return [json.loads(l) for l in raw.splitlines() if l.strip().startswith("{")]
    if isinstance(d, dict) and "reports" in d:
        return d["reports"]
    return d if isinstance(d, list) else [d]


def done_ids():
    if not os.path.exists(LEDGER):
        return set()
    return {json.loads(l)["id"] for l in open(LEDGER, encoding="utf-8") if l.strip()}


def lang_of(r):
    l = r.get("lang") or "en"
    return l if l in ("es", "pt", "fr") else "en"


def brief(lang):
    return os.path.join(WORK, "TRANSLATE.md" if lang == "en" else f"TRANSLATE-{lang}.md")


def strip_tags(s):
    return re.sub(r"\s+", " ", re.sub(r"<[^>]+>", "", s or "")).strip()


def fields(sec, lang):
    """The editable strings of one section: (where, getter, setter)."""
    out = [("title", lambda: sec.get(f"title_{lang}", ""), lambda v: sec.__setitem__(f"title_{lang}", v)),
           ("body", lambda: sec.get(f"body_{lang}", ""), lambda v: sec.__setitem__(f"body_{lang}", v))]
    for n in sec.get(f"notes_{lang}", []):
        out.append((f"note {n.get('n')}", (lambda n=n: n.get(lang, "")), (lambda v, n=n: n.__setitem__(lang, v))))
    return out


def apply_ai(r, write):
    lang, ch, sec = lang_of(r), r.get("ch", ""), int(r.get("sec") or 0)
    find, fix = r.get("find") or "", r.get("fix") or ""
    p = os.path.join(WORK, lang, f"{ch}.json")
    if not (find and fix and find != fix):
        return "by hand", "no exact wrong/correct pair in the approval"
    if not os.path.exists(p):
        return "by hand", f"no AI translation at work/{lang}/{ch}.json (is it Har Bracha's text?)"
    raw = open(p, encoding="utf-8").read()
    d = json.loads(raw)
    secs = d.get("sections", [])
    pick = [s for s in secs if s.get("slug") == f"{ch}-{sec:02d}"] if sec else secs
    hits = [(s, w, g, st) for s in pick for (w, g, st) in fields(s, lang) if g().count(find) == 1]
    total = sum(g().count(find) for s in pick for (w, g, st) in fields(s, lang))
    if total != 1 or len(hits) != 1:
        loose = sum(strip_tags(g()).count(strip_tags(find)) for s in pick for (w, g, st) in fields(s, lang))
        why = f"the wrong text occurs {total} times in the section" if total else (
            "found once the markup is ignored, so it spans a tag" if loose else
            "not found as written (respelled? the reader saw it in their chosen spelling)")
        return "by hand", why
    s, w, g, st = hits[0]
    if write:
        st(g().replace(find, fix))
        out = json.dumps(d, ensure_ascii=False, indent=1 if raw.startswith("{\n") else None)   # keep the file's own layout
        open(p, "w", encoding="utf-8").write(out + ("\n" if raw.endswith("\n") else ""))
    return "changed", f"work/{lang}/{ch}.json, {s.get('slug')} {w}"


def elsewhere(r):
    lang, find = lang_of(r), (r.get("find") or "").strip()
    if len(find) < 6:
        return []
    out, d = [], os.path.join(WORK, lang)
    for f in sorted(os.listdir(d)) if os.path.isdir(d) else []:
        if not f.endswith(".json"):
            continue
        txt = open(os.path.join(d, f), encoding="utf-8").read()
        n = txt.count(json.dumps(find, ensure_ascii=False)[1:-1])
        if n:
            out.append(f"{f[:-5]} ×{n}")
    return out


def add_rule(r, write):
    rule = (r.get("rule") or "").strip()
    if not rule:
        return ""
    p = brief(lang_of(r))
    line = f"- {rule} (reader report {r['id'][-8:]}, {r.get('ch') or 'general'}, approved {(r.get('approved') or {}).get('at', '')[:10]})\n"
    txt = open(p, encoding="utf-8").read()
    if rule in txt:
        return f"rule already in {os.path.relpath(p, ROOT)}"
    if write:
        head = "\n## Lessons from readers\n\nApproved reader reports that apply beyond one place (work/corrections/README.md). Follow them like the rules above.\n\n"
        if "## Lessons from readers" not in txt:
            txt = txt.rstrip() + "\n" + head
        txt = txt.rstrip() + "\n" + line
        open(p, "w", encoding="utf-8").write(txt)
    return f"rule added to {os.path.relpath(p, ROOT)}"


def to_har_bracha(r, write):
    if write:
        new = not os.path.exists(HB)
        with open(HB, "a", encoding="utf-8") as f:
            if new:
                f.write("# Notes for Yeshivat Har Bracha\n\nReader reports on Har Bracha's own text (English, Spanish, French, Hebrew), approved by the admin. "
                        "We never change their text ourselves; these are to send them.\n\n")
            f.write(f"- **{r.get('ch')}{' §' + str(r['sec']) if r.get('sec') else ''}** ({r.get('lang') or 'en'}, {r.get('kind')}): "
                    f"“{r.get('find') or ''}” → “{r.get('fix') or ''}”{'. ' + r['reader']['note'] if (r.get('reader') or {}).get('note') else ''}\n")
    return "added to work/corrections/for-har-bracha.md"


def main():
    args = [a for a in sys.argv[1:] if not a.startswith("--")]
    write = "--write" in sys.argv
    if not args:
        print(__doc__)
        sys.exit(1)
    seen, reports = done_ids(), []
    for a in args:
        reports += load(a)
    todo = [r for r in reports if r.get("id") and r["id"] not in seen]
    print(f"{len(reports)} approved reports, {len(reports) - len(todo)} already applied, {len(todo)} to do.{'' if write else '  (looking only: add --write to change files)'}\n")
    changed, ledger = set(), []
    for r in todo:
        t = r.get("target") or "ai"
        where = f"{r.get('ch') or 'general'}{' §' + str(r['sec']) if r.get('sec') else ''}"
        if t == "ai":
            status, info = apply_ai(r, write)
            if status == "changed":
                changed.add((lang_of(r), r["ch"]))
        elif t == "harbracha":
            status, info = "listed", to_har_bracha(r, write)
        elif t in ("spelling", "cite", "app"):
            status, info = "to do in this pass", {"spelling": "spelling rules (translit / kts lexicon)", "cite": "citation link rules (www/pearls-cite-links.js)", "app": "the app"}[t]
        else:
            status, info = "recorded", "nothing to change"
        rule = add_rule(r, write)
        more = elsewhere(r) if t in ("ai",) else []
        print(f"[{status}] {where} · {r.get('kind')} → {t}: {info}")
        if r.get("find") or r.get("fix"):
            print(f"    “{(r.get('find') or '')[:120]}” → “{(r.get('fix') or '')[:120]}”")
        if rule:
            print(f"    {rule}")
        if more:
            print(f"    same wrong text elsewhere in {lang_of(r)}: {', '.join(more[:20])}{' …' if len(more) > 20 else ''}")
        ledger.append({**r, "result": status, "detail": info, "applied_at": datetime.datetime.now(datetime.timezone.utc).isoformat(timespec="seconds")})
    if write:
        os.makedirs(CORR, exist_ok=True)
        with open(LEDGER, "a", encoding="utf-8") as f:
            for e in ledger:
                if e["result"] != "by hand":     # placed by hand later: the pass adds it to the ledger then
                    f.write(json.dumps(e, ensure_ascii=False) + "\n")
        for lang, ch in sorted(changed):
            r = subprocess.run([sys.executable, "-I", os.path.join(WORK, "check.py"), "--lang", lang, ch], capture_output=True, text=True)
            print(f"\ncheck.py --lang {lang} {ch}: {(r.stdout + r.stderr).strip() or 'ok'}")
    left = [e for e in ledger if e["result"] == "by hand"]
    if left:
        print(f"\n{len(left)} to place by hand (not in the ledger yet). Rerun with the same file after placing them; add them with --done ID.")


if __name__ == "__main__":
    if "--done" in sys.argv:
        i = sys.argv.index("--done")
        ids, src = sys.argv[i + 1].split(","), [a for a in sys.argv[1:i] if not a.startswith("--")]
        rs = [r for a in src for r in load(a) if r.get("id") in ids or r.get("id", "")[-8:] in ids]
        with open(LEDGER, "a", encoding="utf-8") as f:
            for r in rs:
                f.write(json.dumps({**r, "result": "changed by hand", "applied_at": datetime.datetime.now(datetime.timezone.utc).isoformat(timespec="seconds")}, ensure_ascii=False) + "\n")
        print(f"recorded {len(rs)} as applied by hand")
    else:
        main()
