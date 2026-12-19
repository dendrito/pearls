// Every request to the web edition passes here.
// The site is private again (8 Dec 2026) while Pearls meets the conditions Yeshivat Har Bracha set after the meeting:
// noindex on everything, and without a valid pass (see webauth/auth.js) only the sign-in routes answer.
// /admin has its own check as well. To open the site to everyone, set the plain variable SITE_PUBLIC to 1; it stays
// noindex until SITE_INDEX is set to 1 as well.
import { readPass, page } from "../webauth/auth.js";
import { passwordForm } from "./password.js";

// Version-stamped code and styles (index.html names them app.js?v=1a2b3c4d5e, written by tools/stamp_assets.py from the
// start of each file's SHA-256) may be kept by the browser for a year, so reopening Pearls on a slow phone doesn't ask
// about ~60 files one round trip each. The year is given only when the stamp matches the file served: a stamp left
// stale by a change that forgot to re-stamp is answered as before (no-cache), never kept. Har Bracha's text, the
// catalogue and the other "live reads" carry no stamp, so they are asked for every time as before.
const YEAR = "public, max-age=31536000, immutable";
async function stamped(request, res) {
  const u = new URL(request.url), v = u.searchParams.get("v");
  if (!v || request.method !== "GET" || res.status !== 200 || !/\.(js|css)$/.test(u.pathname) || u.pathname === "/edition.js") return res;
  const body = await res.arrayBuffer();
  const sum = new Uint8Array(await crypto.subtle.digest("SHA-256", body));
  const hex = Array.from(sum, b => b.toString(16).padStart(2, "0")).join("").slice(0, 10);
  const r = new Response(body, res);
  if (hex === v) r.headers.set("cache-control", YEAR);
  return r;
}

const OPEN = [/^\/privacy(\.html)?$/, /^\/signin$/, /^\/signout$/, /^\/password$/, /^\/admin(\/|$)/, /^\/i\/[^/]+$/,
  /^\/api\/(sync|link|claim|devices|report)$/];   // the sync API checks the pass or a device token itself (webauth/sync.js);
                                                   // /api/report takes reports from the apps too, with its own limits (webauth/reports.js)

export async function onRequest({ request, env, next }) {
  const path = new URL(request.url).pathname;
  let res;
  // Which edition this Pages project is (www/edition.js): the second site sets the plain variable PEARLS_EDITION=study.
  if (path === "/edition.js" && env.PEARLS_EDITION) {
    const r = new Response(`window.PEARLS_EDITION = ${JSON.stringify(String(env.PEARLS_EDITION))};\n`,
      { headers: { "content-type": "application/javascript; charset=utf-8", "cache-control": "no-cache" } });
    r.headers.set("X-Robots-Tag", "noindex, nofollow");
    return r;
  }
  // Sync is off (Curió, 13 Dec 2026) until readers can sync without sharing anything personal: its API answers 410
  // unless the plain variable SYNC_ON is set, so no app, old or new, sends progress to the server.
  if (/^\/api\/(sync|link|claim|devices)$/.test(path) && !env.SYNC_ON) {
    return new Response(JSON.stringify({ error: "Sync is switched off for now." }), { status: 410, headers: {
      "content-type": "application/json", "access-control-allow-origin": "*", "X-Robots-Tag": "noindex, nofollow" } });
  }
  // Search engines are asked to stay out as well (robots.txt), until SITE_INDEX is set.
  if (path === "/robots.txt" && !env.SITE_INDEX) {
    return new Response("User-agent: *\nDisallow: /\n", { headers: {
      "content-type": "text/plain; charset=utf-8", "cache-control": "no-cache", "X-Robots-Tag": "noindex, nofollow" } });
  }
  if (env.SITE_PUBLIC) {
    // Open to everyone. Search engines stay out until the plain variable SITE_INDEX is set too, so opening the site and
    // letting it be found are two separate decisions.
    if (env.SITE_INDEX) return stamped(request, await next());
    const r = await next();
    res = new Response(r.body, r);
  } else if (!env.SESSION_SECRET) {
    res = page("Pearls", `<h1><span class="dot"></span>Pearls</h1><p>This site isn't set up yet: the SESSION_SECRET setting is missing.</p>`, 503);
  } else if (OPEN.some(r => r.test(path)) || await readPass(request, env)) {
    const r = await next();
    res = new Response(r.body, r);
  } else {
    res = env.SITE_PASSWORD
      ? page("Pearls · sign in", passwordForm() + `<p style="font-size:14px">Invited another way? <a href="/signin" style="color:var(--ink)">Sign in with Google or email</a>. An invite link works as it always did: just open it.</p>`, 401)
      : page("Pearls · sign in", `<h1><span class="dot"></span>Pearls</h1>
<p>Pearls is private for now, while we finish a few things with Yeshivat Har Bracha.</p>
<p><a class="btn" href="/signin">Sign in with Google or email</a></p>
<p>Were you sent an invite link? Open it and you're in.</p>`, 401);
  }
  res.headers.set("X-Robots-Tag", "noindex, nofollow");
  return stamped(request, res);
}
