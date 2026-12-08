// /password: the one shared password. POST the password; a right one sets the same pass as the other sign-ins.
// Needs the SITE_PASSWORD secret. Wrong guesses are limited per network address when a KV namespace is bound.
import { passCookie, pwTag, sameSecret, page, esc } from "../webauth/auth.js";

const MAX_TRIES = 8, WINDOW = 3600;   // wrong passwords per address per hour

export const passwordForm = (msg = "") => `<h1><span class="dot"></span>Pearls</h1>
<p>Pearls is private for now, while we finish a few things with Yeshivat Har Bracha. Enter the password you were given.</p>
${msg ? `<p style="color:var(--ink)"><b>${esc(msg)}</b></p>` : ""}
<form method="post" action="/password"><p><input type="password" name="password" autocomplete="current-password" autofocus required aria-label="Password"></p>
<p><button type="submit">Open Pearls</button></p></form>`;

async function ipKey(request) {
  const ip = request.headers.get("CF-Connecting-IP") || "unknown";
  const day = Math.floor(Date.now() / 36e5);
  const h = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(ip + ":" + day));
  return "pwtry:" + Array.from(new Uint8Array(h)).slice(0, 8).map(b => b.toString(16).padStart(2, "0")).join("");
}

export async function onRequestPost({ request, env }) {
  if (!env.SESSION_SECRET || !env.SITE_PASSWORD) return page("Pearls", `<h1><span class="dot"></span>Pearls</h1><p>Password sign-in isn't switched on.</p>`, 404);
  const kv = env.INVITES, key = await ipKey(request);
  const tries = kv ? +(await kv.get(key) || 0) : 0;
  if (tries >= MAX_TRIES) return page("Pearls · sign in", passwordForm("Too many wrong tries. Please wait an hour and try again."), 429);
  let given = "";
  try { given = String((await request.formData()).get("password") || ""); } catch {}
  if (given && await sameSecret(env, given.trim(), env.SITE_PASSWORD.trim())) {
    return new Response(null, { status: 303, headers: { Location: "/", "Set-Cookie": await passCookie(env, { via: "password", pv: await pwTag(env), who: "password" }) } });
  }
  if (kv) await kv.put(key, String(tries + 1), { expirationTtl: WINDOW });
  return page("Pearls · sign in", passwordForm("That password isn't right."), 401);
}
export const onRequestGet = () => new Response(null, { status: 302, headers: { Location: "/" } });
