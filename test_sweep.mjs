// The weekly sweep (tools/sweep.mjs) must be able to fail: it sweeps a good chapter and finds nothing, then sweeps the same
// chapter with one note's anchor broken and with one note's number changed, and finds both. A check that cannot fire is worse
// than none. Offline except for the local server. Needs Playwright (NODE_PATH=$(npm root -g)) and CHROME when it is not the default.
// Must end "sweep: N/N".
import fs from 'fs'; import path from 'path'; import os from 'os'; import {execFileSync} from 'child_process'; import {fileURLToPath} from 'url';
const ROOT = path.dirname(fileURLToPath(import.meta.url));
let ok = 0; const fails = [];
const check = (c, n) => { if (c) ok++; else { fails.push(n); console.log('FAIL:', n); } };
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'sweep-test-')), www = path.join(tmp, 'www');
// a copy of the site made of links, except one chapter we break
fs.mkdirSync(www);
for (const f of fs.readdirSync(path.join(ROOT, 'www'))) fs.symlinkSync(path.join(ROOT, 'www', f), path.join(www, f));
fs.rmSync(path.join(www, 'en')); fs.mkdirSync(path.join(www, 'en'));
for (const f of fs.readdirSync(path.join(ROOT, 'www/en'))) fs.symlinkSync(path.join(ROOT, 'www/en', f), path.join(www, 'en', f));
const run = (w, out) => { try { execFileSync('node', [path.join(ROOT, 'tools/sweep.mjs'), '--notes', '--langs', 'en', '--chapters', '01-04', '--www', w, '--out', out], {stdio: ['ignore', 'ignore', 'inherit'], env: process.env}); } catch (e) { return null; } return JSON.parse(fs.readFileSync(path.join(out, 'report.json'), 'utf8')); };
const good = run(path.join(ROOT, 'www'), path.join(tmp, 'good'));
check(!!good, 'the sweep runs');
check(good && good.notes.en.marks >= 6 && good.notes.en.backs >= 6, `it reads the marks and the ways back (${good && JSON.stringify(good.notes.en)})`);
check(good && good.failures === 0, `a good chapter has nothing to report (${good && good.failures})`);
// break 1: the first note loses its anchor
const src = fs.readFileSync(path.join(ROOT, 'www/en/01-04.js'), 'utf8');
fs.rmSync(path.join(www, 'en/01-04.js'));
fs.writeFileSync(path.join(www, 'en/01-04.js'), src.replace("id='_ze05ftn4_1'", "id='_ze05ftn4_x'"));
check(src.includes("id='_ze05ftn4_1'"), 'the test knows where the first note is');
const bad = run(www, path.join(tmp, 'bad'));
check(bad && bad.fails.notes.length >= 1, `a mark with no note is found (${bad && bad.fails.notes.length})`);
check(bad && bad.fails.notes.some(f => f.id === '01-04' && f.lang === 'en' && f.sec), 'it says which chapter, section and language');
// break 2: a note whose number is wrong
fs.writeFileSync(path.join(www, 'en/01-04.js'), src.replace(/(id='_ze05ftn4_2'>)\[2\]/, '$1[7]'));
const bad2 = run(www, path.join(tmp, 'bad2'));
check(bad2 && bad2.fails.notes.some(f => /opened note 7/.test(f.what)), `a mark that opens another note's number is found (${bad2 && JSON.stringify(bad2.fails.notes.map(f => f.what))})`);
fs.rmSync(tmp, {recursive: true, force: true});
console.log(fails.length ? 'FAILED ' + fails : `sweep: ${ok}/${ok + fails.length}`);
process.exit(fails.length ? 1 : 0);
