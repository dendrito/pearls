// Shared by the web tests: put an email on the Testers list through /admin, as the admin does (adminJwt = the admin's Access token).
export async function addTester(base, adminJwt, email) {
  const h = { "Cf-Access-Jwt-Assertion": adminJwt, Origin: base };
  const csrf = (await (await fetch(base + "/admin", { headers: h })).text()).match(/name="csrf" value="([^"]+)"/)?.[1];
  const r = await fetch(base + "/admin", { method: "POST", headers: h, body: new URLSearchParams({ csrf, testers: email }) });
  if (r.status !== 200) throw new Error("could not add tester: " + r.status);
}
