/* Pearls on the web: the page that lets a browser install it as an app.
   It stores nothing. Har Bracha's text and audio are read live on the web; keeping them on a device is something only the
   Pearls apps do (their conditions: audio streams only on the web, Hebrew text saved in the apps). So there is no cache here,
   and a request goes to the network untouched. The one thing it adds: with no connection, opening Pearls shows a short note
   in place of the browser's error page. */
const NOTE = lang => ({
  en: ["Pearls needs a connection", "Reconnect and open Pearls again. To read offline, use the Pearls app."],
  es: ["Pearls necesita conexión", "Vuelve a conectarte y abre Pearls de nuevo. Para leer sin conexión, usa la app de Pearls."],
  pt: ["O Pearls precisa de conexão", "Reconecte e abra o Pearls de novo. Para ler offline, use o app do Pearls."],
  fr: ["Pearls a besoin d’une connexion", "Reconnectez-vous et rouvrez Pearls. Pour lire hors ligne, utilisez l’app Pearls."],
  he: ["Pearls צריך חיבור לאינטרנט", "מתחברים מחדש ופותחים שוב את Pearls. לקריאה בלי חיבור יש את האפליקציה של Pearls."]
}[lang] || null);
const page = () => {
  const l = (self.navigator.language || "en").slice(0, 2), n = NOTE(l) || NOTE("en"), rtl = l === "he";
  return new Response(`<!doctype html><html lang="${NOTE(l) ? l : "en"}"${rtl ? ' dir="rtl"' : ""}><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Pearls</title>
<body style="margin:0;min-height:100vh;display:grid;place-items:center;background:#12110F;color:#EFE7D8;font:17px/1.5 system-ui,sans-serif;text-align:center;padding:24px">
<div style="max-width:22em"><div style="width:64px;height:64px;border-radius:50%;background:#EFE7D8;margin:0 auto 20px"></div><h1 style="font-size:22px;margin:0 0 8px">${n[0]}</h1><p style="margin:0;color:#B9B2A4">${n[1]}</p></div>`,
    { headers: { "Content-Type": "text/html; charset=utf-8" } });
};
self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", e => e.waitUntil(self.clients.claim()));
self.addEventListener("fetch", e => {
  if (e.request.mode !== "navigate") return;   // everything else goes straight to the network
  e.respondWith(fetch(e.request).catch(page));
});
