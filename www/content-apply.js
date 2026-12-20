/* Content updates in the apps (see contentSync in app.js): newer copies of the catalogue, the recordings list, What's new and
   the language index, downloaded from the site and kept on the device, replace the bundled ones here, before app.js reads
   them. Chapter files are picked up by loadBook(). When the app itself is a newer build than the kept files, they are
   dropped. The web edition has nothing kept and is always current. */
(function () {
  /* The site's list of content files is signed (tools/content_sign.py; security audit S4, 20 Dec 2026), and the apps take
     a list only when its signature checks against this public key, built into the app. Without a key (until Curió runs
     `python3 tools/content_sign.py keygen`) every list is refused, so nothing downloaded is ever run unchecked. The
     files themselves are then checked against the hashes in the signed list (contentSync in app.js). */
  var CONTENT_KEY = "MFkwEwYHKoZIzj0CAQYIKoZIzj0DAQcDQgAEx+nG0UkXVDFXh/hAwjwLdBJzaqT3Rh9gzsYd1/UCviNvVQFvppYy3lTdn6/mOfwPVaxV0CQSvkt8pkuqLO8WDA==";
  var b64 = function (s) { var b = atob(s), u8 = new Uint8Array(b.length); for (var i = 0; i < b.length; i++) u8[i] = b.charCodeAt(i); return u8; };
  // content.js text → its list ({v, files}) if signed with the app's key, else null
  window.PEARLS_CONTENT_CHECK = async function (text) {
    try {
      var key = window.PEARLS_CONTENT_KEY || CONTENT_KEY;   // PEARLS_CONTENT_KEY: tests only
      var m = /window\.PEARLS_CONTENT = (\{[\s\S]*?\});\n/.exec(text), g = /window\.PEARLS_CONTENT_SIG = "([^"]+)";/.exec(text);
      if (!key || !m || !g || !(window.crypto && crypto.subtle)) return null;
      var k = await crypto.subtle.importKey("spki", b64(key), { name: "ECDSA", namedCurve: "P-256" }, false, ["verify"]);
      var ok = await crypto.subtle.verify({ name: "ECDSA", hash: "SHA-256" }, k, b64(g[1]), new TextEncoder().encode(m[1]));
      return ok ? JSON.parse(m[1]) : null;
    } catch (e) { return null; }
  };
  var N = window.PearlsNative, C = window.PEARLS_CONTENT, u = null;
  if (!N || !C) return;
  try { u = JSON.parse(localStorage.getItem("pearls.contentUpd") || "null"); } catch (e) {}
  if (!u || !u.files || !u.v) return;
  if (u.v <= C.v) { try { localStorage.removeItem("pearls.contentUpd"); } catch (e) {} return; }
  window.PEARLS_CONTENT_UPD = u;
  ["catalog.js", "catalog_he.js", "audio.js", "updates.js", "xl/index.js"].forEach(function (p) {
    if (!u.files[p]) return;
    try { var t = N.readText("cu_" + p.replace(/\//g, "_")); if (t) (0, eval)(t); } catch (e) {}
  });
})();
