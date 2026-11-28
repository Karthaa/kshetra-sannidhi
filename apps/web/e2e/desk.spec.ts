import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { expect, test } from "@playwright/test";
import { deskEn } from "../src/i18n/desk.en";
import { deskMl } from "../src/i18n/desk.ml";
import {
  ACCESS_COOKIE, NOTE_MAX, REFRESH_COOKIE, SESSION_HOURS, cookieOptions, createThrottle, isFresh, isOverdue,
  readClaims, readCredentials, readDecision, roleAtLeast,
} from "../src/lib/desk/rules";
import { STATIC_PATHS, sitemapEntries } from "../src/lib/seo";
import { locales, watchConsole } from "./helpers";

// The editor's desk: its rules, and everything that can be checked without a staff account.
// No test here signs in. Signing in needs a real account's password, and no password is
// kept anywhere a test could read it. What a signed-in person may read and change is
// enforced by the database and is checked there (db/dryrun and tests/rls.test.mjs).

const strings = { en: deskEn, ml: deskMl };
const SUB = "11111111-2222-4333-8444-555555555555";
const token = (payload: unknown) => ["header", Buffer.from(JSON.stringify(payload)).toString("base64url"), "signature"].join(".");

test.describe("the rules of the editor's desk", () => {
  test("what is typed at sign-in is checked for shape, and the password is passed on untouched", () => {
    expect(readCredentials("  Editor@Example.ORG ", " pass word ")).toEqual({ email: "editor@example.org", password: " pass word " });
    const refused: [unknown, unknown][] = [
      [undefined, "x"], ["a@b.co", undefined], ["not-an-address", "x"], ["a@b.co", ""], ["a@b.co", "x".repeat(1025)], [`${"a".repeat(250)}@b.co`, "x"], [{ $ne: "" }, "x"],
    ];
    for (const [email, password] of refused) expect(readCredentials(email, password)).toBeNull();
  });

  test("five wrong passwords stop further tries for fifteen minutes, for that address only", () => {
    const window = 15 * 60_000;
    const throttle = createThrottle(5, window);
    const start = 1_000_000;
    for (let i = 0; i < 4; i++) throttle.fail("a@example.invalid", start + i);
    expect(throttle.blocked("a@example.invalid", start + 10)).toBe(false);
    throttle.fail("a@example.invalid", start + 5);
    expect(throttle.blocked("a@example.invalid", start + 10)).toBe(true);
    expect(throttle.blocked("b@example.invalid", start + 10)).toBe(false);
    // Once the oldest failure is fifteen minutes old, a try is allowed again.
    expect(throttle.blocked("a@example.invalid", start + window + 1)).toBe(false);
    // A successful sign-in clears the count.
    throttle.fail("a@example.invalid", start + 6);
    expect(throttle.blocked("a@example.invalid", start + 10)).toBe(true);
    throttle.clear("a@example.invalid");
    expect(throttle.blocked("a@example.invalid", start + 10)).toBe(false);
  });

  test("the list of failed addresses cannot grow without limit", () => {
    const throttle = createThrottle(1, 60_000, 3);
    for (const key of ["a", "b", "c", "d"]) throttle.fail(key, 1000);
    // The oldest address was dropped to make room; the newest three are remembered.
    expect(["a", "b", "c", "d"].map((key) => throttle.blocked(key, 1001))).toEqual([false, true, true, true]);
  });

  test("a session token is read for its owner and its times, and anything malformed is refused", () => {
    expect(readClaims(token({ sub: SUB, exp: 2000, amr: [{ method: "password", timestamp: 1000 }] }))).toEqual({ sub: SUB, exp: 2000, signedInAt: 1000 });
    expect(readClaims(token({ sub: SUB, exp: 2000, amr: [{ method: "token_refresh", timestamp: 1500 }, { method: "password", timestamp: 1000 }] }))?.signedInAt).toBe(1000);
    expect(readClaims(token({ sub: SUB, exp: 2000, name: "പേര്" }))).toEqual({ sub: SUB, exp: 2000, signedInAt: null });
    const malformed = [undefined, null, "", "abc", "a.b", "a.%%%.c", token({ sub: "not-a-uuid", exp: 1 }), token({ sub: SUB }), token({ exp: 5 }), token("text"), token(null), "x".repeat(9000)];
    for (const bad of malformed) expect(readClaims(bad)).toBeNull();
  });

  test("a token is renewed a minute before it runs out, and a session ends twelve hours after sign-in", () => {
    const claims = { sub: SUB, exp: 2000, signedInAt: 1000 };
    expect(isFresh(claims, 1_900_000)).toBe(true); // 100 seconds left
    expect(isFresh(claims, 1_950_000)).toBe(false); // 50 seconds left
    expect(SESSION_HOURS).toBe(12);
    expect(isOverdue(claims, (1000 + 12 * 3600 - 1) * 1000)).toBe(false);
    expect(isOverdue(claims, (1000 + 12 * 3600 + 1) * 1000)).toBe(true);
    // A token that does not say when the password was typed is not ended early; its cookies still expire.
    expect(isOverdue({ ...claims, signedInAt: null }, 9e15)).toBe(false);
  });

  test("the session cookies are kept from scripts and are not sent from other sites", () => {
    expect(cookieOptions(true, 3600.7)).toEqual({ httpOnly: true, sameSite: "strict", secure: true, path: "/", maxAge: 3600 });
    expect(cookieOptions(false, -5)).toEqual({ httpOnly: true, sameSite: "strict", secure: false, path: "/", maxAge: 0 });
    expect(ACCESS_COOKIE).not.toBe(REFRESH_COOKIE);
  });

  test("a decision is checked before it reaches the database, and declining needs a reason", () => {
    expect(readDecision({ id: SUB, from: "new", status: "accepted", note: "  " })).toEqual({ ok: true, decision: { id: SUB, from: "new", status: "accepted", note: null } });
    expect(readDecision({ id: SUB.toUpperCase(), from: "triaged", status: "rejected", note: " No source could be found. " })).toEqual({
      ok: true,
      decision: { id: SUB, from: "triaged", status: "rejected", note: "No source could be found." },
    });
    expect(readDecision({ id: SUB, from: "new", status: "rejected", note: "" })).toEqual({ ok: false, problem: "note_required" });
    expect(readDecision({ id: SUB, from: "new", status: "rejected" })).toEqual({ ok: false, problem: "note_required" });
    expect(readDecision({ id: SUB, from: "new", status: "spam", note: "x".repeat(NOTE_MAX + 1) })).toEqual({ ok: false, problem: "note_long" });
    const malformed = [
      null, "x", [], {}, { id: "1", from: "new", status: "accepted" }, { id: SUB, from: "new", status: "published" }, { id: SUB, from: "verified", status: "new" },
      { id: SUB, from: "new", status: "accepted", note: 5 }, { id: SUB, from: "new", status: "accepted", note: { $ne: "" } }, { id: [SUB], from: "new", status: "accepted" },
    ];
    for (const bad of malformed) expect(readDecision(bad)).toEqual({ ok: false, problem: "invalid" });
  });

  test("a role includes the roles below it and none above", () => {
    expect(roleAtLeast("admin", "reviewer")).toBe(true);
    expect(roleAtLeast("reviewer", "reviewer")).toBe(true);
    expect(roleAtLeast("researcher", "reviewer")).toBe(false);
    expect(roleAtLeast("contributor", "researcher")).toBe(false);
  });

  test("the desk is never offered to search engines", () => {
    expect(STATIC_PATHS.filter((p) => p.includes("desk"))).toEqual([]);
    const urls = sitemapEntries({ preview: false, siteUrl: "https://example.test", sites: [{ slug: "a-temple" }], districts: [], deities: [], festivals: [] }).map((e) => e.url);
    expect(urls.length).toBeGreaterThan(0);
    expect(urls.filter((u) => u.includes("desk"))).toEqual([]);
  });
});

test.describe("the editor's desk, signed out", () => {
  for (const locale of locales) {
    const t = strings[locale];

    test(`${locale}: the desk opens on its sign-in form, tells search engines to stay away, and sets no cookie`, async ({ page, context }) => {
      const errors = watchConsole(page);
      await page.goto(`/${locale}/desk`);
      await expect(page.getByRole("heading", { level: 1 })).toHaveText(t.title);
      const form = page.getByRole("form", { name: t.signIn.title });
      await expect(form.getByRole("button", { name: t.signIn.submit })).toBeEnabled();
      await expect(form.getByLabel(t.signIn.email)).toHaveAttribute("autocomplete", "username");
      await expect(form.getByLabel(t.signIn.password)).toHaveAttribute("type", "password");
      await expect(form.getByLabel(t.signIn.password)).toHaveAttribute("autocomplete", "current-password");
      await expect(page.locator('meta[name="robots"]')).toHaveAttribute("content", "noindex, nofollow");
      // Nothing of the queue is on the page, and looking at the page starts no session.
      await expect(page.getByRole("heading", { name: t.queue.title })).toHaveCount(0);
      await expect(page.locator("main article")).toHaveCount(0);
      expect(await context.cookies()).toEqual([]);
      expect(errors).toEqual([]);
    });
  }

  test("no public page links to the desk", async ({ page }) => {
    for (const path of ["/en", "/ml", "/en/about", "/en/contribute", "/en/about/contact"]) {
      await page.goto(path);
      await expect(page.locator('a[href*="/desk"]'), path).toHaveCount(0);
    }
  });

  test("a wrong address and password get one answer that names neither, and no session is started", async ({ page, context, isMobile }) => {
    // This asks the real sign-in service about an address that cannot exist. Once per run is enough.
    test.skip(isMobile, "the same refusal is checked in the desktop browser");
    await page.goto("/en/desk");
    const form = page.getByRole("form", { name: deskEn.signIn.title });
    const address = `nobody-${Date.now()}@example.invalid`;
    await form.getByLabel(deskEn.signIn.email).fill(address);
    await form.getByLabel(deskEn.signIn.password).fill("not-a-real-password");
    await form.getByRole("button", { name: deskEn.signIn.submit }).click();
    await expect(form.getByRole("alert")).toHaveText(deskEn.signIn.errors.invalid);
    // The address stays for correcting; the password field is emptied.
    await expect(form.getByLabel(deskEn.signIn.email)).toHaveValue(address);
    await expect(form.getByLabel(deskEn.signIn.password)).toHaveValue("");
    await expect(page.getByRole("heading", { name: deskEn.queue.title })).toHaveCount(0);
    expect(await context.cookies()).toEqual([]);
  });
});

// The desk's actions are ordinary web requests that anyone can send. The build lists them,
// with the number each one is called by, so they can be sent here directly, as an outsider would.
const MANIFEST = path.join(__dirname, "..", ".next", "server", "server-reference-manifest.json");

function deskActions(): Record<string, string> | null {
  if (process.env.E2E_BASE_URL || !existsSync(MANIFEST)) return null;
  const listed = JSON.parse(readFileSync(MANIFEST, "utf8")).node as Record<string, { filename?: string; exportedName?: string }>;
  const found = Object.entries(listed).filter(([, action]) => action.filename?.endsWith("desk/actions.ts") && action.exportedName);
  return found.length ? Object.fromEntries(found.map(([id, action]) => [action.exportedName as string, id])) : null;
}

// An action's answer is one line of the reply. When an action also clears cookies, the reply
// carries the page again as well, so the answer is looked for exactly and never by a loose word.
const NOBODY = /(^|\n)[0-9a-f]+:\{"state":"signed_out"\}(\n|$)/;
const REFUSED = /(^|\n)[0-9a-f]+:\{"ok":false,"error":"signed_out"\}(\n|$)/;
/** A reference number, or any of the names a submission's private fields travel under. */
const LEAK = /KS-[0-9A-F]{5}-[0-9A-F]{5}|"(senderEmail|senderName|moderatorNote|handledByName|rightsConfirmed)"/;

test.describe("the desk's actions, called by an outsider", () => {
  const headers = (id: string) => ({ "Next-Action": id, "Content-Type": "text/plain;charset=UTF-8", Accept: "text/x-component" });
  const calls: [string, string, RegExp][] = [
    ["deskStatus", "[]", NOBODY],
    ["deskQueue", '["new"]', REFUSED],
    ["deskQueue", '["accepted"]', REFUSED],
    ["deskDecide", JSON.stringify([{ id: SUB, from: "new", status: "spam", note: "" }]), REFUSED],
    ["deskSignOut", "[]", NOBODY],
  ];

  test("without a session, every action answers 'signed out' and gives away nothing", async ({ request, isMobile }) => {
    test.skip(isMobile, "these are plain requests, so one run is enough");
    const ids = deskActions();
    test.skip(!ids, "the build's list of actions is not beside the tests, so they cannot be called directly");
    for (const [name, body, expected] of calls) {
      expect(ids![name], name).toBeTruthy();
      const answer = await request.post("/en/desk", { headers: headers(ids![name]), data: body });
      expect(answer.status(), name).toBe(200);
      const text = await answer.text();
      // Compared as true or false, so a failure never prints a whole page into the report.
      expect(expected.test(text), `${name} answers that nobody is signed in`).toBe(true);
      expect(LEAK.test(text), `${name} gives away nothing of a submission`).toBe(false);
    }
  });

  test("a made-up session cookie is refused and removed", async ({ playwright, baseURL, isMobile }) => {
    test.skip(isMobile, "these are plain requests, so one run is enough");
    const ids = deskActions();
    test.skip(!ids, "the build's list of actions is not beside the tests, so they cannot be called directly");
    // A token that is well formed and that nobody signed. The database is the one that says no.
    const forged = token({ sub: SUB, role: "authenticated", exp: Math.floor(Date.now() / 1000) + 3600, amr: [{ method: "password", timestamp: Math.floor(Date.now() / 1000) }] });
    const outsider = await playwright.request.newContext({ baseURL, extraHTTPHeaders: { Cookie: `${ACCESS_COOKIE}=${forged}` } });
    const answer = await outsider.post("/en/desk", { headers: headers(ids!.deskQueue), data: '["new"]' });
    expect(answer.status()).toBe(200);
    const text = await answer.text();
    expect(REFUSED.test(text), "the queue is refused").toBe(true);
    expect(LEAK.test(text), "nothing of a submission is given away").toBe(false);
    const cleared = answer.headersArray().filter((h) => h.name.toLowerCase() === "set-cookie").map((h) => h.value);
    expect(cleared.some((c) => c.startsWith(`${ACCESS_COOKIE}=;`) && /Max-Age=0/i.test(c))).toBe(true);
    await outsider.dispose();
  });

  test("a request sent from another site is refused before any action runs", async ({ request, isMobile }) => {
    test.skip(isMobile, "these are plain requests, so one run is enough");
    const ids = deskActions();
    test.skip(!ids, "the build's list of actions is not beside the tests, so they cannot be called directly");
    const answer = await request.post("/en/desk", { headers: { ...headers(ids!.deskQueue), Origin: "https://elsewhere.example" }, data: '["new"]' });
    expect(answer.ok()).toBe(false);
    const text = await answer.text();
    expect(REFUSED.test(text) || NOBODY.test(text), "no action ran").toBe(false);
    expect(LEAK.test(text), "nothing of a submission is given away").toBe(false);
  });
});
