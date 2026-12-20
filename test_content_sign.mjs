// The apps take a content list only with Pearls' signature (security audit S4): tools/content_sign.py signs, content-apply.js checks.
//   node test_content_sign.mjs     (must end "content sign: N/N"; needs openssl)
import { execFileSync } from "node:child_process"; import fs from "node:fs"; import os from "node:os"; import path from "node:path";
const R = path.dirname(new URL(import.meta.url).pathname); const d = fs.mkdtempSync(path.join(os.tmpdir(), "cs-"));
const pem = execFileSync("openssl", ["ecparam", "-name", "prime256v1", "-genkey", "-noout"]);
const pk8 = execFileSync("openssl", ["pkcs8", "-topk8", "-nocrypt"], { input: pem });
const spki = execFileSync("openssl", ["pkey", "-pubout", "-outform", "DER"], { input: pk8 }).toString("base64");
const signed = execFileSync("python3", ["-I", "-c", `import sys; sys.path.insert(0, ${JSON.stringify(R + "/tools")}); import content_sign as c; sys.stdout.write(c.sign_text(open(${JSON.stringify(R + "/www/content.js")}).read(), sys.stdin.read(), ${JSON.stringify(spki)}))`], { input: pk8 }).toString();
// What the daily refresh sees for a key it can't use: a SigningError with a reason in words, never a bare openssl exit.
const why = (key, spkiArg) => { try { return execFileSync("python3", ["-I", "-c", `import sys; sys.path.insert(0, ${JSON.stringify(R + "/tools")}); import content_sign as c
try: c.sign_text(open(${JSON.stringify(R + "/www/content.js")}).read(), sys.stdin.read(), ${JSON.stringify(spkiArg)}); print("signed")
except c.SigningError as e: print("refused: " + str(e))`], { input: key }).toString().trim(); } catch (e) { return "crashed: " + e.message; } };
globalThis.window = globalThis; window.PEARLS_CONTENT_KEY = spki;
(0, eval)(fs.readFileSync(R + "/www/content-apply.js", "utf8"));
let ok = 0, n = 0; const t = (c, m) => { n++; if (c) ok++; else console.log("FAIL", m); };
t((await window.PEARLS_CONTENT_CHECK(signed))?.files, "signed list accepted");
t(!(await window.PEARLS_CONTENT_CHECK(signed.replace('"catalog.js":["', '"catalog.js":["0'))), "tampered list refused");
t(!(await window.PEARLS_CONTENT_CHECK(fs.readFileSync(R + "/www/content.js", "utf8"))), "unsigned list refused");
window.PEARLS_CONTENT_KEY = ""; t(!(await window.PEARLS_CONTENT_CHECK(signed)), "no key: refused");
t(why(pk8, spki) === "signed", "the right key signs");
t(why(pk8.toString().replace(/\n/g, " "), spki) === "signed", "a key pasted without its line breaks still signs");
t(/isn't the one in www\/content-apply\.js/.test(why(pk8, "MFkwEwYHKoZIzj0CAQYIKoZIzj0DAQcDQgAE" + "A".repeat(86) + "==")), "a key that doesn't match the apps' key is refused, with the reason");
t(/public key/.test(why(execFileSync("openssl", ["pkey", "-pubout"], { input: pk8 }), spki)), "a public key pasted by mistake is named");
t(/no END line/.test(why(pk8.toString().split("\n").slice(0, 2).join("\n"), spki)), "a key cut off when pasted is named");
console.log(`content sign: ${ok}/${n}`); process.exit(ok === n ? 0 : 1);
