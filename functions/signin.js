// /signin sits behind Cloudflare Access (Google or an emailed code). Access only lets through emails on its policy;
// we check its signed token again and hand out the Pearls pass.
import { accessEmail, isAdmin, isTester, page } from "../webauth/auth.js";
import { accessPass } from "../webauth/sync.js";

export async function onRequestGet({ request, env }) {
  const email = await accessEmail(request, env);
  if (!email) return page("Pearls · sign in", `<h1><span class="dot"></span>Pearls</h1>
<p>The sign-in didn't come through. Please go back and try again.</p>`, 403);
  const admin = isAdmin(env, email);
  if (!admin && !(await isTester(env, email))) return page("Pearls · sign in", `<h1><span class="dot"></span>Pearls</h1>
<p>This email isn't on the list of testers yet. Ask whoever invited you to add it.</p>`, 403);
  return new Response(null, { status: 302, headers: { Location: "/", "Set-Cookie": await accessPass(env, email, !admin) } });
}
