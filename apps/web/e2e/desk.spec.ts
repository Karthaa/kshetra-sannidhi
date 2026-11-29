import { createHash } from "node:crypto";
import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { expect, test, type APIRequestContext } from "@playwright/test";
import { deskEn } from "../src/i18n/desk.en";
import { deskMl } from "../src/i18n/desk.ml";
import {
  ACCESS_COOKIE, NOTE_MAX, PKCE_COOKIE, PKCE_MINUTES, REFRESH_COOKIE, SESSION_HOURS, cookieOptions, createThrottle, isFresh, isOverdue,
  REASON_MAX, detectProvider, isVerifier, readDuration, readNewResource, readPublished, readRecordQuery, pkceCookieOptions, readClaims, readClaimsSupport, readCredentials, readDecision, readGoogleReturn, readResourceDecision,
  readSignInOptions, roleAtLeast,
  type SignInOptions,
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

  test("coming back from Google, only a well-formed one-time code is taken, and any refusal is told apart from an outage", () => {
    expect(readGoogleReturn("")).toBeNull();
    expect(readGoogleReturn("?lang=en")).toBeNull();
    expect(readGoogleReturn("?code=8f14e45f-ceea-467f-a0e6-1d7c0f0c2a51")).toEqual({ kind: "code", code: "8f14e45f-ceea-467f-a0e6-1d7c0f0c2a51" });
    expect(readGoogleReturn("?error=access_denied&error_code=signup_disabled&error_description=Signups+not+allowed")).toEqual({ kind: "refused" });
    expect(readGoogleReturn("?error=server_error")).toEqual({ kind: "failed" });
    // An error wins over a code sent alongside it, and a code of the wrong shape is refused, not passed on.
    expect(readGoogleReturn("?code=8f14e45f-ceea-467f&error=access_denied")).toEqual({ kind: "refused" });
    for (const bad of ["?code=", "?code=short", "?code=has%20space", `?code=${"a".repeat(513)}`, "?code=%3Cscript%3E"]) expect(readGoogleReturn(bad)).toEqual({ kind: "refused" });
  });

  test("the secret a Google sign-in leaves in the browser has the method's shape and lives ten minutes", () => {
    expect(isVerifier("a".repeat(43))).toBe(true);
    expect(isVerifier("A-b_c.d~".repeat(16))).toBe(true);
    for (const bad of [undefined, null, 5, "a".repeat(42), "a".repeat(129), `${"a".repeat(42)} `, `${"a".repeat(42)}=`]) expect(isVerifier(bad)).toBe(false);
    expect(PKCE_MINUTES).toBe(10);
    // It must come back on the visit from Google, so it is "lax", and it is still kept from scripts.
    expect(pkceCookieOptions(true, 600)).toEqual({ httpOnly: true, sameSite: "lax", secure: true, path: "/", maxAge: 600 });
    expect(PKCE_COOKIE).not.toBe(ACCESS_COOKIE);
  });

  test("only the ways of signing in that the sign-in service plainly switches on are offered", () => {
    expect(readSignInOptions({ external: { google: true, email: false, phone: true } })).toEqual({ google: true, password: false });
    expect(readSignInOptions({ external: { email: true } })).toEqual({ google: false, password: true });
    expect(readSignInOptions({ external: { google: "true", email: 1 } })).toEqual({ google: false, password: false });
    for (const bad of [null, "x", {}, { external: null }, { external: "google" }]) expect(readSignInOptions(bad)).toBeNull();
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

  test("a decision on an outside resource always needs a reason, and approval needs the editor to have seen it", () => {
    const base = { id: SUB, from: "pending", decision: "on_hold", reason: " Date to be checked. ", seen: false };
    expect(readResourceDecision(base)).toEqual({ ok: true, decision: { id: SUB, from: "pending", decision: "on_hold", reason: "Date to be checked.", seen: false } });
    expect(readResourceDecision({ ...base, reason: "  " })).toEqual({ ok: false, problem: "reason_required" });
    expect(readResourceDecision({ ...base, reason: "ok" })).toEqual({ ok: false, problem: "reason_required" });
    expect(readResourceDecision({ ...base, reason: "x".repeat(REASON_MAX + 1) })).toEqual({ ok: false, problem: "reason_long" });
    expect(readResourceDecision({ ...base, decision: "approved" })).toEqual({ ok: false, problem: "needs_viewing" });
    expect(readResourceDecision({ ...base, decision: "approved", seen: true })).toMatchObject({ ok: true });
    // Sending a resource back to the queue is a decision too, and needs a reason like any other.
    expect(readResourceDecision({ ...base, from: "on_hold", decision: "pending" })).toMatchObject({ ok: true });
    expect(readResourceDecision({ ...base, decision: "pending" })).toEqual({ ok: false, problem: "same" });
    const malformed = [
      null, "x", {}, { ...base, id: "1" }, { ...base, from: "verified" }, { ...base, decision: "published" }, { ...base, reason: 5 },
      { ...base, seen: "true" }, { ...base, reason: undefined }, { ...base, decision: ["approved"] },
    ];
    for (const bad of malformed) expect(readResourceDecision(bad)).toEqual({ ok: false, problem: "invalid" });
  });

  test("whether a resource's claims have independent support is one of four fixed answers", () => {
    expect(readClaimsSupport({ id: SUB.toUpperCase(), support: "partial_support" })).toEqual({ id: SUB, support: "partial_support" });
    for (const bad of [null, { id: SUB }, { id: SUB, support: "verified" }, { id: "x", support: "not_assessed" }, { id: SUB, support: ["not_assessed"] }]) expect(readClaimsSupport(bad)).toBeNull();
  });

  test("an address is recognised by its service, and a YouTube address only with a real video id", () => {
    expect(detectProvider("https://www.youtube.com/watch?v=dQw4w9WgXcQ&t=10")).toEqual({ provider: "youtube", ref: "dQw4w9WgXcQ" });
    expect(detectProvider("https://youtu.be/dQw4w9WgXcQ?si=x")).toEqual({ provider: "youtube", ref: "dQw4w9WgXcQ" });
    expect(detectProvider("https://m.youtube.com/shorts/dQw4w9WgXcQ")).toEqual({ provider: "youtube", ref: "dQw4w9WgXcQ" });
    // A channel page is a web page, not a video.
    expect(detectProvider("https://www.youtube.com/@SomeChannel")).toEqual({ provider: "web", ref: null });
    expect(detectProvider("https://www.youtube.com/watch?v=short")).toEqual({ provider: "web", ref: null });
    // A look-alike host is not YouTube.
    expect(detectProvider("https://youtube.com.example.invalid/watch?v=dQw4w9WgXcQ")).toEqual({ provider: "web", ref: null });
    expect(detectProvider("https://vimeo.com/123456789")).toEqual({ provider: "vimeo", ref: "123456789" });
    expect(detectProvider("https://archive.org/details/some-item_1")).toEqual({ provider: "internet_archive", ref: "some-item_1" });
    expect(detectProvider("https://commons.wikimedia.org/wiki/File:X.jpg")).toEqual({ provider: "wikimedia_commons", ref: null });
    expect(detectProvider("not a url")).toEqual({ provider: "web", ref: null });
  });

  test("a length and a publication date are read only as precisely as they were written", () => {
    expect(readDuration("12:34")).toBe(754);
    expect(readDuration("1:02:03")).toBe(3723);
    expect(readDuration("90")).toBe(90);
    for (const bad of ["", "12:60", "abc", "0", "1:2", "99:00:00"]) expect(readDuration(bad), bad).toBeNull();
    expect(readPublished("2021")).toEqual({ on: "2021-01-01", precision: "year" });
    expect(readPublished("2021-03")).toEqual({ on: "2021-03-01", precision: "month" });
    expect(readPublished("2024-02-29")).toEqual({ on: "2024-02-29", precision: "day" });
    for (const bad of ["2023-02-29", "2021-13", "21", "March 2021", "1700", "2021-3-7"]) expect(readPublished(bad), bad).toBeNull();
  });

  test("a new outside resource is checked in full before it is sent, and a restricted one needs its reason", () => {
    const good = {
      url: " https://youtu.be/dQw4w9WgXcQ ", kind: "video", title: " A title ", titleLanguage: "en", creatorName: "A channel", creatorUrl: "", publisherName: null,
      publisherType: "independent_creator", published: "2021-03", duration: "12:34", nature: "documentary", licence: "", embedAllowed: true, restricted: false,
      contentSeen: "seen_in_full", claimsToCheck: "", rightsNote: "", sensitivityNote: "", researchNotes: "", languageCodes: ["ml", "ml"], topics: ["festival"],
      sites: [{ id: SUB, relevance: "main_subject" }, { id: SUB.toUpperCase(), relevance: "covers_in_part" }],
    };
    const read = readNewResource(good);
    expect(read.ok).toBe(true);
    if (read.ok) {
      expect(read.resource).toMatchObject({ url: "https://youtu.be/dQw4w9WgXcQ", provider: "youtube", providerRef: "dQw4w9WgXcQ", title: "A title", creatorUrl: null, durationSeconds: 754, languageCodes: ["ml"] });
      expect(read.resource.published).toEqual({ on: "2021-03-01", precision: "month" });
      // The same record twice is linked once.
      expect(read.resource.sites).toEqual([{ id: SUB, relevance: "main_subject" }]);
    }
    expect(readNewResource({ ...good, url: "javascript:alert(1)" })).toEqual({ ok: false, problem: "url" });
    expect(readNewResource({ ...good, creatorUrl: "ftp://x" })).toEqual({ ok: false, problem: "url" });
    expect(readNewResource({ ...good, title: "  " })).toEqual({ ok: false, problem: "title" });
    expect(readNewResource({ ...good, published: "last year" })).toEqual({ ok: false, problem: "date" });
    expect(readNewResource({ ...good, duration: "long" })).toEqual({ ok: false, problem: "duration" });
    // Words that happen to look like internal markers are ordinary text.
    expect(readNewResource({ ...good, creatorName: "long", licence: "bad" })).toMatchObject({ ok: true });
    expect(readNewResource({ ...good, sites: [] })).toEqual({ ok: false, problem: "records" });
    expect(readNewResource({ ...good, restricted: true })).toEqual({ ok: false, problem: "sensitivity_note" });
    expect(readNewResource({ ...good, restricted: true, sensitivityNote: "Shows an inner shrine." })).toMatchObject({ ok: true });
    expect(readNewResource({ ...good, researchNotes: "x".repeat(4001) })).toEqual({ ok: false, problem: "too_long" });
    for (const bad of [null, { ...good, kind: "podcast" }, { ...good, topics: ["gossip"] }, { ...good, languageCodes: ["xx"] }, { ...good, embedAllowed: "yes" }, { ...good, sites: [{ id: "x", relevance: "main_subject" }] }, { ...good, creatorName: 5 }]) {
      expect(readNewResource(bad)).toEqual({ ok: false, problem: "invalid" });
    }
  });

  test("a record name to look up keeps letters of any script and drops everything that could change the query", () => {
    expect(readRecordQuery("  Sree  Krishna ")).toBe("Sree Krishna");
    expect(readRecordQuery("ശ്രീകൃഷ്ണ")).toBe("ശ്രീകൃഷ്ണ");
    expect(readRecordQuery("a,b.c(d)e:f%g")).toBe("a b c d e f g");
    for (const bad of [null, 5, "", "a", "%%", "x".repeat(61)]) expect(readRecordQuery(bad)).toBeNull();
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

/** What the sign-in service offers, asked through the desk's own action. Null when the build's list of actions is not beside the tests. */
async function offered(request: APIRequestContext): Promise<SignInOptions | null> {
  const ids = deskActions();
  if (!ids?.deskSignInOptions) return null;
  const answer = await request.post("/en/desk", { headers: actionHeaders(ids.deskSignInOptions), data: "[]" });
  const found = /(^|\n)[0-9a-f]+:(\{"google":(true|false),"password":(true|false)\})(\n|$)/.exec(await answer.text());
  return found ? (JSON.parse(found[2]) as SignInOptions) : null;
}

test.describe("the editor's desk, signed out", () => {
  for (const locale of locales) {
    const t = strings[locale];

    test(`${locale}: the desk opens on the ways of signing in that are switched on, tells search engines to stay away, and sets no cookie`, async ({ page, context, request }) => {
      const errors = watchConsole(page);
      const options = await offered(request);
      await page.goto(`/${locale}/desk`);
      await expect(page.getByRole("heading", { level: 1 })).toHaveText(t.title);
      const signIn = page.getByRole("region", { name: t.signIn.title });
      await expect(signIn.getByText(t.signIn.help)).toBeVisible();
      await expect(signIn.getByRole("status")).toHaveCount(0);
      const google = signIn.getByRole("button", { name: t.signIn.google });
      const form = signIn.getByRole("form", { name: t.signIn.passwordForm });
      if (options) {
        await expect(google).toHaveCount(options.google ? 1 : 0);
        await expect(form).toHaveCount(options.password ? 1 : 0);
        await expect(signIn.getByText(t.signIn.none)).toHaveCount(options.google || options.password ? 0 : 1);
      }
      if ((await form.count()) > 0) {
        await expect(form.getByRole("button", { name: t.signIn.submit })).toBeEnabled();
        await expect(form.getByLabel(t.signIn.email)).toHaveAttribute("autocomplete", "username");
        await expect(form.getByLabel(t.signIn.password)).toHaveAttribute("type", "password");
        await expect(form.getByLabel(t.signIn.password)).toHaveAttribute("autocomplete", "current-password");
      }
      if ((await google.count()) > 0) await expect(google).toBeEnabled();
      await expect(page.locator('meta[name="robots"]')).toHaveAttribute("content", "noindex, nofollow");
      // Nothing of the queue is on the page, and looking at the page starts no session.
      await expect(page.getByRole("heading", { name: t.queue.title })).toHaveCount(0);
      await expect(page.locator("main article")).toHaveCount(0);
      expect(await context.cookies()).toEqual([]);
      expect(errors).toEqual([]);
    });

    test(`${locale}: a made-up code in the address opens nothing, says to try again, and is taken out of the address`, async ({ page, context }) => {
      await page.goto(`/${locale}/desk?code=8f14e45f-ceea-467f-a0e6-1d7c0f0c2a51`);
      const signIn = page.getByRole("region", { name: t.signIn.title });
      // This browser never started a Google sign-in, so it holds no secret, and the code is not even sent on.
      await expect(signIn.getByRole("alert")).toHaveText(t.signIn.errors.google_expired);
      await expect(page).toHaveURL(new RegExp(`/${locale}/desk$`));
      await expect(page.getByRole("heading", { name: t.queue.title })).toHaveCount(0);
      expect((await context.cookies()).filter((c) => c.value !== "")).toEqual([]);
    });
  }

  test("a refusal sent back by the sign-in service is told plainly and opens nothing", async ({ page, context }) => {
    await page.goto("/en/desk?error=access_denied&error_code=signup_disabled&error_description=Signups+not+allowed+for+this+instance");
    const signIn = page.getByRole("region", { name: deskEn.signIn.title });
    await expect(signIn.getByRole("alert")).toHaveText(deskEn.signIn.errors.google_refused);
    await expect(page).toHaveURL(/\/en\/desk$/);
    // The service's own words are not shown: only the desk's.
    await expect(page.getByText("Signups not allowed")).toHaveCount(0);
    expect((await context.cookies()).filter((c) => c.value !== "")).toEqual([]);
  });

  test("the Google button sends the browser to the sign-in service, asking it to come back to this desk", async ({ page, request, baseURL, isMobile }) => {
    test.skip(isMobile, "the same button is checked in the desktop browser");
    const options = await offered(request);
    test.skip(!options?.google, "Google sign-in is not switched on in the sign-in service");
    let asked: URL | null = null;
    // The trip is stopped at the sign-in service's door, so Google is never reached and no account is touched.
    await page.route("**/auth/v1/authorize?**", async (route) => {
      asked = new URL(route.request().url());
      await route.abort();
    });
    await page.goto("/en/desk");
    await page.getByRole("button", { name: deskEn.signIn.google }).click();
    await expect.poll(() => asked?.searchParams.get("provider") ?? null).toBe("google");
    expect(asked!.searchParams.get("code_challenge_method")).toBe("s256");
    expect(asked!.searchParams.get("code_challenge")).toMatch(/^[A-Za-z0-9_-]{43}$/);
    expect(new URL(asked!.searchParams.get("redirect_to")!).pathname).toBe("/en/desk");
    expect(new URL(asked!.searchParams.get("redirect_to")!).host).toBe(new URL(baseURL!).host);
  });

  test("no public page links to the desk", async ({ page }) => {
    for (const path of ["/en", "/ml", "/en/about", "/en/contribute", "/en/about/contact"]) {
      await page.goto(path);
      await expect(page.locator('a[href*="/desk"]'), path).toHaveCount(0);
    }
  });

  test("a wrong address and password get one answer that names neither, and no session is started", async ({ page, context, request, isMobile }) => {
    // This asks the real sign-in service about an address that cannot exist. Once per run is enough.
    test.skip(isMobile, "the same refusal is checked in the desktop browser");
    const options = await offered(request);
    test.skip(options?.password === false, "address and password sign-in is switched off in the sign-in service");
    await page.goto("/en/desk");
    const signIn = page.getByRole("region", { name: deskEn.signIn.title });
    const form = signIn.getByRole("form", { name: deskEn.signIn.passwordForm });
    const address = `nobody-${Date.now()}@example.invalid`;
    await form.getByLabel(deskEn.signIn.email).fill(address);
    await form.getByLabel(deskEn.signIn.password).fill("not-a-real-password");
    await form.getByRole("button", { name: deskEn.signIn.submit }).click();
    await expect(signIn.getByRole("alert")).toHaveText(deskEn.signIn.errors.invalid);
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
/** A reference number, or any of the names a submission's or a resource's private fields travel under. */
const LEAK = /KS-[0-9A-F]{5}-[0-9A-F]{5}|"(senderEmail|senderName|moderatorNote|handledByName|rightsConfirmed|claimsToCheck|researchNotes|sensitivityNote|decidedByName)"/;

const actionHeaders = (id: string) => ({ "Next-Action": id, "Content-Type": "text/plain;charset=UTF-8", Accept: "text/x-component" });

test.describe("the desk's actions, called by an outsider", () => {
  const headers = actionHeaders;
  const calls: [string, string, RegExp][] = [
    ["deskStatus", "[]", NOBODY],
    ["deskQueue", '["new"]', REFUSED],
    ["deskQueue", '["accepted"]', REFUSED],
    ["deskDecide", JSON.stringify([{ id: SUB, from: "new", status: "spam", note: "" }]), REFUSED],
    ["deskResources", '["pending"]', REFUSED],
    ["deskResources", '["approved"]', REFUSED],
    ["deskResourceDecide", JSON.stringify([{ id: SUB, from: "pending", decision: "approved", reason: "Looks fine.", seen: true }]), REFUSED],
    ["deskResourceSupport", JSON.stringify([{ id: SUB, support: "independent_support" }]), REFUSED],
    ["deskRecordSearch", '["krishna"]', REFUSED],
    ["deskResourceAdd", JSON.stringify([{ url: "https://youtu.be/dQw4w9WgXcQ", kind: "video", title: "A title", titleLanguage: null, creatorName: null, creatorUrl: null, publisherName: null, publisherType: "unknown", published: null, duration: null, nature: "unclassified", licence: null, embedAllowed: null, restricted: false, contentSeen: "not_recorded", claimsToCheck: null, rightsNote: null, sensitivityNote: null, researchNotes: null, languageCodes: [], topics: [], sites: [{ id: SUB, relevance: "main_subject" }] }]), REFUSED],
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

  test("starting a Google sign-in leaves a secret only this browser holds, and sends only its fingerprint", async ({ request, baseURL, isMobile }) => {
    test.skip(isMobile, "these are plain requests, so one run is enough");
    const ids = deskActions();
    test.skip(!ids, "the build's list of actions is not beside the tests, so they cannot be called directly");
    const answer = await request.post("/ml/desk", { headers: headers(ids!.deskGoogleStart), data: '["ml"]' });
    expect(answer.status()).toBe(200);
    const found = /(^|\n)[0-9a-f]+:(\{"ok":true,"url":"[^"]+"\})(\n|$)/.exec(await answer.text());
    expect(found, "the action gives an address to go to").not.toBeNull();
    const to = new URL((JSON.parse(found![2]) as { url: string }).url);
    expect(to.pathname).toBe("/auth/v1/authorize");
    expect(to.searchParams.get("provider")).toBe("google");
    expect(to.searchParams.get("code_challenge_method")).toBe("s256");
    const back = new URL(to.searchParams.get("redirect_to")!);
    expect(back.pathname).toBe("/ml/desk");
    expect(back.host).toBe(new URL(baseURL!).host);
    const set = answer.headersArray().filter((h) => h.name.toLowerCase() === "set-cookie").map((h) => h.value);
    const secret = set.find((c) => c.includes(`${PKCE_COOKIE}=`));
    expect(secret, "a secret is left in a cookie").toBeTruthy();
    expect(secret).toMatch(/HttpOnly/i);
    expect(secret).toMatch(/SameSite=Lax/i);
    expect(secret).toMatch(/Max-Age=600/i);
    const verifier = /=([^;]+)/.exec(secret!)![1];
    expect(isVerifier(verifier)).toBe(true);
    // The address carries the secret's fingerprint, never the secret itself.
    expect(to.href.includes(verifier)).toBe(false);
    expect(to.searchParams.get("code_challenge")).toBe(createHash("sha256").update(verifier).digest("base64url"));
    // No session cookie is set by starting.
    expect(set.some((c) => c.startsWith(`${ACCESS_COOKIE}=`) || c.startsWith(`${REFRESH_COOKIE}=`))).toBe(false);
  });

  test("the way back from Google cannot be pointed anywhere else, and a code without the secret opens nothing", async ({ request, isMobile }) => {
    test.skip(isMobile, "these are plain requests, so one run is enough");
    const ids = deskActions();
    test.skip(!ids, "the build's list of actions is not beside the tests, so they cannot be called directly");
    for (const body of ['["https://elsewhere.example"]', '["/en/../x"]', "[null]", "[]"]) {
      const text = await (await request.post("/en/desk", { headers: headers(ids!.deskGoogleStart), data: body })).text();
      expect(/(^|\n)[0-9a-f]+:\{"ok":false,"error":"unavailable"\}(\n|$)/.test(text), body).toBe(true);
    }
    const text = await (await request.post("/en/desk", { headers: headers(ids!.deskGoogleFinish), data: '["?code=8f14e45f-ceea-467f-a0e6-1d7c0f0c2a51"]' })).text();
    expect(/(^|\n)[0-9a-f]+:\{"error":"google_expired"\}(\n|$)/.test(text)).toBe(true);
    expect(LEAK.test(text)).toBe(false);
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
