// /api/report: a reader sends "this passage needs work" (webauth/reports.js). No account is needed, because the apps
// are not always signed in: the limits there (per address, per day) and a hidden field keep bots out.
import { preflight } from "../../webauth/sync.js";
import { receive } from "../../webauth/reports.js";

export const onRequestOptions = preflight;

export async function onRequestPost({ request, env }) {
  return receive(request, env);   // no name or email is kept with a report (Curió, 11 Dec 2026)
}
