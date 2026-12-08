// Every request to the web edition passes here.
// Yeshivat Har Bracha gave permission on 8 Dec 2026, so the site is public: every page answers, and it can be indexed.
// /admin keeps its own check (functions/admin/index.js: Cloudflare Access plus ADMIN_EMAILS), and the sync API checks
// the pass or a device token itself. To make the site private again, set the plain variable SITE_PRIVATE to 1:
// without a valid pass (see webauth/auth.js) only the sign-in routes answer, and everything is noindex.
import { readPass, page } from "../webauth/auth.js";
import { passwordForm } from "./password.js";

const OPEN = [/^\/signin$/, /^\/signout$/, /^\/password$/, /^\/admin(\/|$)/, /^\/i\/[^/]+$/,
  /^\/api\/(sync|link|claim|devices|report)$/];   // the sync API checks the pass or a device token itself (webauth/sync.js);
                                                   // /api/report takes reports from the apps too, with its own limits (webauth/reports.js)

export async function onRequest({ request, env, next }) {
  const path = new URL(request.url).pathname;
  let res;
  if (!env.SITE_PRIVATE) {
    return next();
  } else if (!env.SESSION_SECRET) {
    res = page("Pearls", `<h1><span class="dot"></span>Pearls</h1><p>This site isn't set up yet: the SESSION_SECRET setting is missing.</p>`, 503);
  } else if (OPEN.some(r => r.test(path)) || await readPass(request, env)) {
    const r = await next();
    res = new Response(r.body, r);
  } else {
    res = env.SITE_PASSWORD
      ? page("Pearls · sign in", passwordForm() + `<p style="font-size:14px">Invited another way? <a href="/signin" style="color:var(--ink)">Sign in with Google or email</a>. An invite link works as it always did: just open it.</p>`, 401)
      : page("Pearls · sign in", `<h1><span class="dot"></span>Pearls</h1>
<p>Pearls is private while we wait for permission from Yeshivat Har Bracha.</p>
<p><a class="btn" href="/signin">Sign in with Google or email</a></p>
<p>Were you sent an invite link? Open it and you're in.</p>`, 401);
  }
  res.headers.set("X-Robots-Tag", "noindex, nofollow");
  return res;
}
