// Version stamps (19 Dec 2026): index.html's stamps match the files, and the site keeps a stamped file for a year only
// when its stamp matches what it serves. Run: node test_stamps.mjs. It must end "stamps: 9/9".
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { onRequest } from "./functions/_middleware.js";

let ok = 0, n = 0;
const check = (name, cond) => { n++; if (cond) ok++; else console.log("FAIL", name); };

let fresh = true;
try { execFileSync("python3", ["tools/stamp_assets.py", "--check"], { stdio: "pipe" }); } catch { fresh = false; }
check("index.html stamps are up to date (python3 tools/stamp_assets.py)", fresh);

const html = readFileSync("www/index.html", "utf8");
const V = JSON.parse(html.match(/window\.PEARLS_V = (\{.*?\});/)[1]);
check("app.js is stamped", /src="app\.js\?v=[0-9a-f]{10}"/.test(html) && V["app.js"]);
check("Har Bracha's catalogue is not stamped (a live read)", /src="catalog\.js"/.test(html) && !V["catalog.js"]);
check("edition.js is not stamped", /src="edition\.js"/.test(html) && !V["edition.js"]);

async function ask(path, env = { SITE_PUBLIC: "1" }) {
  const file = "www" + new URL("https://x" + path).pathname;
  const next = async () => new Response(readFileSync(file), { headers: { "cache-control": "no-cache", "content-type": "application/javascript" } });
  return onRequest({ request: new Request("https://pearls.test" + path), env, next });
}
const cc = r => r.headers.get("cache-control") || "";
let r = await ask("/app.js?v=" + V["app.js"]);
check("a matching stamp is kept for a year", cc(r).includes("max-age=31536000") && r.status === 200);
check("the body is served whole", (await r.arrayBuffer()).byteLength === readFileSync("www/app.js").length);
r = await ask("/app.js?v=0000000000");
check("a stale stamp stays no-cache", cc(r) === "no-cache");
r = await ask("/app.js");
check("no stamp stays no-cache", cc(r) === "no-cache");
r = await ask("/app.js?v=" + V["app.js"], { SITE_PUBLIC: "1", SITE_INDEX: "1" });
check("a public, indexed site keeps a stamped file too", cc(r).includes("max-age=31536000"));
console.log(`stamps: ${ok}/${n}`);
if (ok !== n) process.exit(1);
