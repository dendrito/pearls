#!/usr/bin/env python3
"""Har Bracha's Hebrew quiz questions, one slow request at a time, so they can be translated.

    python3 tools/quiz_collect.py --minutes 120          # carry on where the last run stopped
    python3 tools/quiz_collect.py --status               # how far it is, and the estimated total

Their server limits requests. This asks once every PAUSE seconds (their own page lets a reader load about five sections,
then asks for 30 seconds), waits as long as it is told to, and stops when it is refused. A section is never asked about
twice: questions go to src/quiz/he/BB-CC.json, sections without one to src/quiz/state.json. It only reads; it never
sends an answer. One visitor number, kept in state.json, for every run."""
import argparse, glob, json, os, sys, time, uuid, urllib.request, urllib.error

HERE = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(HERE, "src", "quiz")
BASE = "https://ph.yhb.org.il/wp-json/ph-quiz/v1/questions/he/"
UA = "Pearls (web; https://pearlsph.com)"
PAUSE, LONGEST_WAIT = 45, 900
FIRST = ["01", "02", "10", "03", "05"]   # the books read most come first

def load(path, default):
    try:
        with open(path, encoding="utf-8") as f: return json.load(f)
    except FileNotFoundError: return default

def save(path, data):
    os.makedirs(os.path.dirname(path), exist_ok=True)
    with open(path + ".part", "w", encoding="utf-8") as f: json.dump(data, f, ensure_ascii=False, indent=1, sort_keys=True); f.write("\n")
    os.replace(path + ".part", path)

def sections():
    out = []
    for f in glob.glob(os.path.join(HERE, "work", "he", "*.json")) + glob.glob(os.path.join(HERE, "work", "he-en", "*.json")):
        out += [s["slug"] for s in load(f, {}).get("sections", []) if s.get("slug")]
    out = sorted({s for s in out if not s.startswith("06-")})   # book 06 was taken off their site
    return sorted(out, key=lambda s: (FIRST.index(s[:2]) if s[:2] in FIRST else len(FIRST), s))

def qfile(slug): return os.path.join(OUT, "he", slug[:5] + ".json")

def good(q):
    return (isinstance(q, dict) and isinstance(q.get("version"), str) and isinstance(q.get("question"), str)
            and isinstance(q.get("answers"), list) and len(q["answers"]) > 1
            and all(isinstance(a, dict) and isinstance(a.get("id"), str) and isinstance(a.get("text"), str) for a in q["answers"]))

def ask(slug, actor):
    """(status, body, seconds the server asked us to wait)"""
    req = urllib.request.Request(BASE + slug, headers={"User-Agent": UA, "Accept": "application/json", "X-PH-Quiz-Mode": "live", "X-PH-Actor": actor})
    try:
        with urllib.request.urlopen(req, timeout=30) as r: status, raw, head = r.status, r.read(), r.headers
    except urllib.error.HTTPError as e: status, raw, head = e.code, e.read(), e.headers
    except Exception: return 0, None, 0
    try: body = json.loads(raw)
    except ValueError: body = None
    wait = head.get("Retry-After") or ((body or {}).get("data") or {}).get("retry_after") if isinstance(body, dict) or body is None else 0
    try: wait = int(wait or 0)
    except ValueError: wait = LONGEST_WAIT + 1   # a date: longer than we know how to read, so stop
    return status, body, wait

def totals(all_, state):
    got = sum(len(load(f, {})) for f in glob.glob(os.path.join(OUT, "he", "*.json")))
    seen = got + len(state.get("none", []))
    print(f"sections: {len(all_)}, asked: {seen}, with a question: {got}, without: {len(state.get('none', []))}"
          + (f", estimated total: about {round(got / seen * len(all_))}" if seen else ""))

def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--minutes", type=float, default=60); ap.add_argument("--pause", type=float, default=PAUSE)
    ap.add_argument("--status", action="store_true")
    a = ap.parse_args()
    sp = os.path.join(OUT, "state.json")
    state = load(sp, {})
    state.setdefault("actor", str(uuid.uuid4())); state.setdefault("none", [])
    all_ = sections()
    if a.status: return totals(all_, state)
    if time.time() < state.get("wait_until", 0): print("Their server asked us to wait; not asking yet."); return
    none = set(state["none"])
    todo = [s for s in all_ if s not in none and s not in load(qfile(s), {})]
    end, bad, i = time.time() + a.minutes * 60, 0, 0
    print(f"{len(todo)} sections left to ask about", flush=True)
    while i < len(todo) and time.time() < end:
        slug = todo[i]
        status, body, wait = ask(slug, state["actor"])
        if status == 200 and good(body):
            f = qfile(slug); d = load(f, {})
            d[slug] = {"version": body["version"], "question": body["question"], "answers": [{"id": x["id"], "text": x["text"]} for x in body["answers"]]}
            save(f, d); bad = 0; i += 1
        elif status == 404 and isinstance(body, dict) and body.get("code") == "ph_quiz_unavailable":
            none.add(slug); state["none"] = sorted(none); save(sp, state); bad = 0; i += 1
        else:
            bad += 1
            print(f"{slug}: refused or failed (status {status}, wait {wait} s)", flush=True)
            if wait > LONGEST_WAIT or bad >= 3:
                state["wait_until"] = int(time.time() + max(wait, 3600)); save(sp, state)
                print("Stopping."); totals(all_, state); sys.exit(2)
            time.sleep(max(wait + 5, 120))
            continue
        time.sleep(a.pause)
    save(sp, state); totals(all_, state)

if __name__ == "__main__":
    main()
