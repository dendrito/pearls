// Every sentence the daily refresh can put on What's new has Spanish, Portuguese, French and Hebrew, for every book.
// The sentences are read from tools/weekly_refresh.py and the book lists made by its own readable(), so a new
// sentence or a new book fails here, before a reader sees it in English.
import { readFileSync } from "node:fs";
import { execFileSync } from "node:child_process";

globalThis.window = globalThis;
for (const f of ["data.js", "titles-he.js", "ui-words.js"]) (0, eval)(readFileSync(new URL("www/" + f, import.meta.url), "utf8"));

const src = readFileSync(new URL("tools/weekly_refresh.py", import.meta.url), "utf8");
const templates = [...src.matchAll(/items\.append\(f"(.*?)"\)/g)].map(m => m[1]);

// each book alone (chapters, chapters and preface, preface only), then several books in one list
const lists = JSON.parse(execFileSync("python3", ["-c", `
import json, sys
sys.path.insert(0, "tools"); sys.path.insert(0, ".")
import weekly_refresh as w
out = []
for b in w.names():
    out += [w.readable([b+"-01", b+"-02", b+"-04", b+"-06"]), w.readable([b+"-00", b+"-01"]), w.readable([b+"-00"])]
out.append(w.readable(["01-21", "17-00", "17-01", "17-02"]))
print(json.dumps(out))
`], { cwd: new URL(".", import.meta.url), encoding: "utf8" }));

let ok = 0, total = 0;
const bad = [];
for (const t of templates) {
  const langs = t.includes("{lang_names") ? (t.includes("corrections") ? ["Spanish", "French"] : ["Spanish", "French"]) : [""];
  for (const lang of langs) for (const l of lists) {
    const en = t.replace(/\{lang_names[^}]*\}/, lang).replace(/\{readable\([^}]*\}/, l);
    total++;
    const row = window.PEARLS_UI_PATS.find(p => p[0].test(en));
    const out = row ? [1, 2, 3, 4].map(i => row[i](en.match(row[0]))) : [];
    const english = /\b(Har Bracha's|recordings|translation|preface|and|of the|Laws)\b/;
    if (row && out.every(o => o && !english.test(o))) ok++;
    else bad.push(en);
  }
}
for (const b of bad.slice(0, 10)) console.log("FAIL no translation:", b);
console.log(`what's new words: ${ok}/${total}`);
process.exit(ok === total && templates.length ? 0 : 1);
