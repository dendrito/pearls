"""The natural voices (Estante's Kokoro and Piper, voice.js): the player hands AI-voice sections to them once one is
downloaded, maps their pieces to paragraphs, runs on to the next section, falls back to the device voice when they
fail, and Settings → Voice offers download, remove and the Kokoro voices. voice.js itself needs its models from
the network, so the test swaps in a stand-in with the same interface. Must end "voice: N/N"."""
import os, re, threading, unicodedata
from functools import partial
from http.server import ThreadingHTTPServer, SimpleHTTPRequestHandler
from playwright.sync_api import sync_playwright
here = os.path.dirname(os.path.abspath(__file__)); url = "file://" + os.path.join(here, "www", "index.html")
STUB = """(() => { window.__calls = []; window.__dl = new Set(window.__have || ['natural','piper']);
  window.Voice = Object.assign({}, window.Voice, {
    needsDownload: id => !window.__dl.has(id), wifiOnly: () => true, setWifiOnly() {}, status: async () => ({ bytes: 373e6 }),
    mayDownload: () => ({ ok: true }), sizeMb: () => 93, SIZE_MB: 370, remove: async id => { window.__dl.delete(id); } });
  const NE = PEARLS.NE;
  NE.load = async (k, o = {}) => { if (o.onBytes) o.onBytes({ url: 'x', loaded: 5e6 }); if (o.net) window.__dl.add(k); return {}; };
  NE.download = (k, o) => NE.load(k, { ...o, net: true });
  NE.fetchPiper = async (v, onBytes) => { onBytes({ url: 'x', loaded: 5e6 }); window.__dl.add('piper'); };
  NE.say = async (k, text, voice) => { window.__calls.push({ k, voice, text }); if (window.__fail) throw new Error('no model');
    await new Promise(r => setTimeout(r, 10)); const n = 2400 * (window.__len || 1), b = new ArrayBuffer(44 + n * 2), v = new DataView(b), w = (o, s) => { for (let i = 0; i < 4; i++) v.setUint8(o + i, s.charCodeAt(i)); };
    w(0, 'RIFF'); v.setUint32(4, 36 + n * 2, true); w(8, 'WAVE'); w(12, 'fmt '); v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 1, true);
    v.setUint32(24, 24000, true); v.setUint32(28, 48000, true); v.setUint16(32, 2, true); v.setUint16(34, 16, true); w(36, 'data'); v.setUint32(40, n * 2, true);
    return { blob: new Blob([b], { type: 'audio/wav' }), dur: n / 24000, genS: 0.01 }; }; })()"""
# the Apple app runs Kokoro itself (KokoroNative.swift): a stand-in for its pearls://app/native/kokoro/ answers
NATIVE = """(() => { window.__nk = { calls: [], have: false, polls: 0 };
  const info = { ok: true, kokoro: true };
  window.PearlsNative = { info: () => JSON.stringify(info), status: () => '{"active":[],"failed":[]}', list: () => '[]', textList: () => '[]',
    readText: () => null, writeText: () => true, enqueue: () => 0, remove: () => 0, cancelAll() {}, clearText: () => 0, mediaState() {}, setBars() {} };
  const realFetch = window.fetch.bind(window), J = (o, st = 200) => new Response(JSON.stringify(o), { status: st, headers: { 'content-type': 'application/json' } });
  window.fetch = async (u, o) => {
    const s = String(u); if (!s.startsWith('pearls://app/native/kokoro/')) return realFetch(u, o);
    const q = new URL(s.replace('pearls://app', 'http://x')); const what = q.pathname.split('/').pop(); __nk.calls.push(what);
    if (what === 'status') { if (__nk.dl && ++__nk.polls > 2) { __nk.dl = false; __nk.have = true; }
      return J({ downloaded: __nk.have, downloading: !!__nk.dl, bytes: __nk.have ? 330e6 : 0, progress: __nk.dl ? { loaded: 1e8, total: 33e7 } : undefined }); }
    if (what === 'download') { __nk.dl = true; __nk.wifi = q.searchParams.get('wifi'); return J({}); }
    if (what === 'remove') { __nk.have = false; return J({ downloaded: false }); }
    if (what === 'load') return __nk.have ? J({ how: 'Neural Engine and graphics chip (Core ML)' }) : J({ error: 'not downloaded' }, 500);
    if (what === 'say') { __nk.ph = q.searchParams.get('ph'); __nk.v = q.searchParams.get('v');
      return new Response(new Uint8Array(44 + 48000), { headers: { 'content-type': 'audio/wav', 'X-Gen-Seconds': '0.2' } }); }
    return J({}, 404); };
  const RW = window.Worker;
  window.Worker = function (u, o) { if (!String(u).includes('pearls-phonemes')) return new RW(u, o);
    const w = { postMessage: m => setTimeout(() => w.onmessage && w.onmessage({ data: { id: m.id, phonemes: '<' + m.text.trim() + '>' } }), 5), terminate() {} }; return w; };
})()"""
# the Apple app lists and renders the device's own voices (AppleVoice.swift): a stand-in for pearls://app/native/apple-voice/
APPLE = """(() => { window.__av = { says: [] };
  window.__avList = [{ id: 'c.f', name: 'Samantha', lang: 'en-US', quality: 'default', gender: 'female' }];
  window.PearlsNative = { info: () => JSON.stringify({ ok: true, appleVoices: true }), status: () => '{"active":[],"failed":[]}', list: () => '[]', textList: () => '[]',
    readText: () => null, writeText: () => true, enqueue: () => 0, remove: () => 0, cancelAll() {}, clearText: () => 0, mediaState() {}, setBars() {} };
  const realFetch = window.fetch.bind(window);
  window.fetch = async (u, o) => {
    const s = String(u); if (!s.startsWith('pearls://app/native/apple-voice/')) return realFetch(u, o);
    const q = new URL(s.replace('pearls://app', 'http://x')), what = q.pathname.split('/').pop();
    if (what === 'list') return new Response(JSON.stringify(window.__avList), { headers: { 'content-type': 'application/json' } });
    __av.says.push({ id: q.searchParams.get('id'), text: q.searchParams.get('text') });
    const n = 22050, b = new ArrayBuffer(44 + n * 2), v = new DataView(b), w = (o, t) => { for (let i = 0; i < 4; i++) v.setUint8(o + i, t.charCodeAt(i)); };
    w(0, 'RIFF'); v.setUint32(4, 36 + n * 2, true); w(8, 'WAVE'); w(12, 'fmt '); v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 1, true);
    v.setUint32(24, 22050, true); v.setUint32(28, 44100, true); v.setUint16(32, 2, true); v.setUint16(34, 16, true); w(36, 'data'); v.setUint32(40, n * 2, true);
    return new Response(b, { headers: { 'content-type': 'audio/wav', 'X-Gen-Seconds': '0.05' } }); };
})()"""
class Quiet(SimpleHTTPRequestHandler):
    def log_message(self, *a): pass
ok = 0; n = 0
def check(name, cond, info=""):
    global ok, n; n += 1; ok += bool(cond); print(("PASS " if cond else "FAIL ") + name, "" if cond else info)
with sync_playwright() as p:
    b = p.chromium.launch(args=["--autoplay-policy=no-user-gesture-required"])
    c = b.new_context(); pg = c.new_page(); pg.route("https://**", lambda r: r.abort()); errs = []; pg.on("pageerror", lambda e: errs.append(str(e)))
    pg.goto(url); pg.wait_for_timeout(600)
    E = lambda js: pg.evaluate(js)
    check("voice.js loads (Voice.player, pieces, prepare)", E("!!(window.Voice && Voice.player && Voice.pieces && Voice.prepare)"))
    # a piece nobody wants any more is dropped when its turn comes: never made, and no model loaded for it
    E("window.__cx = null; PEARLS.NE.say('natural', 'Shabbat.', 'bm_george', 1, () => false).then(() => __cx = 'made', e => __cx = e.message)"); pg.wait_for_timeout(200)
    check("a cancelled piece is not made (and loads no model)", E("__cx") == "cancelled" and not E("PEARLS.NE.loaded"), E("__cx"))
    tid = E("PEARLS.TRACKS.find(t => PEARLS.listenLang(t) === 'tts' && (t.sections || 1) > 1).id")
    check("a chapter read by the AI voice exists", bool(tid), tid)
    E(STUB); E("PEARLS.state.prefs.voiceEngine = 'natural'; PEARLS.state.prefs.kokoroVoice = 'bm_george'; PEARLS.state.prefs.follow = 'sentence'")
    pg.goto(url + "#ch-" + tid); pg.wait_for_timeout(500); E(STUB)
    pg.click('[data-act="playch"]'); pg.wait_for_timeout(1200)
    calls = E("__calls")
    check("the natural voice reads the section", calls and calls[0]["k"] == "natural" and E("PEARLS.audio.neural"), calls[:1])
    check("with the Kokoro voice chosen", calls and calls[0]["voice"] == "bm_george", calls[:1])
    # polled for 3 s: the stand-in pieces (0.1 s) run fast, the title marks no paragraph, and a single look can fall between two sections
    marked = False
    for _ in range(60):
        if E("!!(CSS.highlights.get('pearls-said') && CSS.highlights.get('pearls-said').size)"): marked = True; break
        pg.wait_for_timeout(50)
    check("Follow along, Sentence: the sentence being read is marked", marked or E("PEARLS.P.part") > 0)
    # the follow-along modes, painted directly on the chapter on screen (independent of the stand-in's pace)
    E("PEARLS.audio.pause()")
    para = E("""(() => { const b = document.querySelector('#sec-' + (PEARLS.P.part + 1) + ' .en-body, #sec-' + (PEARLS.P.part + 1) + ' .ai-sec');
      const ls = [...b.querySelectorAll('p')].filter(x => PEARLS.sentenceRanges(x).length > 1); const e = ls[0]; if (!e) return null;
      const all = [...b.querySelectorAll('p, li, h2, h3, h4')].filter(x => x !== b.querySelector(':scope > h3') && !x.closest('.sectools'));
      return [all.indexOf(e), PEARLS.sentenceRanges(e).length, e.textContent.slice(0, 60)]; })()""")
    check("a paragraph of several sentences splits into sentences", para and para[1] > 1, para)
    if para:
        i = para[0]
        E(f"PEARLS.paintSpokenPara({i}, 0)"); s0 = E("String(CSS.highlights.get('pearls-said').values().next().value)")
        E(f"PEARLS.paintSpokenPara({i}, 0.99)"); s1 = E("String(CSS.highlights.get('pearls-said').values().next().value)")
        check("Sentence follows the voice: first sentence at the start, the last at the end", s0 and s1 and s0 != s1 and para[2].strip().startswith(s0.strip()[:20]), (s0[:60], s1[:60]))
        E(f"PEARLS.state.prefs.follow = 'para'; PEARLS.paintSpokenPara({i}, 0.5)")
        check("Paragraph outlines the paragraph, with no sentence band", E("!!document.querySelector('.reader .spoken') && !CSS.highlights.has('pearls-said')"))
        E(f"PEARLS.state.prefs.follow = 'off'; PEARLS.paintSpokenPara({i}, 0.5)")
        check("Off (the default) marks nothing", E("!document.querySelector('.reader .spoken') && !CSS.highlights.has('pearls-said')"))
        E("delete PEARLS.state.prefs.follow")
    E("PEARLS.audio.play()")
    pg.wait_for_timeout(4000)
    check("it runs on to the next section by itself", E("PEARLS.P.part") >= 1, (E("PEARLS.P.part"), len(E("__calls"))))
    check("time moves while it reads", E("PEARLS.audio.duration") > 0)
    E("PEARLS.audio.pause(); window.__len = 40; window.__calls = []")
    E("PEARLS.audio.currentTime = PEARLS.audio.duration * 0.6"); E("PEARLS.audio.play()"); pg.wait_for_timeout(300)
    first = E("__calls[0] && __calls[0].text"); 
    # a later piece: asked for now, or (already made while the section played) started at the place sought
    ct, dur = E("PEARLS.audio.currentTime"), E("PEARLS.audio.duration")
    check("seeking starts at a later piece", (first and ct > 0) or ct >= dur * 0.5, (first, ct, dur))
    # a new voice goes on from the same piece (by paragraph and piece, not by estimated time, which put it a piece or two back)
    pl = E("PEARLS.Neural.place"); E("window.__calls = []; PEARLS.state.prefs.kokoroVoice = 'am_michael'; PEARLS.reloadVoice()"); pg.wait_for_timeout(700)
    check("a new voice goes on from the same piece", E("JSON.stringify(PEARLS.Neural.place)") == __import__("json").dumps(pl, separators=(",", ":")) and pl and (pl["p"] or pl["k"]), (pl, E("PEARLS.Neural.place")))
    E("window.__fail = true; PEARLS.audio.pause(); PEARLS.audio.src = PEARLS.audio.src; PEARLS.audio.play()"); pg.wait_for_timeout(800)
    check("a voice that fails hands over to the device voice", E("PEARLS.audio.speaking && !PEARLS.audio.neural"), (E("PEARLS.audio.speaking"), E("PEARLS.audio.neural")))
    E("PEARLS.audio.pause(); window.__fail = false")
    # Settings → Voice (the Voice button opens the quick sheet; its "All voices and speakers" opens the full one)
    E("window.__have = ['piper']; window.__len = 1"); E(STUB); E("PEARLS.state.prefs.voiceEngine = 'natural'")
    pg.goto(url + "#ch-" + tid); pg.wait_for_timeout(500); E("window.__have = ['piper']"); E(STUB)
    E("(() => { const b = document.createElement('button'); b.dataset.act = 'voice'; document.querySelector('.view').appendChild(b); b.click(); })()"); pg.wait_for_timeout(300); pg.evaluate("(() => { const q = document.querySelector('[data-qall]'); if (q) q.click(); })()"); pg.wait_for_timeout(300)
    pg.evaluate("document.querySelector('[data-engine=piper]').click()"); pg.evaluate("document.querySelector('[data-engine=natural]').click()"); pg.wait_for_timeout(200)
    check("Settings: three engines, Natural not downloaded offers Download", E("document.querySelectorAll('[data-engine]').length") == 3 and E("!!document.querySelector('[data-vdl=natural]')"))
    pg.evaluate("document.querySelector('[data-vdl=natural]').click()"); pg.wait_for_timeout(400)
    check("after download: Remove and the four Kokoro voices", E("!!document.querySelector('[data-rmask=natural]')") and E("document.querySelectorAll('[data-kvoice]').length") == 4)
    E("window.__calls = []"); pg.evaluate("document.querySelector('[data-kvoice=af_heart]').click()"); pg.wait_for_timeout(300)
    check("choosing a Kokoro voice is saved", E("PEARLS.state.prefs.kokoroVoice") == "af_heart")
    check("choosing a speaker plays no sample (only its ▶ does)", E("__calls.filter(c => /Shabbat is a day of rest/.test(c.text)).length") == 0, E("__calls.map(c => c.text.slice(0, 30))"))
    E("window.__calls = []"); pg.evaluate("(() => { const b = document.querySelector('[data-ktry]'); if (b) { b.click(); b.click(); } })()"); pg.wait_for_timeout(300)
    check("one tap's sample is made once, even if the tap arrives twice", E("__calls.filter(c => /Shabbat is a day of rest/.test(c.text)).length") == 1, E("__calls.map(c => c.text.slice(0, 30))"))
    E("window.__calls = []; document.querySelector('[data-ktry]').click(); PEARLS.stopTrial()"); pg.wait_for_timeout(300)
    check("pressing play drops a sample still being made, so the reading starts at once", E("!PEARLS.trialBusy()"))
    pg.evaluate("document.querySelector('[data-rmask=natural]').click()"); pg.wait_for_timeout(100)   # Remove asks first (two taps)
    pg.evaluate("document.querySelector('[data-vrm=natural]').click()"); pg.wait_for_timeout(400)
    check("Remove takes it off and the device voice reads meanwhile", E("!!document.querySelector('[data-vdl=natural]')") and E("PEARLS.listenLang(PEARLS.BYID['%s'])" % tid) == "tts")
    check("Read aloud is a switch, apart from the voice choices", E("!!document.querySelector('[data-aivoice] .switch') && !document.querySelector('[data-aivoice] .radio')"))
    pg.evaluate("document.querySelector('[data-aivoice]').click()"); pg.wait_for_timeout(100)
    check("switching it off hides the voice choices", E("document.querySelector('[data-enginefield]').hidden && PEARLS.state.prefs.aiVoice === false"))
    pg.evaluate("document.querySelector('[data-aivoice]').click()")
    check("no page errors", not errs, errs[:3])
    # Kokoro on the graphics chip freezing the page: it moves to the processor (and stays the natural voice)
    cg = b.new_context(); cg.add_init_script("""(() => { Object.defineProperty(navigator, 'gpu', { value: {}, configurable: true }); window.__boots = [];
      const RW = window.Worker;
      window.Worker = function (u, o) { if (!String(u).includes('voice-worker')) return new RW(u, o);
        const w = { terminate() { w.dead = true; }, postMessage: m => setTimeout(() => {
          if (m.type === 'load') { __boots.push(m.device); w.onmessage({ data: { type: 'ready', device: m.device, dtype: m.dtype } }); }
          else if (m.type === 'english') w.onmessage({ data: { id: m.id, type: 'phonemes', phonemes: 'hi' } });
          else if (m.type === 'say') { if (window.__freeze) { const t = performance.now(); while (performance.now() - t < 1600) {} }
            w.onmessage({ data: { id: m.id, type: 'audio', samples: new Float32Array(2400), rate: 24000, genS: 0.05 } }); } }, 20) }; return w; }; })()""")
    pg = cg.new_page(); pg.route("https://**", lambda r: r.abort()); errsg = []; pg.on("pageerror", lambda e: errsg.append(str(e)))
    pg.goto(url); pg.wait_for_timeout(600); E = lambda js: pg.evaluate(js)
    E("localStorage.removeItem('pearls.kokoroNoGpu'); localStorage.removeItem('pearls.kokoroRun')")
    # on a computer with a graphics chip the website's default is the full model, on the chip: the compact one runs on
    # one processor core in a browser, measured far slower than speech on a Mac
    E("window.Voice.mayDownload = () => ({ ok: true }); PEARLS.NE.load('natural')"); pg.wait_for_timeout(300)
    check("a computer with a graphics chip loads the full model on the chip by default", E("__boots[0] === 'webgpu' && PEARLS.NE.how === 'graphics chip'"), E("[__boots, PEARLS.NE.how]"))
    E("PEARLS.NE.stop(); window.__boots = []; PEARLS.state.prefs.kokoroModel = 'compact'")
    E("PEARLS.NE.load('natural')"); pg.wait_for_timeout(300)
    check("the withdrawn compact model is never loaded, even where it was chosen before", E("__boots[0] === 'webgpu' && !__boots.includes('wasm')"), E("[__boots, PEARLS.NE.how]"))
    E("PEARLS.NE.stop(); window.__boots = []; PEARLS.state.prefs.kokoroModel = 'full'")
    E("PEARLS.NE.load('natural')"); pg.wait_for_timeout(200)
    E("PEARLS.NE.say('natural', 'Shabbat is a day of rest.', 'bm_george')"); pg.wait_for_timeout(300)
    calm = E("PEARLS.NE.how") + "|" + str(E("localStorage.getItem('pearls.kokoroNoGpu')"))
    E("window.__freeze = true; PEARLS.NE.say('natural', 'Shabbat is a day of rest.', 'bm_george')"); pg.wait_for_timeout(2500)
    E("window.__freeze = false; PEARLS.NE.say('natural', 'It is holy.', 'bm_george')"); pg.wait_for_timeout(600)
    check("a page that stands still while the graphics chip makes a piece moves the natural voice to the processor",
      calm == "graphics chip|None" and E("localStorage.getItem('pearls.kokoroNoGpu') === '1' && PEARLS.NE.kind === 'natural' && /processor/.test(PEARLS.NE.how) && __boots.at(-1) === 'wasm'") and not errsg,
      (calm, E("[localStorage.getItem('pearls.kokoroNoGpu'), PEARLS.NE.kind, PEARLS.NE.how, __boots]"), errsg[:2]))
    cg.close()
    # the Apple app's own Kokoro
    c2 = b.new_context(); c2.add_init_script(NATIVE); pg = c2.new_page(); pg.route("https://**", lambda r: r.abort()); errs2 = []; pg.on("pageerror", lambda e: errs2.append(str(e)))
    pg.goto(url); pg.wait_for_timeout(600); E = lambda js: pg.evaluate(js)
    check("app: the page sees the app's own Kokoro", E("PEARLS.NK.on()"))
    E("PEARLS.state.prefs.voiceEngine = 'natural'")
    E("(() => { const b = document.createElement('button'); b.dataset.act = 'voice'; document.querySelector('.view').appendChild(b); b.click(); })()"); pg.wait_for_timeout(300); pg.evaluate("(() => { const q = document.querySelector('[data-qall]'); if (q) q.click(); })()"); pg.wait_for_timeout(300)
    check("app: not downloaded offers about 330 MB", "330 MB" in E("document.querySelector('[data-vdl=natural]') ? document.querySelector('[data-vdl=natural]').textContent : ''"))
    pg.evaluate("document.querySelector('[data-vdl=natural]').click()"); pg.wait_for_timeout(2600)
    check("app: the app downloads it (Wi-Fi only) and opens it", E("__nk.calls.includes('download') && __nk.calls.includes('load') && __nk.wifi === '1' && PEARLS.NK.has"), E("__nk.calls"))
    check("app: Settings says where it runs", "Core ML" in E("document.querySelector('[data-engines]').textContent"))
    r = E("PEARLS.NE.say('natural', 'Shabbat and Ḥanukka.', 'af_heart').then(a => ({ dur: a.dur, size: a.blob.size, ph: __nk.ph, v: __nk.v }))")
    check("app: the page sends phonemes, the app sends back a WAV", r["v"] == "af_heart" and r["ph"].startswith("<Shabbat and") and abs(r["dur"] - 1) < 0.01, r)
    check("app: the Hebrew word keeps its ḥ (Pearls' own rule, not eSpeak)", "x" in r["ph"].split("<Shabbat and>")[-1].split("<")[0], r["ph"])
    check("app: the browser's model is never touched", not E("PEARLS.NE.kind !== 'natural'") and E("!document.querySelector('script[src*=kokoro]')"))
    pg.evaluate("document.querySelector('[data-rmask=natural]').click()"); pg.wait_for_timeout(100)   # Remove asks first (two taps)
    pg.evaluate("document.querySelector('[data-vrm=natural]').click()"); pg.wait_for_timeout(400)
    check("app: Remove asks the app", E("__nk.calls.includes('remove') && !PEARLS.NK.has && !!document.querySelector('[data-vdl=natural]')"))
    check("app: no page errors", not errs2, errs2[:3])
    # the device's own voices, rendered by the app
    c3 = b.new_context(); c3.add_init_script(APPLE); pg = c3.new_page(); pg.route("https://**", lambda r: r.abort()); errs3 = []; pg.on("pageerror", lambda e: errs3.append(str(e)))
    pg.goto(url); pg.wait_for_timeout(600); E = lambda js: pg.evaluate(js)
    E("PEARLS.state.prefs.voiceEngine = 'device'; delete PEARLS.state.prefs.voice")
    E("(() => { const b = document.createElement('button'); b.dataset.act = 'voice'; document.querySelector('.view').appendChild(b); b.click(); })()"); pg.wait_for_timeout(300); pg.evaluate("(() => { const q = document.querySelector('[data-qall]'); if (q) q.click(); })()"); pg.wait_for_timeout(300)
    check("app voices: with no Premium or Enhanced voice, Settings shows how to get one", "Premium" in E("(document.querySelector('.voicecard') || {}).textContent || ''"))
    E("window.__avList = [{ id: 'p.m', name: 'Evan', lang: 'en-US', quality: 'premium', gender: 'male' }, { id: 'e.f', name: 'Ava', lang: 'en-US', quality: 'enhanced', gender: 'female' }, ...window.__avList]; document.dispatchEvent(new Event('visibilitychange'))"); pg.wait_for_timeout(300)
    check("app voices: the app's list shows, Premium labelled, the best male chosen by itself", E("!document.querySelector('.voicecard') && /Evan[^]*Premium/.test(document.querySelector('[data-voices]').textContent) && !!document.querySelector('[data-voice=\"p.m\"].on')"))
    E("PEARLS.audio.src = 'speech:%s:0'; PEARLS.audio.play()" % tid); pg.wait_for_timeout(1500)
    check("app voices: reading uses the app's voice through the two players", E("PEARLS.audio.neural && __av.says.length > 0 && __av.says[0].id === 'p.m'"), E("__av.says.slice(0, 2)"))
    E("PEARLS.audio.pause()")
    check("app voices: no page errors", not errs3, errs3[:3])
    # the website on a Mac is a computer, not a phone: Natural is recommended and worded for a Mac
    UA = {"mac": "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36",
          "android": "Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Mobile Safari/537.36"}
    for k, want, gpu in (("mac", "natural", True), ("android", "piper", False), ("mac", "piper", False)):
        cu = b.new_context(user_agent=UA[k])
        cu.add_init_script("Object.defineProperty(navigator, 'gpu', { value: %s, configurable: true })" % ("{}" if gpu else "undefined"))
        pg = cu.new_page(); pg.route("https://**", lambda r: r.abort())
        pg.goto(url); pg.wait_for_timeout(500)
        a = pg.evaluate("(() => { try { localStorage.removeItem('pearls.voiceRtf'); } catch {} return PEARLS.voiceAdvice(); })()")
        where = f"{k}{'' if gpu else ' without a graphics chip'}"
        check(f"website on {where}: recommends {want}, naming the device", a["rec"] == want and (("Mac" in a["why"] and "phone" not in a["why"]) if k == "mac" else "Android phone" in a["why"]), a)
        if k == "mac":
            pg.evaluate("PEARLS.state.prefs.voiceEngine = 'natural'; PEARLS.state.prefs.kokoroModel = 'compact'")
            pg.evaluate("(() => { const b = document.createElement('button'); b.dataset.act = 'voice'; document.querySelector('.view').appendChild(b); b.click(); })()"); pg.wait_for_timeout(300)
            qt = pg.evaluate("(document.querySelector('[data-qvoice]') || {}).textContent || ''")
            if gpu: check("the quick Voice dialog offers no Compact model, and Natural's download is the full 370 MB", "Compact" not in qt and "Download · 370 MB" in qt and "117" not in qt, qt[:400])
            if gpu:
                pg.evaluate("document.querySelector('[data-qch=\"piper\"]').click()"); pg.wait_for_timeout(300)
                qs = pg.evaluate("(document.querySelector('[data-qvoice] .qspeakers') || {}).textContent || ''")
                check("the quick Voice dialog names each engine's speaker, and Change opens that engine's speakers", "Speaker: Reuben (default)" in qt and "Joshua" in qs and "Leah" in qs and "Kristin" not in qs, (qt[:300], qs[:200]))
                sc = pg.evaluate("(() => { const q = document.querySelector('[data-qvoice] .qspeakers'); return q ? q.scrollHeight - q.clientHeight : -1; })()")
                check("every speaker shows in the speaker list itself, Leah last too, with no inner box to scroll", "Leah" in qs and 0 <= sc <= 1, (sc, qs[-120:]))
            else: check("without a graphics chip the quick Voice dialog says Light reads without pauses here", "Light reads without pauses" in qt and "Compact" not in qt, qt[:400])
            pg.evaluate("(() => { const q = document.querySelector('[data-qall]'); if (q) q.click(); })()"); pg.wait_for_timeout(400)
            et = pg.evaluate("(document.querySelector('[data-engines]') || {}).textContent || ''")
            if gpu: check("on a Mac the Natural row offers only the full model and names the Mac", "Compact" not in et and "370 MB" in et and "this Mac" in et and "this phone" not in et, et[:300])
            else: check("without a graphics chip Settings says Light is the better choice", "Light is the better choice" in et, et[:300])
        cu.close()
    # while the device voice reads and the reader never chose an engine, the playbar offers a better voice: it pulses a few
    # times, opens the quick Voice dialog with the suggested voice outlined and captioned, then stops pulsing; never under
    # reduced motion; the x hides it for good
    for still in (False, True):
        cv = b.new_context(viewport={"width": 390, "height": 844}, reduced_motion="reduce" if still else "no-preference")
        cv.add_init_script(APPLE); pg = cv.new_page(); pg.route("https://**", lambda r: r.abort()); E = pg.evaluate
        pg.goto(url); pg.wait_for_timeout(500)
        tid = E("PEARLS.TRACKS.find(t => PEARLS.listenLang(t) === 'tts' && (t.sections || 1) > 1).id")
        E("window.__have = []"); E(STUB); E("delete PEARLS.state.prefs.voiceEngine; localStorage.removeItem('pearls.voiceTip')")
        pg.goto(url + "#ch-" + tid); pg.wait_for_timeout(500); E("window.__have = []"); E(STUB)
        pg.click('[data-act="playch"]'); pg.wait_for_timeout(1200)
        cue = E("(() => { const c = document.querySelector('.mini .aipill'), l = document.querySelector('.mini .vtline'); return c ? [c.className, getComputedStyle(c).animationName, getComputedStyle(c).display, l ? l.innerText : ''] : null; })()")
        if not still:
            check("the device voice reading: the voice pill itself pulses, shown on a phone too, with a caption to install a better voice", cue and "vtcue" in cue[0] and "pulse" in cue[0] and cue[1] == "vtpulse" and cue[2] != "none" and "Install the Natural voice" in cue[3], cue)
            pg.click(".mini .vtline-go"); pg.wait_for_timeout(300)
            d = E("[(document.querySelector('[data-qvoice] .vtcap') || {}).textContent || '', (document.querySelector('[data-qvoice] .vtrow') || {}).className || '', (document.querySelector('[data-qvoice] .vtrow [data-qdl], [data-qvoice] .vtrow [data-qeng]') || {}).outerHTML || '', (document.querySelector('.mini .aipill') || {}).className || '']")
            check("the caption opens the quick Voice dialog with the suggested voice outlined and captioned, and the pill stops pulsing", "Sounds more natural" in d[0] and "pulse" in d[1] and "natural" in d[2] and "vtcue" in d[3] and "pulse" not in d[3], d)
            pg.keyboard.press("Escape"); pg.wait_for_timeout(200)
            E("document.querySelector('.mini .vtline-x').click()"); pg.wait_for_timeout(200)
            gone = E("[!!document.querySelector('.mini .vtline'), (document.querySelector('.mini .aipill') || {}).className || '']")
            E("PEARLS.state.prefs.voiceEngine = 'device'; localStorage.setItem('pearls.voiceTip', JSON.stringify({ never: true }))"); E("PEARLS.audio.pause()"); E("PEARLS.audio.play()"); pg.wait_for_timeout(300)
            chose = E("(document.querySelector('.mini .aipill') || {}).className || ''")
            check("the caption's x hides it for a month while the pill stays marked; a reader who once picked the device voice still sees the mark", not gone[0] and "vtcue" in gone[1] and "vtcue" in chose, (gone, chose))
            pg.reload(); pg.wait_for_timeout(800)
            paused = E("[PEARLS.audio.paused, (document.querySelector('.mini .aipill') || {}).className || '', !!document.querySelector('.mini .vtline')]")
            check("after a reload the paused player still marks the voice pill", paused[0] and "vtcue" in paused[1], paused)
            E("localStorage.removeItem('pearls.voiceCap'); delete PEARLS.state.prefs.voiceEngine; window.__have = ['natural']; window.__fail = true"); E(STUB)
            pg.click(".mini .mplay"); pg.wait_for_timeout(2000)
            fl = E("[PEARLS.engineChoice(), document.querySelector('.mini .aipill') && document.querySelector('.mini .aipill').textContent, PEARLS.audio.paused, (document.querySelector('.mini .aipill') || {}).className || '', (document.querySelector('.mini .vtline') || {}).innerText || '']")
            check("Natural on the device but failing: the device voice reads, the pill is marked and the caption offers to try Natural again", fl[0] == "natural" and "vtcue" in fl[3] and "didn't start" in fl[4], fl)
            ow = [E("PEARLS.onbVoiceWords(true)"), E("PEARLS.onbVoiceWords(false)")]
            check("the first-run offer names the voice, says it is AI, downloaded once, on this device, and Natural's graphics chip", "Reuben" in ow[0] and "Kokoro" in ow[0] and "AI voice" in ow[0] and "graphics chip" in ow[0] and "Joshua" in ow[1] and "Piper" in ow[1] and "download it once" in ow[1] and "made on this" not in ow[0] + ow[1], ow)
        else:
            check("under reduced motion the pill is marked but nothing moves", cue and "vtcue" in cue[0] and "pulse" not in cue[0] and cue[1] == "none", cue)
        cv.close()
    # Listen follows the reading language: a Portuguese reader on a chapter Har Bracha recorded in English
    cp = b.new_context(); pg = cp.new_page(); pg.route("https://**", lambda r: r.abort()); E = pg.evaluate; pg.on("pageerror", lambda e: errs.append(str(e)))
    pg.goto(url); pg.wait_for_timeout(500)
    E("PEARLS.setLang('pt')"); pg.wait_for_timeout(800)
    tid = E("PEARLS.TRACKS.find(t => (PH_AUDIO[t.id] || [])[1] && PH_XL.ch[t.id] && PH_XL.ch[t.id].pt).id")
    E("window.__have = ['piper']"); pg.goto(url + "#ch-" + tid); pg.wait_for_timeout(700); E("window.__have = ['piper']"); E(STUB)
    label = lambda: E("PEARLS_UI.en(document.querySelector('[data-act=playch] .plang'))")
    check("Listen names Portuguese where there is an English recording", "Português" in label() and "AI voice" in label(), label())
    pg.click('[data-act="playch"]'); pg.wait_for_timeout(500)
    check("with no Portuguese voice, Listen asks: download one, or hear English", E("!!document.querySelector('[data-xlask] [data-xlvdl]') && !!document.querySelector('.dialog [data-en]') && document.querySelector('.dialog [data-go]').hidden && PEARLS.audio.paused"))
    pg.click(".dialog [data-en]"); pg.wait_for_timeout(600)
    check("choosing English asks for the recording, and the button says English", E("PEARLS.listenLang(PEARLS.BYID['%s'])" % tid) == "en" and "Português" not in label(), (E("PEARLS.P.lang"), label()))
    E("PEARLS.VHAVE.set('p:pt_BR-faber-medium', true); PEARLS.state.prefs.listenEn = {}; PEARLS.setLang('pt')"); pg.wait_for_timeout(1200)
    got = E("[PEARLS.listenLang(PEARLS.BYID['%s']), PEARLS.audio.src, PEARLS.P.lang]" % tid)
    check("with a Portuguese voice on the device, it reads the Portuguese", got[0] == "tts" and got[1].endswith(":pt") and got[2] == "tts", got)
    E("PEARLS.audio.pause(); PEARLS.VHAVE.set('p:pt_BR-faber-medium', false); document.querySelectorAll('.scrim,.dialog').forEach(x => x.remove())")
    E("document.querySelector('.mini [data-act=toggle], [data-act=toggle]').click()"); pg.wait_for_timeout(500)
    check("Play on the player asks too, when the voice is gone", E("!!document.querySelector('[data-xlask]') && PEARLS.audio.paused"))
    E("PEARLS.VHAVE.set('p:pt_BR-faber-medium', true)"); pg.keyboard.press("Escape"); pg.wait_for_timeout(300)
    E("PEARLS.audio.pause(); PEARLS.state.prefs.pair = 'pt'; PEARLS.setLang('both', 'pt')"); pg.wait_for_timeout(500)
    check("Hebrew and Portuguese together: it reads the Portuguese", E("PEARLS.xlListen(PEARLS.BYID['%s'])" % tid) == "pt")
    E("PEARLS.setLang('pt')"); pg.wait_for_timeout(500); E("window.__fail = true"); pg.click('[data-act="playch"]'); pg.wait_for_timeout(1500)
    got = E("[PEARLS.audio.paused, PEARLS.audio.src, PEARLS.P.lang]")
    check("a Portuguese voice that fails stops; it never goes on in English or Hebrew", got[0] and got[1].endswith(":pt") and got[2] == "tts", got)
    # each voice has a name of its own, across every language and engine (Curió, 22 Dec 2026)
    src = open(os.path.join(os.path.dirname(os.path.abspath(__file__)), "www", "app.js"), encoding="utf-8").read()
    part = lambda a: src[src.index("const " + a):].split("};", 1)[0]
    vn = re.findall(r': "([^"·]+) · U[KS]"', part("KOKORO_VOICES")) + re.findall(r'name: "([^"]+)"', part("KOKORO_XL") + part("PIPER_VOICES"))
    fold = [unicodedata.normalize("NFD", v).encode("ascii", "ignore").decode().lower() for v in vn]
    check("no two voices share a name", len(vn) >= 26 and len(set(fold)) == len(fold), sorted(vn))
    # the quick voice switch on the player bar: only the voices on this device for the language being read, one tap each
    E("window.__fail = false; PEARLS.VHAVE.set('p:pt_BR-cadu-medium', true); PEARLS.renderMini()"); pg.click(".mini .mplay"); pg.wait_for_timeout(1200)
    names = lambda: E("[...document.querySelectorAll('[data-vswitch] b')].map(x => x.textContent)")
    pg.click(".mini .aipill"); pg.wait_for_timeout(300)
    check("the voice switch lists only the downloaded Portuguese voices", names() == ["Miguel", "David José"], names())
    pg.click("[data-vswitch] .opt:has-text('David José')"); pg.wait_for_timeout(800)
    got = E("[PEARLS.xlChoice('pt'), !!document.querySelector('[data-vswitch]'), document.querySelector('.mini .aipill').textContent]")
    check("one tap switches, closes the list and shows the new voice", got[0] == "pt_BR-cadu-medium" and not got[1] and "David José" in got[2], got)
    pg.click(".mini .aipill"); pg.wait_for_timeout(300); pg.click("[data-vswitch] ~ div [data-qall]"); pg.wait_for_timeout(300)
    check("Get more voices opens that language's list", E("!!document.querySelector('[data-xlask=pt] [data-xlvdl]')"))
    pg.keyboard.press("Escape"); pg.wait_for_timeout(200)
    E("location.hash = '#home'"); pg.wait_for_timeout(500); pg.click(".mini .mtext"); pg.wait_for_timeout(900)
    check("Open the text goes straight from the player to the chapter being read", E("location.hash") == "#ch-" + tid, E("location.hash"))
    cp.close()
    # each language's list recommends one voice for this device, and says what a Natural voice really takes
    for k, g, want in (("mac", True, {"pt": "pm_alex", "es": "em_alex", "fr": "fr_FR-mls-medium#1590"}), ("mac", False, {"pt": "pt_BR-faber-medium"}), ("android", True, {"pt": "pt_BR-faber-medium"})):
        cr = b.new_context(user_agent=UA[k]); cr.add_init_script("Object.defineProperty(navigator, 'gpu', { value: %s, configurable: true })" % ("{}" if g else "undefined"))
        pg = cr.new_page(); pg.route("https://**", lambda r: r.abort()); E = pg.evaluate; pg.goto(url); pg.wait_for_timeout(500)
        for l, v in want.items():
            E("PEARLS.setLang('%s')" % l); pg.wait_for_timeout(700)
            pg.goto(url + "#ch-02-01"); pg.wait_for_timeout(600); E("window.__have = []"); E(STUB)
            pg.click('[data-act="playch"]'); pg.wait_for_timeout(500)
            got = E("[...document.querySelectorAll('[data-xlask] .voicerow')].filter(r => r.querySelector('.recbadge')).map(r => [r.querySelector('[data-xlvdl]').dataset.xlvdl, r === document.querySelector('[data-xlask] .voicerow'), PEARLS_UI.en(r.querySelector('.recbadge')), r.innerText])")
            check(f"{l} on {k}{'' if g else ' without a graphics chip'}: one voice recommended, first in the list, naming the device", len(got) == 1 and got[0][0] == v and got[0][1] and ("Mac" if k == "mac" else "Android phone") in got[0][2], got)
            if v == "pm_alex":
                check("a Natural voice without its model says 370 MB, not 0.5", "370 MB" in got[0][3], got)
                pg.click('[data-xlvdl="pm_alex"]'); pg.wait_for_timeout(500)
                t = E("document.querySelector('[data-xlask]').innerText")
                check("with the model here, the list says the voices share a 370 MB model", "370 MB" in t and "0.5 MB" in t and "Samuel" in t, t)
            E("document.querySelectorAll('.scrim,.dialog').forEach(x => x.remove())")
        cr.close()
    # a Light voice's download runs apart from the engine that reads: it used to stop for good, at "0 MB", when
    # another voice was loaded or downloaded meanwhile (22 Dec 2026). The real store, over a local web server.
    srv = ThreadingHTTPServer(("127.0.0.1", 0), partial(Quiet, directory=os.path.join(here, "www")))
    threading.Thread(target=srv.serve_forever, daemon=True).start()
    cd = b.new_context(service_workers="block"); pg = cd.new_page(); E = pg.evaluate
    cd.add_init_script("""(() => { window.__asked = []; window.__held = []; const real = window.fetch.bind(window);
      window.fetch = (u, o) => { if (!String(u).startsWith('https://')) return real(u, o); __asked.push(String(u));
        const answer = () => new Response(new Uint8Array(1000));
        return String(u).endsWith('.onnx') ? new Promise(res => __held.push(() => res(answer()))) : Promise.resolve(answer()); }; })()""")
    pg.goto(f"http://127.0.0.1:{srv.server_address[1]}/index.html"); pg.wait_for_timeout(800)
    E("window.__done = []; const a = 'es_ES-davefx-medium', c = 'es_MX-ald-medium'; for (const v of [a, c]) PEARLS.NE.fetchPiper(v, () => {}).then(() => __done.push(v), e => __done.push(e.message)); 0")
    for _ in range(50):
        if E("__held.length") == 2: break
        pg.wait_for_timeout(100)
    E("PEARLS.NE.load('piper', { voice: 'fr_FR-siwis-medium' }).catch(() => {}); PEARLS.NE.stop(); __held.forEach(f => f())")
    pg.wait_for_timeout(1500)
    check("two Light voices download at once and finish although the reading engine was stopped", sorted(E("__done")) == ["es_ES-davefx-medium", "es_MX-ald-medium"], E("__done"))
    shared = [u for u in E("__asked") if u.endswith("piper_phonemize.data")]
    check("a file both voices need is fetched once", len(shared) == 1, shared)
    cd.close(); srv.shutdown()
    # Portuguese reaches the Light voices as the sounds they learned (pearls-pt-phonemes.js), other languages as text;
    # if the sounds can't be made, the voice reads the text rather than stopping
    cp = b.new_context(service_workers="block"); pg = cp.new_page(); pg.route("https://**", lambda r: r.abort())
    pg.add_init_script("""window.__said = []; window.__ptOk = true; const RW = window.Worker;
      window.Worker = function (u, o) { const pt = String(u).includes('pearls-pt-phonemes'); if (!pt && !String(u).includes('piper-worker')) return new RW(u, o);
        const w = { terminate() {}, postMessage: m => setTimeout(() => {
          if (pt) return w.onmessage({ data: __ptOk ? { id: m.id, ipa: '<' + m.voice + ':' + m.text + '>' } : { id: m.id, error: 'no eSpeak' } });
          if (m.type === 'load') return w.onmessage({ data: { type: 'ready', voice: m.voice, loadS: 0 } });
          __said.push([m.text, m.ipa]); w.onmessage({ data: { type: 'audio', id: m.id, samples: new Float32Array(100), rate: 22050, genS: 0.1 } }); }, 5) }; return w; };""")
    pg.goto(url); pg.wait_for_timeout(800)
    said = lambda t, v: pg.evaluate("([t, v]) => { PEARLS.VHAVE.set('p:' + v, true); return PEARLS.NE.say('piper', t, v, 1).then(() => __said[__said.length - 1], e => String(e)); }", [t, v])
    got = said("Ou seja", "pt_BR-jeff-medium"); check("a Brazilian voice is given sounds", got == ["<pt-br:Ou seja>", True], got)
    got = said("Ou seja", "pt_PT-tug\u00e3o-medium"); check("the voice from Portugal gets Portugal's", got == ["<pt:Ou seja>", True], got)
    got = said("Es decir", "es_ES-davefx-medium"); check("Spanish goes as text", got == ["Es decir", False], got)
    pg.evaluate("__ptOk = false"); got = said("Ou seja", "pt_BR-jeff-medium"); check("no sounds: the text is read instead", got == ["Ou seja", False], got)
    cp.close()
    b.close()
print(f"voice: {ok}/{n}")
