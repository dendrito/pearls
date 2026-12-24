/* Install Pearls on a phone's home screen (the web edition only).
   Until the app stores have it, the website itself installs as a web app. Home offers that once, on a phone, in a browser:
   on Android (Chrome, Samsung Internet) the browser's own one-tap prompt, kept from its beforeinstallprompt event; on an
   iPhone or iPad the three steps, since iOS has no prompt (⋯ then Share, Add to Home Screen, Add: since iOS 26 Safari keeps
   Share under ⋯, and the tip covers older iPhones with Share in the toolbar). Firefox on Android: ⋮, Add to Home screen.
   It is never offered in an installed app, inside the Android / Apple / Windows apps, or on a computer, and one tap on
   "No thanks" (or the x) is remembered on the device (localStorage pearls:installNo) and is final.
   Words: English, Spanish, Portuguese, French and Hebrew, by the reading language ("both" and "side" read in English). Nothing is sent anywhere and nothing is counted. */
(() => {
const KEY = "pearls:installNo";
const S = {
  en: { h: "Install Pearls", p: "Open it like an app.", go: "Install", how: "Show me how", no: "No thanks", close: "Close",
    ff: ["Tap the ⋮ menu.", "Tap Add to Home screen."],
    ios: ["Tap ⋯, then Share.", "Choose Add to Home Screen.", "Tap Add."], iosC: ["Tap Share in the address bar.", "Scroll down and choose Add to Home Screen.", "Tap Add."],
    tip: "No ⋯ button? Tap Share in the toolbar.", tipC: "Not there? Tap Edit Actions and add it." },
  es: { h: "Instalar Pearls", p: "Ábrelo como una app.", go: "Instalar", how: "Cómo hacerlo", no: "No, gracias", close: "Cerrar",
    ff: ["Toca el menú ⋮.", "Toca Añadir a la pantalla de inicio."],
    ios: ["Toca ⋯ y luego Compartir.", "Elige Añadir a pantalla de inicio.", "Toca Añadir."], iosC: ["Toca Compartir en la barra de direcciones.", "Desplázate hacia abajo y elige Añadir a pantalla de inicio.", "Toca Añadir."],
    tip: "¿No ves ⋯? Toca Compartir en la barra de herramientas.", tipC: "¿No aparece? Toca Editar acciones y añádelo." },
  pt: { h: "Instalar o Pearls", p: "Abra-o como um app.", go: "Instalar", how: "Como fazer", no: "Não, obrigado", close: "Fechar",
    ff: ["Toque no menu ⋮.", "Toque em Adicionar à tela inicial."],
    ios: ["Toque em ⋯ e depois em Compartilhar.", "Escolha Adicionar à Tela de Início.", "Toque em Adicionar."], iosC: ["Toque em Compartilhar na barra de endereço.", "Role para baixo e escolha Adicionar à Tela de Início.", "Toque em Adicionar."],
    tip: "Não vê ⋯? Toque em Compartilhar na barra de ferramentas.", tipC: "Não aparece? Toque em Editar Ações e adicione." },
  fr: { h: "Installer Pearls", p: "Ouvrez-le comme une app.", go: "Installer", how: "Comment faire", no: "Non merci", close: "Fermer",
    ff: ["Touchez le menu ⋮.", "Touchez Ajouter à l’écran d’accueil."],
    ios: ["Touchez ⋯, puis Partager.", "Choisissez Sur l’écran d’accueil.", "Touchez Ajouter."], iosC: ["Touchez Partager dans la barre d’adresse.", "Faites défiler et choisissez Sur l’écran d’accueil.", "Touchez Ajouter."],
    tip: "Pas de bouton ⋯ ? Touchez Partager dans la barre d’outils.", tipC: "Introuvable ? Touchez Modifier les actions et ajoutez-le." },
  he: { h: "להתקין את Pearls", p: "פותחים אותו כמו אפליקציה.", go: "להתקין", how: "איך עושים את זה", no: "לא, תודה", close: "סגירה",
    ff: ["לוחצים על התפריט ⋮.", "לוחצים על ״הוספה למסך הבית״."],
    ios: ["לוחצים על ⋯ ואז על ״שיתוף״.", "בוחרים ״הוספה למסך הבית״.", "לוחצים על ״הוסף״."], iosC: ["לוחצים על שיתוף בשורת הכתובת.", "גוללים למטה ובוחרים ״הוספה למסך הבית״.", "לוחצים על ״הוסף״."],
    tip: "אין כפתור ⋯? לוחצים על ״שיתוף״ בסרגל הכלים.", tipC: "לא רואים? לוחצים על ״עריכת פעולות״ ומוסיפים אותו." }
};
/* the note at the foot of Home, for everyone the card above doesn't reach (Curió, 23 Dec 2026): heading, line, link */
const SOON = {
  en: ["The iPhone and Android apps are coming soon.", "Until then, Pearls works in your phone’s browser.", "How to put Pearls on your phone"],
  es: ["Las apps para iPhone y Android llegarán pronto.", "Mientras tanto, Pearls funciona en el navegador del móvil.", "Cómo poner Pearls en el móvil"],
  pt: ["Os apps para iPhone e Android chegam em breve.", "Enquanto isso, o Pearls funciona no navegador do celular.", "Como colocar o Pearls no celular"],
  fr: ["Les apps pour iPhone et Android arrivent bientôt.", "En attendant, Pearls fonctionne dans le navigateur de votre téléphone.", "Comment mettre Pearls sur votre téléphone"],
  he: ["האפליקציות לאייפון ולאנדרואיד יגיעו בקרוב.", "בינתיים אפשר להשתמש ב־Pearls בדפדפן של הטלפון.", "איך מוסיפים את Pearls לטלפון"]
};
const ua = navigator.userAgent || "";
const ios = /iPhone|iPad|iPod/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1);
const android = /Android/.test(ua);
const chromeIos = ios && !/Version\//.test(ua);   // every iPhone browser but Safari keeps Share in the address bar (iOS 16.4 let them all add to the Home Screen)
const firefoxAndroid = android && /Firefox|Fennec/.test(ua);   // no install prompt event there: the menu has Install
const native = () => !!(window.PearlsNative || window.PEARLS_SHELL || location.protocol === "pearls:" || location.host === "appassets.androidplatform.net");
const inApp = () => !!(native() || /FBAN|FBAV|Instagram|Line\/|MicroMessenger|TikTok/.test(ua));
const installed = () => { try { return !!((window.matchMedia && (matchMedia("(display-mode: standalone)").matches || matchMedia("(display-mode: fullscreen)").matches)) || navigator.standalone); } catch { return false; } };
const touch = () => { try { return matchMedia("(pointer: coarse)").matches && !matchMedia("(hover: hover)").matches; } catch { return true; } };
let deferred = null, how = false, gone = false;
const dismissed = () => { try { return !!localStorage.getItem(KEY); } catch { return false; } };
const eligible = () => !gone && !inApp() && !installed() && (window.PEARLS_INSTALL_FORCE || touch());
const mode = () => ios ? "ios" : (android && deferred ? "android" : (firefoxAndroid ? "ff" : ""));
const ICON = {   // flat line icons, 1.8 stroke like the rest of the app
  share: '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 15V4M8 8l4-4 4 4M6 11H5v9h14v-9h-1"/></svg>',
  add: '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="4" y="4" width="16" height="16" rx="3"/><path d="M12 8v8M8 12h8"/></svg>',
  x: '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18"/></svg>'
};
/* Flat pictures of each step, drawn from lines so they follow the skin; no words in them, so they need no translation. */
const FA = 'class="ins-fig" viewBox="0 0 160 64" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"';
const HI = 'stroke="var(--pearl)" stroke-width="2.4"';
const FIG = {
  share: c => c
    ? `<svg ${FA.replace('0 0 160 64','0 2 160 40')}><rect x="6" y="8" width="148" height="26" rx="13"/><path d="M22 21h60" opacity=".5"/><g ${HI}><circle cx="132" cy="21" r="13"/></g><path d="M132 26v-10M128 19l4-4 4 4M129 22h-1v6h8v-6h-1"/></svg>`
    : `<svg ${FA.replace('0 0 160 64','0 26 160 36')}><path d="M20 44l-5 0M18 41l-3 3 3 3" opacity=".5"/><rect x="30" y="31" width="88" height="26" rx="13" opacity=".5"/><g ${HI}><circle cx="138" cy="44" r="13"/></g><g fill="currentColor" stroke="none"><circle cx="132" cy="44" r="1.8"/><circle cx="138" cy="44" r="1.8"/><circle cx="144" cy="44" r="1.8"/></g></svg>`,
  add: () => `<svg ${FA}><rect x="30" y="4" width="100" height="56" rx="10"/><path d="M44 16h72M44 48h72" opacity=".5"/><g ${HI}><rect x="38" y="25" width="84" height="16" rx="5"/></g><rect x="44" y="28" width="10" height="10" rx="2"/><path d="M49 30v6M46 33h6M62 33h46" /></svg>`,
  ok: () => `<svg ${FA}><rect x="30" y="4" width="100" height="56" rx="10"/><path d="M40 20h24M44 38h72M44 48h50" opacity=".5"/><g ${HI}><rect x="92" y="12" width="30" height="16" rx="8"/></g><path d="M101 20h12"/></svg>`
};
const strings = lang => S[lang] || S.en;
/* the card for Home; lang is the reading language ("both" and "side" read in English) */
function html(lang) {
  if (dismissed() || !eligible()) return "";
  const m = mode(); if (!m) return "";
  const s = strings(lang), rtl = lang === "he", at = rtl ? ' dir="rtl" lang="he"' : (S[lang] ? ` lang="${lang}"` : "");
  const no = `<button class="ins-x" data-act="installno" aria-label="${s.no}">${ICON.x}</button>`;
  if (m === "ff" && how) return `<section class="panel installcard open"${at}><div class="ins-b"><b>${s.h}</b>
    <ol class="ins-steps">${s.ff.map((x, i) => `<li><span class="ins-n">${i + 1}</span><span class="ins-t">${x}</span></li>`).join("")}</ol>
    <button class="ins-link" data-act="installno">${s.no}</button></div>${no}</section>`;
  if (m === "ios" && how) { const t = chromeIos ? s.iosC : s.ios, f = [FIG.share(chromeIos), FIG.add(), FIG.ok()];
    return `<section class="panel installcard open"${at}><div class="ins-b"><b>${s.h}</b>
    <ol class="ins-steps">${t.map((x, i) => `<li><span class="ins-n">${i + 1}</span><span class="ins-t">${x}</span>${f[i]}</li>`).join("")}</ol>
    <span class="note">${chromeIos ? s.tipC : s.tip}</span>
    <button class="ins-link" data-act="installno">${s.no}</button></div>${no}</section>`; }
  return `<section class="panel installcard"${at}><div class="ins-b"><b>${s.h}</b><span class="note">${s.p}</span></div>
    <button class="ins-go${pulse()}" data-act="${m === "android" ? "installgo" : "installhow"}">${m === "android" ? s.go : s.how}</button>${no}<span class="note ins-soon">${(SOON[lang] || SOON.en)[0]}</span></section>`;
}
/* the Install button pulses once, the first time the card is drawn after Pearls opens (Curió, 18 Dec 2026), so it is
   noticed; never again in that visit, and not at all under reduced motion or the Calm skin (app.css) */
let pulsed = false;
function pulse() { if (pulsed) return ""; pulsed = true; return " pulse"; }
/* the apps are coming soon: on the website only, and not while the card above says it. Opened from the home screen, only the first line. */
function soon(lang) {
  if (native() || (!dismissed() && eligible() && mode())) return "";
  const l = SOON[lang] ? lang : "en", w = SOON[l], b = `<b>${w[0]}</b>`;
  if (installed()) return `<p class="betacard appsoon" data-noui lang="${l}"${l === "he" ? ' dir="rtl"' : ""}>${b}</p>`;
  return `<a class="betacard appsoon" data-noui lang="${l}"${l === "he" ? ' dir="rtl"' : ""} href="/read/${l}/peninei-halakha-app/">${b} ${w[1]} <u>${w[2]}</u></a>`;
}
/* returns true when the tap was ours and Home should be drawn again */
async function act(a) {
  if (a === "installhow") { how = true; return true; }
  if (a === "installno") { try { localStorage.setItem(KEY, String(Date.now())); } catch {} how = false; return true; }
  if (a === "installgo" && deferred) {
    const e = deferred; deferred = null;
    try { e.prompt(); const r = await e.userChoice; if (r && r.outcome === "accepted") gone = true; else try { localStorage.setItem(KEY, String(Date.now())); } catch {} } catch {}
    return true;
  }
  return false;
}
window.addEventListener("beforeinstallprompt", e => { e.preventDefault(); deferred = e; window.dispatchEvent(new Event("pearls:install")); });
window.addEventListener("appinstalled", () => { gone = true; deferred = null; window.dispatchEvent(new Event("pearls:install")); });
/* A service worker is what lets the browser treat the site as an installable app. It caches nothing (sw.js): Har Bracha's
   text and audio stay a live read on the web, and only the Pearls apps keep anything on the device. Web edition only. */
const WEB = /(^|\.)(pearls(-[a-z]+)?\.pages\.dev|pearlsph\.com)$/.test(location.hostname) || window.PEARLS_SW_FORCE;
if (WEB && "serviceWorker" in navigator && !inApp()) addEventListener("load", () => { navigator.serviceWorker.register("sw.js").catch(() => {}); });
window.PEARLS_INSTALL = { native, html, soon, act, strings, mode, S, eligible };
})();
