// Makes www/cities.js, the offline city list for the Friday stop (Settings → Listening).
// Run:  mkdir /tmp/cg && cd /tmp/cg && npm i all-the-cities@3.1.0 tz-lookup@6.1.25 && node <repo>/tools/make_cities.mjs <repo>/www/cities.js
// Cities with 50,000+ people (GeoNames, via all-the-cities, MIT/CC BY 4.0) and every place in Israel and the
// Palestinian territories with 5,000+ (and Gibraltar); each gets its IANA time zone from its coordinates (tz-lookup, CC0) now, at
// build time, so the page needs no map data. Coordinates are rounded to 0.01 degree (about 1 km), which moves sunset
// by well under a minute. Nothing here is the reader's own location.
import { createRequire } from "module"; import fs from "fs";
const require = createRequire(process.cwd() + "/");
const cities = require("all-the-cities"), tz = require("tz-lookup");
// The page's typefaces draw Latin-1 letters and little beyond them (test_fonts.py), so a name is written with those and
// plain letters: Vietnamese and Arabic-transliteration marks are dropped (ế → e, ẖ → h), ʻ becomes ’, ł becomes l.
const SPECIAL = { "ł": "l", "Ł": "L", "đ": "d", "Đ": "D", "ı": "i", "ʻ": "’", "ʼ": "’", "ʿ": "’", "ʾ": "’", "‘": "’" };
const fold = n => [...n].map(ch => { if (SPECIAL[ch]) return SPECIAL[ch]; const o = ch.codePointAt(0); if (o < 128 || (o >= 0xC0 && o <= 0xFF && o !== 0xD7 && o !== 0xF7) || ch === "’") return ch;
  return ch.normalize("NFD").replace(/[\u0300-\u036f]/g, ""); }).join("");
const out = process.argv[2] || "cities.js", zones = [], zi = {}, rows = [];
for (const c of cities) {
  const p = +c.population, low = c.country === "IL" || c.country === "PS" ? 5000 : c.country === "GI" ? 1000 : 50000;
  if (p < low) continue;
  const [lon, lat] = c.loc.coordinates; let z; try { z = tz(lat, lon); } catch { continue; }
  if (!(z in zi)) { zi[z] = zones.length; zones.push(z); }
  rows.push([fold(c.name), c.country, Math.round(lat * 100) / 100, Math.round(lon * 100) / 100, zi[z], p]);
}
// Places GeoNames' list is too coarse for: Har Bracha (the yeshiva's settlement on Mount Gerizim, about 32.18 N 35.26 E),
// placed with Israel's cities at Curió's request (20 Dec 2026).
rows.push(["Har Bracha", "IL", 32.18, 35.26, zones.indexOf("Asia/Jerusalem"), 1800]);
// Belmonte (the historic crypto-Jewish community) and Viana do Castelo, both in Portugal and under 50,000 people.
for (const [n, lat, lon] of [["Belmonte", 40.36, -7.35], ["Viana do Castelo", 41.69, -8.83]]) rows.push([n, "PT", lat, lon, zones.indexOf("Europe/Lisbon"), 3200]);
rows.sort((a, b) => b[5] - a[5]);
fs.writeFileSync(out, "window.PEARLS_CITIES=" + JSON.stringify({ z: zones, c: rows.map(r => r.join("|")).join("\n") }) + ";\n");
console.log(rows.length, "cities,", zones.length, "zones");
