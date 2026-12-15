/* Install Pearls on a phone's home screen (the web edition only).
   Until the app stores have it, the website itself installs as a web app. Home offers that once, on a phone, in a browser:
   on Android (Chrome, Samsung Internet) the browser's own one-tap prompt, kept from its beforeinstallprompt event; on an
   iPhone or iPad the three steps, since iOS has no prompt (Share, Add to Home Screen, Add).
   It is never offered in an installed app, inside the Android / Apple / Windows apps, or on a computer, and one tap on
   "Not now" (or the x) is remembered on the device (localStorage pearls:installNo) and is final.
   Words: English, Spanish, Portuguese, French and Hebrew, by the reading language ("both" and "side" read in English). Nothing is sent anywhere and nothing is counted. */
(() => {
const KEY = "pearls:installNo";
const S = {
  en: { h: "Install Pearls", p: "Open it like an app.", go: "Install", how: "Show me how", no: "Not now", close: "Close",
    ios: ["Tap Share", "in the toolbar.", "Choose Add to Home Screen.", "Tap Add."] },
  es: { h: "Instalar Pearls", p: "Ábrelo como una app.", go: "Instalar", how: "Cómo hacerlo", no: "Ahora no", close: "Cerrar",
    ios: ["Toca Compartir", "en la barra.", "Elige Añadir a pantalla de inicio.", "Toca Añadir."] },
  pt: { h: "Instalar o Pearls", p: "Abra-o como um app.", go: "Instalar", how: "Como fazer", no: "Agora não", close: "Fechar",
    ios: ["Toque em Compartilhar", "na barra.", "Escolha Adicionar à Tela de Início.", "Toque em Adicionar."] },
  fr: { h: "Installer Pearls", p: "Ouvrez-le comme une app.", go: "Installer", how: "Comment faire", no: "Plus tard", close: "Fermer",
    ios: ["Touchez Partager", "dans la barre.", "Choisissez Sur l’écran d’accueil.", "Touchez Ajouter."] },
  he: { h: "להתקין את Pearls", p: "פותחים אותו כמו אפליקציה.", go: "להתקין", how: "איך עושים את זה", no: "לא עכשיו", close: "סגירה",
    ios: ["לוחצים על שיתוף", "בסרגל הכלים.", "בוחרים ״הוסף למסך הבית״.", "לוחצים על ״הוסף״."] }
};
const ua = navigator.userAgent || "";
const ios = /iPhone|iPad|iPod/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1);
const android = /Android/.test(ua);
const inApp = () => !!(window.PearlsNative || window.PEARLS_SHELL || location.protocol === "pearls:" || location.host === "appassets.androidplatform.net" || /FBAN|FBAV|Instagram|Line\/|MicroMessenger|TikTok/.test(ua));
const installed = () => { try { return !!((window.matchMedia && (matchMedia("(display-mode: standalone)").matches || matchMedia("(display-mode: fullscreen)").matches)) || navigator.standalone); } catch { return false; } };
const touch = () => { try { return matchMedia("(pointer: coarse)").matches && !matchMedia("(hover: hover)").matches; } catch { return true; } };
let deferred = null, how = false, gone = false;
const dismissed = () => { try { return !!localStorage.getItem(KEY); } catch { return false; } };
const eligible = () => !gone && !inApp() && !installed() && (window.PEARLS_INSTALL_FORCE || touch());
const mode = () => ios ? "ios" : (android && deferred ? "android" : "");
const ICON = {   // flat line icons, 1.8 stroke like the rest of the app
  share: '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 15V4M8 8l4-4 4 4M6 11H5v9h14v-9h-1"/></svg>',
  add: '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="4" y="4" width="16" height="16" rx="3"/><path d="M12 8v8M8 12h8"/></svg>',
  x: '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18"/></svg>'
};
const strings = lang => S[lang] || S.en;
/* the card for Home; lang is the reading language ("both" and "side" read in English) */
function html(lang) {
  if (dismissed() || !eligible()) return "";
  const m = mode(); if (!m) return "";
  const s = strings(lang), rtl = lang === "he", at = rtl ? ' dir="rtl" lang="he"' : (S[lang] ? ` lang="${lang}"` : "");
  const no = `<button class="ins-x" data-act="installno" aria-label="${s.close}">${ICON.x}</button>`;
  if (m === "ios" && how) return `<section class="panel installcard open"${at}><div class="ins-b"><b>${s.h}</b>
    <ol class="ins-steps"><li>${ICON.share}<span>${s.ios[0]} ${s.ios[1]}</span></li><li>${ICON.add}<span>${s.ios[2]}</span></li><li><span class="ins-n">3</span><span>${s.ios[3]}</span></li></ol>
    <button class="ins-link" data-act="installno">${s.no}</button></div>${no}</section>`;
  return `<section class="panel installcard"${at}><div class="ins-b"><b>${s.h}</b><span class="note">${s.p}</span></div>
    <button class="ins-go" data-act="${m === "ios" ? "installhow" : "installgo"}">${m === "ios" ? s.how : s.go}</button>${no}</section>`;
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
window.PEARLS_INSTALL = { html, act, strings, mode, S, eligible };
})();
