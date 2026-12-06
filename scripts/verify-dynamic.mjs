// End-to-end check of the dynamic QR API against a running deployment
// that is connected to a database.
//
//   BASE=http://localhost:3000 node scripts/verify-dynamic.mjs
//
// It creates a code, edits it, follows the redirect, checks authorization and
// input validation, then deletes the code again.
const BASE = process.env.BASE ?? "http://localhost:3000";
let failures = 0;
const check = (name, ok, detail = "") => {
  console.log(`${ok ? "✓" : "✗"} ${name}${!ok && detail ? ` — ${detail}` : ""}`);
  if (!ok) failures++;
};
const json = (body) => ({
  method: "POST",
  headers: { "Content-Type": "application/json" },
  body: JSON.stringify(body),
});

const status = await (await fetch(`${BASE}/api/dynamic/status`)).json();
check("backend reports configured", status.configured === true, JSON.stringify(status));

// Validation
for (const bad of [
  "javascript:alert(1)",
  "http://127.0.0.1/admin",
  "http://169.254.169.254/",
  "ftp://example.com",
  "https://user:pw@example.com",
  "http://localhost:3000",
]) {
  const r = await fetch(`${BASE}/api/dynamic`, json({ destination: bad }));
  check(`rejects ${bad}`, r.status === 422, String(r.status));
}
const noJson = await fetch(`${BASE}/api/dynamic`, { method: "POST", body: "destination=x" });
check("rejects non-JSON bodies", noJson.status === 400, String(noJson.status));

// Create
const created = await fetch(`${BASE}/api/dynamic`, json({ destination: "example.com/first", title: "Verify script" }));
const { link, token } = await created.json();
check("creates a code", created.status === 201 && /^[A-Za-z0-9]{8}$/.test(link?.slug ?? ""), String(created.status));
check("returns a management token", typeof token === "string" && token.length === 43);
check("normalises destination", link.destination === "https://example.com/first", link.destination);
check("does not leak token hash", !("token_hash" in link) && !("tokenHash" in link));

// Redirect
const r1 = await fetch(`${BASE}/r/${link.slug}`, { redirect: "manual" });
check(
  "redirects to destination",
  r1.status === 302 && r1.headers.get("location") === "https://example.com/first",
  `${r1.status} ${r1.headers.get("location")}`,
);
check("redirect is not cacheable", (r1.headers.get("cache-control") ?? "").includes("no-store"));

// Authorization
const auth = { Authorization: `Bearer ${token}` };
const wrong = await fetch(`${BASE}/api/dynamic/${link.slug}`, {
  headers: { Authorization: `Bearer ${"x".repeat(43)}` },
});
check("wrong token is rejected", wrong.status === 404, String(wrong.status));
const none = await fetch(`${BASE}/api/dynamic/${link.slug}`);
check("missing token is rejected", none.status === 404, String(none.status));
const hijack = await fetch(`${BASE}/api/dynamic/${link.slug}`, {
  method: "PATCH",
  headers: { "Content-Type": "application/json", Authorization: `Bearer ${"y".repeat(43)}` },
  body: JSON.stringify({ destination: "https://evil.example" }),
});
check("cannot edit without the token", hijack.status === 404, String(hijack.status));

// Read + edit
const got = await (await fetch(`${BASE}/api/dynamic/${link.slug}`, { headers: auth })).json();
check("owner can read stats", got.link.scanCount === 1, JSON.stringify(got.link));
const badEdit = await fetch(`${BASE}/api/dynamic/${link.slug}`, {
  method: "PATCH",
  headers: { "Content-Type": "application/json", ...auth },
  body: JSON.stringify({ destination: "javascript:alert(1)" }),
});
check("edit validates destination", badEdit.status === 422, String(badEdit.status));
const edit = await fetch(`${BASE}/api/dynamic/${link.slug}`, {
  method: "PATCH",
  headers: { "Content-Type": "application/json", ...auth },
  body: JSON.stringify({ destination: "https://example.org/second" }),
});
check("owner can change destination", edit.status === 200, String(edit.status));
const r2 = await fetch(`${BASE}/r/${link.slug}`, { redirect: "manual" });
check(
  "same code now redirects to new destination",
  r2.headers.get("location") === "https://example.org/second",
  r2.headers.get("location"),
);

// Pause
await fetch(`${BASE}/api/dynamic/${link.slug}`, {
  method: "PATCH",
  headers: { "Content-Type": "application/json", ...auth },
  body: JSON.stringify({ disabled: true }),
});
const r3 = await fetch(`${BASE}/r/${link.slug}`, { redirect: "manual" });
check(
  "paused code shows unavailable page",
  (r3.headers.get("location") ?? "").includes("/unavailable?reason=disabled"),
  r3.headers.get("location"),
);

// Resume
await fetch(`${BASE}/api/dynamic/${link.slug}`, {
  method: "PATCH",
  headers: { "Content-Type": "application/json", ...auth },
  body: JSON.stringify({ disabled: false }),
});
const resumed = await fetch(`${BASE}/r/${link.slug}`, { redirect: "manual" });
check("resumed code redirects again", resumed.headers.get("location") === "https://example.org/second");
const stats = await (await fetch(`${BASE}/api/dynamic/${link.slug}`, { headers: auth })).json();
check("scans are counted", stats.link.scanCount === 4, String(stats.link.scanCount));

// No way to list or enumerate codes
const list = await fetch(`${BASE}/api/dynamic`);
check("codes cannot be listed", list.status === 405 || list.status === 404, String(list.status));

// Unknown + malformed slugs
const r4 = await fetch(`${BASE}/r/zzzzzzzz`, { redirect: "manual" });
check("unknown slug shows unavailable page", (r4.headers.get("location") ?? "").includes("reason=missing"));
const r5 = await fetch(`${BASE}/r/${encodeURIComponent("../../etc")}`, { redirect: "manual" });
check("malformed slug is rejected", r5.status === 302 || r5.status === 404, String(r5.status));

// Delete
const del = await fetch(`${BASE}/api/dynamic/${link.slug}`, { method: "DELETE", headers: auth });
check("owner can delete", del.status === 204, String(del.status));
const r6 = await fetch(`${BASE}/r/${link.slug}`, { redirect: "manual" });
check("deleted code no longer redirects", (r6.headers.get("location") ?? "").includes("reason=missing"));

if (process.env.CHECK_RATE_LIMIT) {
  let limited = false;
  for (let i = 0; i < 25 && !limited; i++) {
    const r = await fetch(`${BASE}/api/dynamic`, json({ destination: `https://example.com/rl-${i}` }));
    limited = r.status === 429;
  }
  check("creation is rate limited", limited);
}

console.log(failures ? `\n${failures} check(s) failed` : "\nAll dynamic QR checks passed");
process.exit(failures ? 1 : 0);
