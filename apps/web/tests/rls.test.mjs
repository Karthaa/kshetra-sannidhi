// Security-rule tests. They talk to the database exactly as an anonymous
// visitor would (publishable key, no sign-in) and check what that visitor can
// and cannot do. Point them at STAGING, never production:
//
//   npm run test:db
//
// One test stores a clearly marked submission; it runs only with KS_TEST_WRITE=1.
import assert from "node:assert/strict";
import { test } from "node:test";

const URL_ = process.env.NEXT_PUBLIC_SUPABASE_URL;
const KEY = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
if (!URL_ || !KEY) throw new Error("Set NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY (staging).");
if (KEY.startsWith("sb_secret_")) throw new Error("These tests must run with the publishable key only.");

async function rest(path, { method = "GET", body, prefer } = {}) {
  const res = await fetch(`${URL_}/rest/v1/${path}`, {
    method,
    headers: { apikey: KEY, "Content-Type": "application/json", ...(prefer ? { Prefer: prefer } : {}) },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const text = await res.text();
  let json = null;
  try { json = text ? JSON.parse(text) : null; } catch { /* not JSON */ }
  return { status: res.status, json, text };
}
const denied = (r) => r.status === 401 || r.status === 403 || r.status === 404;
const fakeId = "00000000-0000-4000-8000-000000000000";

test("reference data is readable: Kerala has its 14 districts", async () => {
  const r = await rest("districts?select=slug");
  assert.equal(r.status, 200);
  assert.equal(r.json.length, 14);
});

test("visitors see records, and none below the public stage", async () => {
  const settings = await rest("app_settings?select=key,value");
  const min = settings.json.find((s) => s.key === "public_min_record_status")?.value;
  const allowed = min === "source_supported" ? ["source_supported", "human_reviewed", "published"] : ["published"];
  const r = await rest("sacred_sites?select=slug,status,sensitivity");
  assert.equal(r.status, 200);
  for (const s of r.json) {
    assert.ok(allowed.includes(s.status), `${s.slug} is ${s.status}`);
    assert.equal(s.sensitivity, "public");
  }
});

test("leads (candidates) and records in research are invisible", async () => {
  for (const status of ["candidate", "in_research", "archived"]) {
    const r = await rest(`sacred_sites?select=id&status=eq.${status}`);
    assert.equal(r.status, 200);
    assert.deepEqual(r.json, [], status);
  }
});

test("only publishable statements are visible, and nothing is marked verified without a reviewer", async () => {
  for (const status of ["unverified", "rejected", "community_contributed"]) {
    const r = await rest(`claims?select=id&status=eq.${status}`);
    assert.deepEqual(r.json, [], status);
  }
  const verified = await rest("claims?select=id,reviewed_by&status=eq.verified");
  for (const c of verified.json) assert.ok(c.reviewed_by, "a verified statement must name its reviewer");
});

test("every visible statement has evidence from a visible source", async () => {
  const r = await rest("claims?select=id,status,claim_evidence(id,sources(id))&limit=2000");
  assert.equal(r.status, 200);
  assert.ok(r.json.length > 0, "expected some statements");
  for (const c of r.json) {
    assert.ok(c.claim_evidence.length > 0, `statement ${c.id} has no evidence`);
    assert.ok(c.claim_evidence.some((e) => e.sources), `statement ${c.id} has no visible source`);
  }
});

test("sources that were never opened stay private", async () => {
  const r = await rest("sources?select=id&is_public=eq.false");
  assert.deepEqual(r.json, []);
});

test("staff-only tables cannot be read", async () => {
  for (const table of ["audit_log", "site_research", "submissions", "profiles", "verification_reviews", "_deploy_inbox", "resource_notes", "resource_decisions"]) {
    const r = await rest(`${table}?select=*&limit=1`);
    assert.ok(denied(r) || (r.status === 200 && r.json.length === 0), `${table}: HTTP ${r.status} ${r.text.slice(0, 80)}`);
  }
});

test("visitors cannot create, change or delete records", async () => {
  const insertSite = await rest("sacred_sites", { method: "POST", body: { slug: "rls-test", site_type: "temple", district_id: 1 } });
  assert.ok(denied(insertSite), `insert site: HTTP ${insertSite.status}`);
  const insertClaim = await rest("claims", { method: "POST", body: { site_id: fakeId, claim_type: "history", statement: "x".repeat(20), status: "verified" } });
  assert.ok(denied(insertClaim), `insert claim: HTTP ${insertClaim.status}`);
  const insertSource = await rest("sources", { method: "POST", body: { title: "rls test" } });
  assert.ok(denied(insertSource), `insert source: HTTP ${insertSource.status}`);

  const before = await rest("sacred_sites?select=id,status&limit=1");
  const id = before.json[0].id;
  const update = await rest(`sacred_sites?id=eq.${id}`, { method: "PATCH", body: { status: "published" }, prefer: "return=representation" });
  assert.ok(denied(update) || (update.json ?? []).length === 0, `update: HTTP ${update.status}`);
  const del = await rest(`sacred_sites?id=eq.${id}`, { method: "DELETE", prefer: "return=representation" });
  assert.ok(denied(del) || (del.json ?? []).length === 0, `delete: HTTP ${del.status}`);
  const after = await rest(`sacred_sites?select=id,status&id=eq.${id}`);
  assert.deepEqual(after.json, [before.json[0]], "the record must be unchanged");
});

test("visitors cannot promote a statement to verified", async () => {
  const one = await rest("claims?select=id,status&limit=1");
  const id = one.json[0].id;
  const r = await rest(`claims?id=eq.${id}`, { method: "PATCH", body: { status: "verified" }, prefer: "return=representation" });
  assert.ok(denied(r) || (r.json ?? []).length === 0, `HTTP ${r.status}`);
  const again = await rest(`claims?select=id,status&id=eq.${id}`);
  assert.equal(again.json[0].status, one.json[0].status);
});

test("every photograph a visitor can see names its author, licence and source file", async () => {
  const r = await rest("media_assets?select=url,source_page_url,author,licence,moderation,alt_text");
  assert.equal(r.status, 200);
  const open = /^(CC0|Public domain|CC BY(-SA)? [1-4]\.0)$/;
  for (const m of r.json) {
    assert.ok(m.author && m.author.trim(), `author missing: ${m.url}`);
    assert.match(m.licence, open, `licence not on the open list: ${m.url}`);
    assert.match(m.url, /^https:\/\/upload\.wikimedia\.org\//, `not a Wikimedia Commons file: ${m.url}`);
    assert.match(m.source_page_url, /^https:\/\/commons\.wikimedia\.org\/wiki\/File:/, `no file page: ${m.url}`);
    assert.ok(m.alt_text && m.alt_text.trim(), `no description for screen readers: ${m.url}`);
    assert.notEqual(m.moderation, "rejected");
  }
  const cards = await rest("site_cards?select=slug,image_url,image_author,image_licence&image_url=not.is.null");
  for (const c of cards.json) assert.ok(c.image_author && c.image_licence, `card photo without credit: ${c.slug}`);
});

test("visitors cannot add, approve or remove a photograph", async () => {
  const site = (await rest("sacred_sites?select=id&limit=1")).json[0].id;
  const add = await rest("media_assets", { method: "POST", body: { site_id: site, url: "https://example.org/x.jpg", source_page_url: "https://example.org/x", author: "test", licence: "CC0" } });
  assert.ok(denied(add), `insert: HTTP ${add.status}`);
  const before = await rest("media_assets?select=id,moderation&limit=1");
  if (before.json.length) {
    const id = before.json[0].id;
    const approve = await rest(`media_assets?id=eq.${id}`, { method: "PATCH", body: { moderation: "approved" }, prefer: "return=representation" });
    assert.ok(denied(approve) || (approve.json ?? []).length === 0, `update: HTTP ${approve.status}`);
    const del = await rest(`media_assets?id=eq.${id}`, { method: "DELETE", prefer: "return=representation" });
    assert.ok(denied(del) || (del.json ?? []).length === 0, `delete: HTTP ${del.status}`);
    const after = await rest(`media_assets?select=id,moderation&id=eq.${id}`);
    assert.deepEqual(after.json, [before.json[0]], "the photograph must be unchanged");
  }
});

test("visitors cannot decide on a submission", async () => {
  for (const body of [{ status: "accepted" }, { moderator_note: "approved by a visitor" }]) {
    const r = await rest(`submissions?id=eq.${fakeId}`, { method: "PATCH", body, prefer: "return=representation" });
    assert.ok(denied(r) || (r.json ?? []).length === 0, `${Object.keys(body)[0]}: HTTP ${r.status}`);
  }
  // Aimed at every row at once, a careless rule would change them all. It must change none.
  const all = await rest("submissions?id=not.is.null", { method: "PATCH", body: { status: "spam" }, prefer: "return=representation" });
  assert.ok(denied(all) || (all.json ?? []).length === 0, `every row: HTTP ${all.status}`);
});

test("a visitor sees only outside resources an editor approved, on records the public can see", async () => {
  const r = await rest("external_resources?select=id,review_state,sensitivity,reviewed_by");
  assert.equal(r.status, 200);
  for (const row of r.json) {
    assert.equal(row.review_state, "approved", row.id);
    assert.equal(row.sensitivity, "public", row.id);
    assert.ok(row.reviewed_by, `${row.id} has no editor's name behind it`);
  }
  const visible = new Set(r.json.map((row) => row.id));
  const sites = new Set((await rest("sacred_sites?select=id")).json.map((row) => row.id));
  const links = await rest("site_resources?select=site_id,resource_id");
  assert.equal(links.status, 200);
  for (const link of links.json) {
    assert.ok(visible.has(link.resource_id), `a link shows a resource that is not visible: ${link.resource_id}`);
    assert.ok(sites.has(link.site_id), `a link shows a record that is not visible: ${link.site_id}`);
  }
  for (const id of visible) assert.ok(links.json.some((link) => link.resource_id === id), `${id} is visible without a visible record`);
});

test("visitors cannot add, link, approve or remove an outside resource", async () => {
  const add = await rest("external_resources", { method: "POST", body: { kind: "article", url: "https://example.invalid/rls-test", title: "Automated security test" } });
  assert.ok(denied(add), `add: HTTP ${add.status}`);
  const approved = await rest("external_resources", { method: "POST", body: { kind: "article", url: "https://example.invalid/rls-test-2", title: "Automated security test", review_state: "approved" } });
  assert.ok(denied(approved), `add as approved: HTTP ${approved.status}`);
  const link = await rest("site_resources", { method: "POST", body: { site_id: fakeId, resource_id: fakeId } });
  assert.ok(denied(link), `link: HTTP ${link.status}`);
  const decide = await rest("resource_decisions", { method: "POST", body: { resource_id: fakeId, decision: "approved", reason: "Automated security test", seen_by_editor: true } });
  assert.ok(denied(decide), `decide: HTTP ${decide.status}`);
  const note = await rest("resource_notes", { method: "POST", body: { resource_id: fakeId, research_notes: "Automated security test" } });
  assert.ok(denied(note), `note: HTTP ${note.status}`);
  // Both are aimed at every row at once.
  const state = await rest("external_resources?id=not.is.null", { method: "PATCH", body: { review_state: "approved" }, prefer: "return=representation" });
  assert.ok(denied(state) || (state.json ?? []).length === 0, `set state: HTTP ${state.status}`);
  const remove = await rest("external_resources?id=not.is.null", { method: "DELETE", prefer: "return=representation" });
  assert.ok(denied(remove) || (remove.json ?? []).length === 0, `remove: HTTP ${remove.status}`);
});

test("privileged functions are not callable", async () => {
  for (const [fn, args] of [
    ["_deploy_apply", { p_label: "x", p_sha256: "x" }], ["find_duplicate_candidates", {}], ["has_role", { min_role: "admin" }],
    ["can_edit_resource", { p_resource: fakeId }], ["apply_resource_decision", {}], ["check_resource_decision", {}], ["stamp_submission_handling", {}],
  ]) {
    const r = await rest(`rpc/${fn}`, { method: "POST", body: args });
    assert.ok(denied(r) || r.json === false, `${fn}: HTTP ${r.status} ${r.text.slice(0, 80)}`);
  }
});

test("a submission cannot arrive pre-approved or with moderator fields", async () => {
  const base = { kind: "other", message: "Automated security test. This row should never be stored." };
  for (const extra of [{ status: "accepted" }, { moderator_note: "approved" }, { handled_by: fakeId }, { submitted_by: fakeId }]) {
    const r = await rest("submissions", { method: "POST", body: { ...base, ...extra } });
    assert.ok(denied(r) || r.status === 400, `${Object.keys(extra)[0]}: HTTP ${r.status}`);
  }
  const tooShort = await rest("submissions", { method: "POST", body: { kind: "other", message: "short" } });
  assert.equal(tooShort.status, 400);
});

test("a visitor cannot choose a reference number or call the helpers behind it", async () => {
  const chosen = await rest("submissions", { method: "POST", body: { kind: "other", message: "Automated security test. This row should never be stored.", reference: "KS-AAAAA-AAAAA" } });
  assert.ok(denied(chosen) || chosen.status === 400, `reference: HTTP ${chosen.status}`);
  for (const fn of ["new_submission_reference", "guard_submission"]) {
    const r = await rest(`rpc/${fn}`, { method: "POST", body: {} });
    assert.ok(denied(r), `${fn}: HTTP ${r.status} ${r.text.slice(0, 80)}`);
  }
});

test("the contribution function refuses what the form would refuse, and stores nothing", async () => {
  const send = (body) => rest("rpc/submit_contribution", { method: "POST", body });
  const unknown = await send({ p_topic: "nonsense", p_message: "Automated security test. This row should never be stored." });
  assert.equal(unknown.status, 400, unknown.text.slice(0, 120));
  const noRights = await send({ p_topic: "image", p_message: "Automated security test. This row should never be stored." });
  assert.equal(noRights.status, 400, noRights.text.slice(0, 120));
  const tooShort = await send({ p_topic: "other", p_message: "short" });
  assert.equal(tooShort.status, 400, tooShort.text.slice(0, 120));
  const badEmail = await send({ p_topic: "other", p_message: "Automated security test. This row should never be stored.", p_submitter_email: "not-an-address" });
  assert.equal(badEmail.status, 400, badEmail.text.slice(0, 120));
});

test("a well-formed submission is accepted for moderation and gets a reference number", { skip: process.env.KS_TEST_WRITE !== "1" && "set KS_TEST_WRITE=1 to store one marked test row" }, async () => {
  const r = await rest("rpc/submit_contribution", {
    method: "POST",
    body: { p_topic: "other", p_message: "[automated test] Checking that the public contribution form can reach moderation. Safe to delete.", p_language_code: "en" },
  });
  assert.equal(r.status, 200, r.text.slice(0, 160));
  assert.match(r.json, /^KS-[0-9A-F]{5}-[0-9A-F]{5}$/);
  // The sender still cannot read it back, with or without the reference.
  const read = await rest(`submissions?reference=eq.${r.json}&select=id`);
  assert.ok(denied(read) || (Array.isArray(read.json) && read.json.length === 0), `read back: HTTP ${read.status}`);
});

test("search works in English and in Malayalam script", async () => {
  const en = await rest("rpc/search_sites", { method: "POST", body: { q: "temple" } });
  assert.equal(en.status, 200);
  assert.ok(en.json.length > 0);
  const ml = await rest("rpc/search_sites", { method: "POST", body: { q: "ക്ഷേത്രം" } });
  assert.equal(ml.status, 200);
  assert.ok(ml.json.length > 0, "expected at least one record with a Malayalam name");
  const none = await rest("rpc/search_sites", { method: "POST", body: { q: "zzzzqqqqxxxx" } });
  assert.deepEqual(none.json, []);
});

// The site tells readers that small spelling differences are usually matched. These are the cases that claim rests on.
// It is not a claim about typing Malayalam in Latin letters, which is not built.
test("search forgives common misspellings of English names", async () => {
  const cases = [
    ["Padmanabaswamy", /Padmanabhaswamy/], ["Vadakunathan", /Vadakkumnathan/], ["Chotanikara", /Chottanikkara/],
    ["Mannarshala", /Mannarasala/], ["Ambalapuzha", /Ambalapuzha/], ["bagavathi", /Bhagavathy/], ["padmanabha swami", /Padmanabhaswamy/],
  ];
  for (const [typed, expected] of cases) {
    const r = await rest("rpc/search_sites", { method: "POST", body: { q: typed } });
    assert.equal(r.status, 200);
    assert.ok(r.json.some((s) => expected.test(s.name_en)), `"${typed}" should find ${expected}`);
  }
});

test("coverage reports counts for all 14 districts without exposing leads", async () => {
  const r = await rest("rpc/research_coverage", { method: "POST", body: {} });
  assert.equal(r.status, 200);
  assert.equal(r.json.length, 14);
  for (const d of r.json) assert.deepEqual(Object.keys(d).filter((k) => /name$|slug$/.test(k) && k.includes("site")), []);
});
