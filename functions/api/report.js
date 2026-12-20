// /api/report: a reader sends "this passage needs work" (webauth/reports.js). No account is needed, because the apps
// are not always signed in: a ticket with a small proof of work, and limits per address and per day, keep bots out.
import { preflight } from "../../webauth/sync.js";
import { receive, ticket } from "../../webauth/reports.js";

export const onRequestOptions = preflight;
export const onRequestGet = ({ request, env }) => ticket(request, env);   // a ticket for one report (bots: see reports.js)

export async function onRequestPost({ request, env }) {
  return receive(request, env);   // no name or email is kept with a report (Curió, 11 Dec 2026)
}
