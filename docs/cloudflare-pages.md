# Web edition on Cloudflare Pages (pearls.pages.dev)

The web app is `www/`, as committed: no build step is needed. `functions/` holds two Pages Functions:

- `functions/proxy.js`: `/proxy?u=` fetches `https://ph.yhb.org.il/...` only (anything else is a 404). It is the web
  twin of the Android `AppServer` proxy and the Apple `pearls://` handler, because ph.yhb.org.il's CORS headers are
  malformed and a browser cannot read the Hebrew text directly. `www/index.html` switches it on for `*.pearls.pages.dev`.
- `functions/_middleware.js`: requires a sign-in (see below) and sends `X-Robots-Tag: noindex, nofollow` on every
  response. It was open to everyone for a few minutes on 8 Dec 2026 and is private again until Pearls meets the
  conditions Yeshivat Har Bracha set. To open the site, add the plain variable `SITE_PUBLIC` = `1`. It still sends
  noindex until you also add `SITE_INDEX` = `1`, so search engines only find it when you decide. `/privacy.html` is
  open even while the site is private, so the app stores can link to it.
- Sync is off (13 Dec 2026): `/api/sync`, `/api/link`, `/api/claim` and `/api/devices` answer 410 unless the plain
  variable `SYNC_ON` is set, and the app hides it unless `FEATURES.sync` is on. With both on, a reader without a pass
  gets 401 from sync, and Settings says sync is for invited readers instead of offering it. The app treats `pearls.pages.dev` and `pearlsph.com` as the same site.

## Cloudflare settings (Workers & Pages → Create → Pages → Connect to Git)

| Setting | Value |
|---|---|
| Repository | `dendrito/pearls` |
| Project name | `pearls` (gives `pearls.pages.dev`) |
| Production branch | `main` |
| Framework preset | None |
| Build command | *(empty)* |
| Build output directory | `www` |
| Root directory | *(empty, the repo root, so `functions/` is found)* |

Every push to `main` redeploys; other branches get preview URLs (`<branch>.pearls.pages.dev`).

## Sign-in (the site is private unless `SITE_PUBLIC` is set)

Without a pass, every page (the app, its files and the proxy) shows a sign-in page. There are three ways in, and all
give the same pass: a signed, HttpOnly cookie that lasts 90 days. The code is in `webauth/auth.js` and
`functions/{_middleware,signin,signout}.js`, `functions/i/[token].js` and `functions/admin/index.js`. Run
`WRANGLER=<path to wrangler> node test_webauth.mjs`, which must end "webauth: 23/23".

1. **Google or an emailed code.** This is Cloudflare Access on `/signin` and `/admin` only. Access lets in the emails on
   its policy, and `/signin` checks Access's signed token again before it sets the pass.
2. **Invite links.** The admin makes one per person on `/admin` (name and number of days) and sends it. Opening it
   sets the pass. Each link is stored in the KV namespace and can be cancelled on `/admin`, which also signs that
   person out within about a minute. Anyone holding a link gets in, so send each one to one person only.

3. **One shared password.** Add the Secret `SITE_PASSWORD` (Pages project → Settings → Variables and secrets →
   Production) and redeploy. The sign-in page then shows a password box first (`functions/password.js`); the right
   password sets the pass for 90 days on that device. Eight wrong tries an hour per network address are refused
   (needs the `INVITES` KV binding). Changing `SITE_PASSWORD` signs out everyone who got in with the old one; removing
   it brings back the Google/email page. Share it with a person, not in a public place.

### One-time setup

1. **Zero Trust → Settings → Authentication → Login methods:** add **Google**. One-time PIN is there already.
2. **Zero Trust → Access → Applications → Add → Self-hosted**, named "Pearls sign-in".
   - Domains: `pearls.pages.dev` with path `signin`, plus a second entry, `pearls.pages.dev` with path `admin`.
   - Login methods: Google and One-time PIN.
   - Policy "Pearls readers", action Allow, Include → **Everyone**. Access only proves that someone owns the email they type (it sends the one-time code); who is let in is decided by Pearls' own **Testers** list on /admin, and /admin itself answers only to `ADMIN_EMAILS`. (Before 20 Dec 2026 this policy listed emails; with a list, a tester would never receive a code.)
   - Once it is saved, copy the application's **Audience (AUD) tag** from its Overview.
3. **Workers & Pages → KV → Create**, a namespace named `pearls-invites`.
4. **Pages project → Settings**:
   - Bindings: add a KV namespace, variable name `INVITES`, pointing at `pearls-invites`.
   - Variables and secrets (Production):

     | Name | Value |
     |---|---|
     | `SESSION_SECRET` | a Secret: a long random string |
     | `ACCESS_TEAM` | your team name (the `xyz` in `xyz.cloudflareaccess.com`, shown under Zero Trust → Settings → Custom pages) |
     | `ACCESS_AUD` | the AUD tag from step 2 |
     | `ADMIN_EMAILS` | your email; separate several with commas |

   Then redeploy, which also makes the settings take effect.

**Adding people:** testers: /admin → *Testers*, paste their emails (one per line or separated by commas) and press *Add testers*; *Remove* takes one off (their pass stops within about a minute). A tester types their email on /signin, receives a one-time code and reads the site with no password. A tester is never an admin. For a person who shouldn't type an email, use an invite link on /admin.
**Signing one person out:** /admin → *Sign someone out*, with their email. Their pass stops working within a minute;
also take them off the "Pearls readers" policy, or they can sign in again. An invite link's pass ends when you cancel the link.
**Signing everyone out:** add a plain variable `PASS_SINCE` with today's date and time (e.g. `2026-12-20T10:00Z`) and
redeploy: every pass made before then stops working, and invite links keep working. Changing `SESSION_SECRET` does the
same and also cancels every invite link.
**Each site its own pass:** a pass names the site it was made on (`PEARLS_EDITION`: main, study, review, candidate), so a
pass from one site never opens another, even when they share a `SESSION_SECRET`. Still, give each Pages project its own
`SESSION_SECRET`: it is the one key that signs passes, invite links and form tokens.
Preview deployments have no `SESSION_SECRET` and answer "not set up", so they stay closed.


## Sync: pick up where you stopped on any device

Signing in is the sign-up: whoever can open pearls.pages.dev (Google, an email code or an invite link) has a sync
account, keyed by their email (or by the invite, for invite links). The code is `functions/api/*.js`,
`webauth/sync.js` and `www/pearls-sync-merge.js` (the merge rules, shared by the app and the server).

- **What syncs:** where you stopped reading (chapter and section) and listening (chapter, section, position, the
  queue), finished chapters, the study log, likes, Review / Study later lists, playlists, saved passages, the daily
  plan and settings. Text size, downloads and the Meldar study record stay on each device.
- **Browsers** on pearls.pages.dev sync on their own: the pass cookie says who you are.
- **The Android and Apple apps** link once: in a signed-in browser, Settings → Sync across devices → *Link the
  Android or Apple app* shows a code (10 minutes, one use); type it into the app's Settings. The app then holds its
  own device token. The browser's Settings lists linked apps and can unlink them; cancelling an invite link closes
  that person's apps too, and changing `SESSION_SECRET` closes every app.
- **Storage:** nothing new to set up. It uses the `INVITES` KV namespace that sign-in already has, under its own
  prefixes (`sync:`, `code:`, `dev:`). To keep it separate, create a KV namespace `pearls-sync` and bind it as `SYNC`;
  it is used instead when present (existing copies stay in `INVITES`, so bind it before people start syncing).
- **Limits:** KV's free plan allows 1,000 writes a day for the whole account. A device writes only when something
  changed: every few seconds after you stop, at most every 2 minutes while audio plays, and when the app goes to the
  background, so an hour of listening is about 30 writes. With more than a handful of daily readers, move to Workers
  Paid or to D1. KV copies can take up to a minute to reach other parts of the world, so a device on another continent
  may need a moment to see the latest place.
- **Tests:** `WRANGLER=… node test_sync.mjs` (merge rules plus the API; must end "sync: 30/30") and
  `WRANGLER=… node test_sync_app.mjs` (two browsers, one standing in for the app; must end "sync app: 15/15").

## Reader reports

Readers report a passage that needs work from the app, and send messages from Settings → Contact us. The inbox is
**/admin?view=reports** (the admin page links to it), behind the same Access sign-in as /admin. Code:
`functions/api/report.js`, `webauth/reports.js`; the whole loop, up to applying approved fixes, is in
`work/corrections/README.md`.

- **Storage:** reports are kept in their own KV namespace when one is bound as `REPORTS` (recommended: create
  `pearls-reports` and bind it under Settings → Bindings → KV namespace, variable name `REPORTS`), so a flood of reports
  can't use up the writes the invite links and the password limit need. Without it they fall back to `SYNC`, else
  `INVITES`, as before; reports kept there stay readable in the inbox after you add `REPORTS`. Keys: `rep:<id>` (a
  report) and `rq:<day>:<address hash>:<place>` (one per report, deleted after two days). `/api/report` is open without
  a sign-in, because the apps aren't always signed in.
- **Spam, checked by the server:** the app first asks `GET /api/report` for a ticket, waits 2.5 seconds and solves a
  small proof of work over the report's words; a report without a valid ticket from the same address is refused
  (older apps are told to update). A hidden form field still catches simple bots. At most 12 reports a day from one
  network address (stored only as a salted hash that changes daily) and 300 a day overall; change the overall ceiling
  with `REPORTS_PER_DAY`. The limits count before writing and again after taking a place, so reports sent all at once
  can't slip past together, but KV takes up to a minute to agree between Cloudflare's data centres, so they are best
  effort. Each report costs 2 KV writes and 2 lists. **On the free plan KV allows 1,000 writes and 1,000 lists a day for
  the whole account**, so for a hard limit add a rate-limiting rule as well: Cloudflare dashboard → the site's domain →
  Security → WAF → Rate limiting rules → *URI Path equals /api/report* and *Request Method equals POST*, 5 requests per
  10 seconds per IP, action Block (this needs the site on a custom domain, e.g. pearlsph.com; pearls.pages.dev itself
  can't have WAF rules).
- **Optional: approvals as GitHub issues.** Add a Secret `GITHUB_TOKEN`: a fine-grained token for dendrito/pearls
  only, with *Issues: Read and write*. Each approval then also becomes an issue labelled `reader-fix`, so "apply the
  approved reports" needs no downloaded file. Without it, use *Download the approved fixes* in the inbox.
  (`GITHUB_REPO` changes the repository.)
- **Test:** `WRANGLER=… NODE_PATH=$(npm root -g) node test_reports.mjs` (must end "reports: 53/53").

## When a merge to main doesn't deploy

The Deployments page should show a new row for each commit on main. If it keeps showing an old commit, Cloudflare has
lost access to the repository (the dashboard says "disconnected from Git account"). "Retry deployment" on an old row
only rebuilds that old commit, so it won't help. Instead, open github.com/settings/installations, click Configure next
to *Cloudflare Workers and Pages*, and make sure dendrito/pearls is in its repository list. Then push any commit to
main to start a build.

## The second site: pearls-study (word by word)

A second Pages project, **pearls-study**, deploys the same repository and the same `www/` (no build command, output
`www`). It differs only in its variables:

- `PEARLS_EDITION=study`: `functions/_middleware.js` answers `/edition.js` with it, which turns on word by word.
- `SITE_PASSWORD`, `SESSION_SECRET`, `ADMIN_EMAILS` (and the Access variables, if used) as on the main site, with its
  own password. The site stays private.
- KV `INVITES` can be the same namespace as the main site's; an optional `GLOSS` namespace keeps on-demand glosses.
- Optional `ANTHROPIC_API_KEY` (secret): lets `/api/gloss` write a section's glosses the first time it is opened, up to
  `GLOSS_PER_DAY` sections a day (default 300). Without it, only the glosses made by `tools/make_il.py` show. The
  ceiling is reserved before the model is asked and needs KV (`GLOSS` or `INVITES`): without KV nothing is asked. A
  section's glosses are kept under its words and its text, so a request with made-up text never changes what other
  readers see. Test: `node test_gloss.mjs` (must end "gloss: 7/7").

## Security headers

`functions/_middleware.js` adds `X-Content-Type-Options: nosniff`, `Referrer-Policy`, `X-Frame-Options: SAMEORIGIN`
and a `Permissions-Policy` (no camera, microphone, location, payment or USB) to every answer, and a content security
policy to every page: scripts only from the site itself and cdn.jsdelivr.net (the voices' engine), and the page's own
inline scripts by their hash, worked out as the page is served, so editing index.html needs no change here. Workers
(the voices) carry no policy of their own. The apps are served by their own shells and never see these headers. A
version-stamped file is kept for a year as `private` while the site needs a pass, `public` once `SITE_PUBLIC` is set.
`/proxy` sandboxes everything it fetches and hands over any type Pearls doesn't read as a download.

## Signed content updates for the apps

The apps run the content list they download (`content.js`, written by the weekly refresh) only when it carries a valid
signature (`window.PEARLS_CONTENT_SIG`, ECDSA P-256, checked in `www/content-apply.js`), and only files whose SHA-256 it
lists. Until the key exists the apps refuse every update and keep what they shipped with (they still work offline).
One-time setup, on the Mac:

1. `python3 tools/content_sign.py keygen` writes the public key into `www/content-apply.js` and prints the private key.
2. GitHub → dendrito/pearls → Settings → Secrets and variables → Actions → New repository secret
   `CONTENT_SIGNING_KEY`, with the printed private key (all of it, BEGIN and END lines included). Don't save it in a file.
3. Commit `www/content-apply.js`, then release the apps. The next weekly refresh signs `content.js`
   (`tools/weekly_refresh.py`); `python3 tools/content_sign.py verify www/content.js` checks it.

Test: `node test_content_sign.mjs` (must end "content sign: 9/9").
