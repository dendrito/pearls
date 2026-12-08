/* Content updates in the apps (see contentSync in app.js): newer copies of the catalogue, the recordings list, What's new and
   the language index, downloaded from the site and kept on the device, replace the bundled ones here, before app.js reads
   them. Chapter files are picked up by loadBook(). When the app itself is a newer build than the kept files, they are
   dropped. The web edition has nothing kept and is always current. */
(function () {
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
