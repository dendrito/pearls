// /admin: add and remove testers, make and cancel invite links; /admin?view=reports: the reader reports inbox (webauth/reports.js).
// Behind Cloudflare Access, and only for ADMIN_EMAILS.
import { accessEmail, isAdmin, sign, esc, page, siteOf, csrfToken, csrfOk, emailCode, outKey, PASS_DAYS, testerKey, normEmail, looksLikeEmail } from "../../webauth/auth.js";
import { reportsGet, reportsPost, rstore } from "../../webauth/reports.js";
import { accessPass } from "../../webauth/sync.js";
const isReports = request => new URL(request.url).searchParams.get("view") === "reports";

const nice = t => new Date(t).toISOString().slice(0, 10);

async function list(env) {
  const out = [];
  let cursor;
  do {
    const r = await env.INVITES.list({ prefix: "inv:", cursor });
    for (const k of r.keys) { const v = await env.INVITES.get(k.name, { type: "json" }); if (v) out.push(v); }
    cursor = r.list_complete ? null : r.cursor;
  } while (cursor);
  return out.sort((a, b) => b.made - a.made);
}

async function testers(env) {
  const out = [];
  let cursor;
  do {
    const r = await env.INVITES.list({ prefix: "tst:", cursor });
    for (const k of r.keys) { const v = await env.INVITES.get(k.name, { type: "json" }); if (v && v.email) out.push({ ...v, key: k.name }); }
    cursor = r.list_complete ? null : r.cursor;
  } while (cursor);
  return out.sort((a, b) => a.email.localeCompare(b.email));
}

async function render(env, origin, email, made, flash) {
  const csrf = `<input type="hidden" name="csrf" value="${esc(await csrfToken(env, email))}">`;
  const rows = (await list(env)).map(v => `<tr><td><b>${esc(v.name)}</b><br>made ${nice(v.made)}, ends ${nice(v.exp)}<br>
opened ${v.used || 0}×${v.last ? ", last " + nice(v.last) : ""}</td>
<td><form method="post">${csrf}<input type="hidden" name="cancel" value="${esc(v.id)}"><button class="ghost">Cancel</button></form></td></tr>`).join("");
  const fresh = made ? `<p>Link for <b>${esc(made.name)}</b>. Send it to them; it works until ${nice(made.exp)}.</p>
<p><code>${esc(origin + "/i/" + made.token)}</code></p>` : "";
  const trows = (await testers(env)).map(t => `<tr><td><b>${esc(t.email)}</b><br>added ${nice(t.added)}</td>
<td><form method="post">${csrf}<input type="hidden" name="untest" value="${esc(t.key.slice(4))}"><button class="ghost">Remove</button></form></td></tr>`).join("");
  return page("Pearls · admin", `<h1><span class="dot"></span>Testers</h1>
<p>A tester types their email on the sign-in page, receives a one-time code by email and is in, with no site password. Testers can read Pearls; they cannot open this page or the reader reports.</p>
${flash ? `<p><b>${esc(flash)}</b></p>` : ""}
<form method="post">${csrf}<p><textarea name="testers" required rows="3" maxlength="4000" placeholder="Email addresses, one per line or separated by commas" style="font:inherit;width:100%;box-sizing:border-box;padding:9px 10px;border:1px solid var(--line);border-radius:8px;background:none;color:var(--ink)"></textarea></p>
<p><button>Add testers</button></p></form>
<table>${trows || "<tr><td>No testers yet.</td></tr>"}</table>
<p>To take someone off, press Remove. They are signed out on every device within about a minute.</p>
<h1 style="margin-top:40px"><span class="dot"></span>Invite links</h1>
<p>For someone who shouldn't type an email: a personal link. Anyone holding a link gets in, so send it to one person.</p>
${fresh}
<form method="post">${csrf}<p><input name="name" required maxlength="80" placeholder="Who is it for? (e.g. Daphna, Har Bracha)"></p>
<p><input name="days" type="number" min="1" max="365" value="30" style="width:7em"> days &nbsp;<button>Make a link</button></p></form>
<table>${rows || "<tr><td>No invite links yet.</td></tr>"}</table>
<h2 style="font-size:18px;margin-top:32px">Sign someone out</h2>
<p>For a tester, Remove above does it. This signs out anyone who signed in with an email code, on every device, within about a minute; a tester who is still on the list can sign in again.</p>
<form method="post">${csrf}<p><input name="signout" type="email" required maxlength="200" placeholder="Their email address"></p><p><button class="ghost">Sign them out</button></p></form>
<p><a href="/admin?view=reports">Reader reports</a> · <a href="/">Back to Pearls</a> · <a href="/signout">Sign out</a></p>`);
}

async function gate(request, env) {
  const email = await accessEmail(request, env);
  if (!isAdmin(env, email)) return { deny: page("Pearls · admin", `<h1><span class="dot"></span>Pearls</h1><p>This page is for Pearls' admin only.</p>`, 403) };
  if (!env.INVITES) return { deny: page("Pearls · admin", `<h1>Invite links</h1><p>Add a KV namespace binding called INVITES to the Pages project first.</p>`, 503) };
  return { email };
}

export async function onRequestGet({ request, env }) {
  const g = await gate(request, env); if (g.deny) return g.deny;
  if (isReports(request)) return rstore(env) ? reportsGet(request, env, g.email) : page("Pearls · reports", "<h1>Reader reports</h1><p>Add a KV binding first.</p>", 503);
  const res = await render(env, new URL(request.url).origin, g.email);
  res.headers.append("Set-Cookie", await accessPass(env, g.email));   // the admin can use the app too
  return res;
}

export async function onRequestPost({ request, env }) {
  const g = await gate(request, env); if (g.deny) return g.deny;
  const origin = new URL(request.url).origin;
  // A form post from elsewhere is refused three ways (S11): its Origin, the browser's Sec-Fetch-Site, and a form token.
  const o = request.headers.get("Origin"), sfs = request.headers.get("Sec-Fetch-Site");
  if ((o && o !== origin) || (sfs && sfs !== "same-origin" && sfs !== "none")) return new Response("Forbidden", { status: 403 });
  const f = await request.clone().formData().catch(() => null);
  if (!f || !await csrfOk(env, g.email, f.get("csrf"))) return new Response("This form is out of date. Go back, reload the page and try again.", { status: 403 });
  if (isReports(request)) return reportsPost(request, env, g.email);
  if (f.get("testers")) {
    const list = [...new Set(String(f.get("testers")).split(/[\s,;]+/).map(normEmail).filter(Boolean))];
    const good = list.filter(looksLikeEmail), bad = list.length - good.length;
    if (good.length > 100) return render(env, origin, g.email, null, "That is too many at once. Add up to 100 at a time.");
    for (const email of good) await env.INVITES.put(testerKey(await emailCode(email)), JSON.stringify({ email, added: Date.now() }));
    return render(env, origin, g.email, null, good.length
      ? `${good.length} tester${good.length > 1 ? "s" : ""} added.${bad ? ` ${bad} did not look like an email address and was skipped.` : ""}`
      : "None of that looked like an email address. Nothing was added.");
  }
  if (f.get("untest")) {
    await env.INVITES.delete(testerKey(String(f.get("untest")).replace(/[^0-9a-f]/g, "")));
    return render(env, origin, g.email, null, "Tester removed.");
  }
  if (f.get("signout")) {
    const who = String(f.get("signout")).trim().toLowerCase().slice(0, 200);
    await env.INVITES.put(outKey(await emailCode(who)), String(Date.now()), { expirationTtl: (PASS_DAYS + 1) * 86400 });
    return render(env, origin, g.email, null, `${who} is signed out. If they are still on the Access list, they can sign in again.`);
  }
  if (f.get("cancel")) {
    await env.INVITES.delete("inv:" + String(f.get("cancel")));
    return render(env, origin, g.email);
  }
  const name = String(f.get("name") || "").trim().slice(0, 80);
  const days = Math.min(365, Math.max(1, parseInt(f.get("days"), 10) || 30));
  if (!name) return render(env, origin, g.email);
  const id = crypto.randomUUID();
  const exp = Date.now() + days * 864e5;
  const rec = { id, name, made: Date.now(), exp, used: 0 };
  await env.INVITES.put("inv:" + id, JSON.stringify(rec), { expiration: Math.floor(exp / 1000) });
  const token = await sign(env.SESSION_SECRET, { k: "inv", id, site: siteOf(env), exp });
  return render(env, origin, g.email, { name, exp, token });
}
