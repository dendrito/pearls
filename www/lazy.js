/* What the page loads at startup, and what waits until it is used (19 Dec 2026, the slow-phone check).

   On a budget phone over a slow connection the first visit took 8 seconds: the page loaded every script it has, ~1 MB,
   before Home could show. Now index.html loads only what Home needs; the rest comes when it is first used:
   - "words":  the interface in Spanish, Portuguese, French or Hebrew (ui-words.js), only for a reader using one;
   - "xl":     the chapter and section titles of the other reading languages (xl/index.js);
   - "he", "pt": the Hebrew and Portuguese titles (titles-he.js, titles-pt.js);
   - "cite":   the citation links (Meldar's grammar and Pearls' layer), when a chapter opens;
   - "missing", "licences", "haskamot": the Credits pages that list them;
   - "cities": the offline city list (cities.js, 340 KB), only when the reader opens the city picker for the Friday stop;
   - "quiz": Har Bracha's questions, when a Hebrew reader opens a chapter;
   - "guides", "print", "study", "content": only on the editions or in the apps that have them;
   - "practice": the chapter's practice games (practice.js), the first time one is opened.
   boot(group) is called in index.html where the group's scripts used to stand: it writes them into the page there, so a
   reader who needs them at startup gets them in the same order as before. need(group) loads a group later and returns a
   promise. The version stamps (?v=…) come from tools/stamp_assets.py, which writes them into index.html. */
(function () {
  var V = window.PEARLS_V || {};
  var X = ["es", "pt", "fr"];
  var G = {
    words: ["ui-words.js"],
    xl: ["xl/index.js"],
    he: ["titles-he.js"],
    pt: ["titles-pt.js"],
    guides: ["light.js", "guides.js"],
    cite: ["meldar-cite.js", "ibid-map.js", "zohar-daf.js", "cite-names.js", "pearls-cite-links.js"],
    missing: ["cite-missing.js"],
    licences: ["licences.js"],
    haskamot: ["haskamot.js"],
    cities: ["cities.js"],
    study: ["interlinear.js"],
    quiz: ["quiz.js"],
    print: ["print.js"],
    practice: ["practice.js"],
    content: ["content.js", "content-apply.js"]
  };
  // a group already in the page (from the apps' own content updates, or a test) needs nothing more
  var HAS = {
    words: function () { return !!window.PEARLS_UI_WORDS; }, xl: function () { return !!window.PH_XL; },
    he: function () { return !!window.PH_TITLES_HE; }, pt: function () { return !!window.PH_TITLES_PT; },
    guides: function () { return !!window.PEARLS_GUIDES; }, cite: function () { return !!window.PEARLS_CITE; },
    missing: function () { return !!window.PEARLS_MISSING; }, licences: function () { return !!window.PEARLS_LICENCES; }, haskamot: function () { return !!window.PEARLS_HASKAMOT; }, cities: function () { return !!window.PEARLS_CITIES; },
    study: function () { return !!window.PEARLS_IL; }, quiz: function () { return !!window.PEARLS_QUIZ; }, print: function () { return !!window.PEARLS_PRINT; },
    practice: function () { return !!window.PEARLS_PRACTICE; },
    content: function () { return !!window.PEARLS_CONTENT; }
  };
  var url = function (f) { return V[f] ? f + "?v=" + V[f] : f; };

  /* A page for search engines (/read/<language>/<book>/<n>, tools/make_chapter_pages.mjs) opens the app as /?read=es#ch-01-02: the
     language that page was in becomes the reader's reading language, here, before the first read of the preferences below, so the
     chapter's words and titles load at startup as for any reader of that language. The address goes back to its plain form. */
  (function () {
    try {
      var q = new URLSearchParams(location.search), l = q.get("read");
      if (l === null) return;
      if (["en", "es", "pt", "fr", "he"].indexOf(l) >= 0) {
        var raw = localStorage.getItem("pearls:prefs"), p = raw ? JSON.parse(raw) : null;
        if (!p) p = window.PEARLS_EDITION === "study" ? {} : { mode: "auto" };   // what app.js gives a first-time reader
        p.read = l; p.readSet = true;
        localStorage.setItem("pearls:prefs", JSON.stringify(p));
      }
      var sec = +q.get("sec");   // a section of that page's list: app.js opens the chapter at it (PEARLS_GO_SEC)
      if (sec >= 1 && sec <= 99 && sec === Math.floor(sec)) window.PEARLS_GO_SEC = sec;
      q.delete("read"); q.delete("sec"); var rest = q.toString();
      history.replaceState(null, "", location.pathname + (rest ? "?" + rest : "") + location.hash);
    } catch (e) {}
  })();

  function prefs() { try { return JSON.parse(localStorage.getItem("pearls:prefs") || "null") || {}; } catch (e) { return {}; } }
  /* The groups a reading language needs (app.js uiLang and xlLang): read is prefs.read, pair the language beside the
     Hebrew in Both and Side by side. */
  function forLang(read, pair) {
    read = read || "en";
    var both = read === "both" || read === "side", p = X.indexOf(pair) >= 0 ? pair : "en", l = both ? p : read, g = [];
    if (["es", "pt", "fr", "he"].indexOf(l) >= 0) g.push("words");
    if (X.indexOf(l) >= 0) g.push("xl");
    if (l === "he") g.push("he");
    if (l === "pt") g.push("pt");
    return g;
  }
  function bootLangs() {
    var p = prefs(), read = p.read;
    // a first open starts in the browser's own language when Pearls reads in it (app.js vOnboard)
    if (!read) {
      var b = (navigator.languages || [navigator.language || ""]).map(function (x) { return String(x).slice(0, 2).toLowerCase(); })
        .filter(function (x) { return ["en", "he", "es", "pt", "fr"].indexOf(x) >= 0; })[0];
      read = b || "en";
    }
    return forLang(read, p.pair);
  }
  function edition() { return window.PEARLS_EDITION || "main"; }
  var HB = window.PEARLS_HB || {}, F = window.PEARLS_FEATURES || {};
  /* Whether a group goes in at startup. The conditions mirror app.js (HB, FEATURES): a test that sets window.PEARLS_HB or
     window.PEARLS_FEATURES before the page loads gets what it turns on. */
  function atBoot(g) {
    var ed = edition(), study = ed === "study";
    if (g === "words" || g === "xl" || g === "he" || g === "pt") return bootLangs().indexOf(g) >= 0;
    if (g === "guides") return HB.ownHalakha != null ? !!HB.ownHalakha : ed === "review" || ed === "candidate";
    if (g === "print") return !!HB.print && HB.print !== "off";
    if (g === "study") return F.interlinear != null ? !!F.interlinear : study;
    if (g === "content") return !!window.PearlsNative;
    // the respelling options (off under Har Bracha's terms) rewrite the text after the links are made, so they need the
    // citation links at once rather than a moment later
    if (g === "cite") return HB.asPublished === false;
    return false;
  }
  var loaded = {}, waits = {};
  function has(g) { return !!loaded[g] || (HAS[g] ? HAS[g]() : false); }
  function after(g) {
    loaded[g] = true;
    if (g === "words" && window.PEARLS_UI && window.PEARLS_UI.add) window.PEARLS_UI.add();
    // app.js keeps the language index in its own object (XL): it takes the full index the moment it arrives
    if (g === "xl" && window.PEARLS_XL_TAKE) window.PEARLS_XL_TAKE();
  }
  /* boot(g): in index.html, while the page is still being read */
  function boot(g) {
    if (!atBoot(g) || has(g)) return;
    loaded[g] = true;
    document.write(G[g].map(function (f) { return '<script src="' + url(f) + '"><\/script>'; }).join(""));
  }
  /* css(): the edition's own styles, in <head> */
  function css() {
    var ed = edition(), out = [];
    if (ed === "study") out.push("study.css");
    if (ed === "review" || ed === "candidate") out.push("review.css");
    if (atBoot("print")) out.push("print.css");
    if (out.length) document.write(out.map(function (f) { return '<link rel="stylesheet" href="' + url(f) + '">'; }).join(""));
  }
  function script(f) {
    return new Promise(function (ok, no) {
      var s = document.createElement("script"); s.src = url(f); s.async = false;
      s.onload = function () { ok(); }; s.onerror = function () { s.remove(); no(new Error("Couldn't load " + f)); };
      document.head.appendChild(s);
    });
  }
  /* need(g or [g…]): load what isn't in the page yet. A failed load (offline) rejects and can be tried again. */
  function need(gs) {
    gs = [].concat(gs || []);
    return Promise.all(gs.map(function (g) {
      if (!G[g]) return Promise.resolve();
      if (has(g)) { loaded[g] = true; return Promise.resolve(); }
      if (!waits[g]) waits[g] = Promise.all(G[g].map(script)).then(function () { after(g); }, function (e) { delete waits[g]; throw e; });
      return waits[g];
    }));
  }
  function ready(gs) { return [].concat(gs || []).every(has); }
  window.PEARLS_LAZY = { boot: boot, css: css, need: need, has: has, ready: ready, forLang: forLang, url: url, GROUPS: G };
})();
