import { expect, test } from "@playwright/test";
import { STATIC_PATHS, robotsRules, sitemapEntries } from "../src/lib/seo";
import { FESTIVAL, firstRecordPath } from "./helpers";

// Search engines, link previews, sharing, the install manifest and the security headers.
// The site under test is a research preview, so everything that would invite indexing must be off.

const SITE = "https://example.test";
const sample = {
  siteUrl: SITE,
  sites: [{ slug: "a-temple", updated_at: "2026-11-01T00:00:00Z" }, { slug: "b-temple" }],
  districts: [{ slug: "thrissur" }],
  deities: [{ slug: "shiva" }],
  festivals: [{ slug: "a-festival-a-temple" }],
};

test.describe("the rules for search engines", () => {
  test("a research preview asks every crawler to stay out and offers no sitemap", () => {
    expect(robotsRules(true, SITE)).toEqual({ rules: [{ userAgent: "*", disallow: "/" }] });
    expect(sitemapEntries({ ...sample, preview: true })).toEqual([]);
  });

  test("outside the preview, each page is listed once per language with its counterpart", () => {
    expect(robotsRules(false, SITE)).toEqual({ rules: [{ userAgent: "*", allow: "/" }], sitemap: `${SITE}/sitemap.xml` });
    const entries = sitemapEntries({ ...sample, preview: false });
    const urls = entries.map((e) => e.url);
    expect(urls).toHaveLength((STATIC_PATHS.length + 5) * 2);
    expect(new Set(urls).size).toBe(urls.length);
    for (const url of [`${SITE}/en`, `${SITE}/ml`, `${SITE}/en/temples/a-temple`, `${SITE}/ml/festivals/a-festival-a-temple`, `${SITE}/en/districts/thrissur`, `${SITE}/ml/deities/shiva`]) {
      expect(urls).toContain(url);
    }
    // Search results and the support page are never offered for indexing.
    expect(urls.filter((u) => /\/(search|support)(\/|$)/.test(u))).toEqual([]);
    const record = entries.find((e) => e.url === `${SITE}/en/temples/a-temple`);
    expect(record?.lastModified).toBe("2026-11-01T00:00:00Z");
    expect(record?.alternates?.languages).toEqual({ en: `${SITE}/en/temples/a-temple`, ml: `${SITE}/ml/temples/a-temple` });
  });

  test("this site, a research preview, serves a closed robots.txt and an empty sitemap", async ({ request }) => {
    const robots = await request.get("/robots.txt");
    expect(robots.status()).toBe(200);
    const text = await robots.text();
    expect(text).toMatch(/User-Agent: \*\s+Disallow: \/\s*$/);
    expect(text).not.toMatch(/sitemap/i);
    const map = await request.get("/sitemap.xml");
    expect(map.status()).toBe(200);
    expect(await map.text()).not.toContain("<url>");
  });

  test("every kind of page tells search engines not to index the preview", async ({ page }) => {
    for (const path of ["/en", "/ml/temples", `/en/festivals/${FESTIVAL}`, "/en/about/contact"]) {
      await page.goto(path);
      await expect(page.locator('meta[name="robots"]')).toHaveAttribute("content", /noindex/);
    }
  });
});

test.describe("what a page says about itself", () => {
  test("a filtered list names the plain list as its canonical address, in both languages", async ({ page }) => {
    await page.goto("/en/temples?q=bhagavathy&sort=sources");
    const canonical = new URL((await page.locator('link[rel="canonical"]').getAttribute("href")) ?? "");
    expect(canonical.pathname).toBe("/en/temples");
    expect(canonical.search).toBe("");
    const alt = async (lang: string) => new URL((await page.locator(`link[rel="alternate"][hreflang="${lang}"]`).getAttribute("href")) ?? "").pathname;
    expect(await alt("en")).toBe("/en/temples");
    expect(await alt("ml")).toBe("/ml/temples");
    expect(await alt("x-default")).toBe("/en/temples");
  });

  test("the home page keeps its full title and its own canonical address", async ({ page }) => {
    await page.goto("/en");
    await expect(page).toHaveTitle("Kshetra Sannidhi: Discover. Understand. Preserve.");
    expect(new URL((await page.locator('link[rel="canonical"]').getAttribute("href")) ?? "").pathname).toBe("/en");
  });

  test("a link preview carries the page's own title, description and language, and no photograph", async ({ page }) => {
    await page.goto(`/ml/festivals/${FESTIVAL}`);
    const og = (name: string) => page.locator(`meta[property="og:${name}"]`);
    const heading = (await page.locator("h1").innerText()).trim();
    expect(await og("title").getAttribute("content")).toContain(heading);
    await expect(og("description")).toHaveAttribute("content", /.{20,}/);
    await expect(og("locale")).toHaveAttribute("content", "ml_IN");
    await expect(og("site_name")).toHaveAttribute("content", "ക്ഷേത്ര സന്നിധി");
    expect(new URL((await og("url").getAttribute("content")) ?? "").pathname).toBe(`/ml/festivals/${FESTIVAL}`);
    await expect(page.locator('meta[name="twitter:card"]')).toHaveAttribute("content", "summary");
    // A photograph's licence asks for a credit, and a link preview cannot show one.
    await expect(og("image")).toHaveCount(0);
  });
});

test.describe("sharing a page", () => {
  test("the WhatsApp link carries the page's title and its own address, and needs no app", async ({ page }) => {
    await page.goto(`/en/festivals/${FESTIVAL}`);
    const link = page.getByRole("link", { name: "Share on WhatsApp (opens in a new tab)" });
    await expect(link).toBeVisible();
    await expect(link).toHaveAttribute("target", "_blank");
    await expect(link).toHaveAttribute("rel", /noopener/);
    const href = new URL((await link.getAttribute("href")) ?? "");
    expect(href.origin + href.pathname).toBe("https://wa.me/");
    const [title, address] = (href.searchParams.get("text") ?? "").split("\n");
    expect(title).toContain("Attukal Pongala");
    expect(new URL(address).pathname).toBe(`/en/festivals/${FESTIVAL}`);
  });

  test("sharing from the Malayalam page shares the Malayalam page", async ({ page }) => {
    await page.goto(`/ml/festivals/${FESTIVAL}`);
    const href = new URL((await page.locator('a[href^="https://wa.me/"]').getAttribute("href")) ?? "");
    const [title, address] = (href.searchParams.get("text") ?? "").split("\n");
    expect(title).toMatch(/[ഀ-ൿ]/);
    expect(new URL(address).pathname).toBe(`/ml/festivals/${FESTIVAL}`);
  });

  test("copy link puts the page's own address on the clipboard and says so", async ({ page, context, isMobile }) => {
    test.skip(isMobile, "clipboard access is granted to the desktop test browser only");
    await context.grantPermissions(["clipboard-read", "clipboard-write"]);
    await page.goto("/en/districts/thrissur?from=somewhere");
    await page.getByRole("button", { name: "Copy link" }).click();
    await expect(page.getByRole("button", { name: "Link copied" })).toBeVisible();
    const copied = new URL(await page.evaluate(() => navigator.clipboard.readText()));
    expect(copied.pathname).toBe("/en/districts/thrissur");
    expect(copied.search).toBe("");
  });

  test("records, festivals, deities and districts can each be shared", async ({ page }) => {
    await page.goto("/en/temples");
    const record = await page.locator("article h3 a").first().getAttribute("href");
    for (const path of [record ?? "", `/en/festivals/${FESTIVAL}`, "/en/deities/shiva", "/en/districts/thrissur"]) {
      await page.goto(path);
      await expect(page.locator('a[href^="https://wa.me/"]')).toHaveCount(1);
      await expect(page.getByRole("button", { name: "Copy link" })).toHaveCount(1);
    }
  });
});

test.describe("installing and protecting the site", () => {
  test("the manifest names the site and every icon it lists exists", async ({ page, request }) => {
    await page.goto("/en");
    await expect(page.locator('link[rel="manifest"]')).toHaveAttribute("href", "/manifest.webmanifest");
    const res = await request.get("/manifest.webmanifest");
    expect(res.status()).toBe(200);
    const manifest = await res.json();
    expect(manifest.name).toBe("Kshetra Sannidhi");
    expect(manifest.display).toBe("standalone");
    expect(manifest.start_url).toBe("/");
    const sizes = manifest.icons.map((i: { sizes: string; purpose: string }) => `${i.sizes} ${i.purpose}`);
    expect(sizes).toEqual(["192x192 any", "512x512 any", "512x512 maskable"]);
    for (const icon of manifest.icons as { src: string }[]) {
      const img = await request.get(icon.src);
      expect(img.status(), icon.src).toBe(200);
      expect(img.headers()["content-type"]).toBe("image/png");
    }
  });

  test("the brand mark is in the header and footer, and the tab icon is the same drawing", async ({ page, request }) => {
    await page.goto("/en");
    // The compact cut of the logo: roof and pillars in the text colour, the lamp in brass.
    for (const where of ["header", "footer"]) {
      const mark = page.locator(`${where} a[href="/en"] svg[viewBox="4 3 112 106"]`);
      await expect(mark, where).toHaveCount(1);
      await expect(mark).toHaveAttribute("aria-hidden", "true");
    }
    const home = page.getByRole("banner").getByRole("link", { name: /Kshetra Sannidhi/ });
    await expect(home).toHaveCount(1);
    const lamp = await home.locator("svg g").evaluate((g) => getComputedStyle(g).fill);
    expect(lamp).toBe("rgb(185, 150, 63)");

    const icon = await request.get("/icon.svg");
    expect(icon.status()).toBe(200);
    expect(icon.headers()["content-type"]).toContain("image/svg+xml");
    const drawing = await icon.text();
    expect(drawing).toContain("#1f3d2f");
    expect(drawing).toContain("#b9963f");
    // Only the design-system colours, and nothing but shapes.
    expect([...new Set(drawing.match(/#[0-9a-f]{6}/gi))].sort()).toEqual(["#1f3d2f", "#b9963f", "#f4f0e6"]);
    expect(drawing).not.toMatch(/<image|<text|gradient|filter/);
  });

  test("every page is sent with the security headers", async ({ request }) => {
    for (const path of ["/en", `/ml/festivals/${FESTIVAL}`, "/en/contribute"]) {
      const h = (await request.get(path)).headers();
      expect(h["x-content-type-options"]).toBe("nosniff");
      expect(h["x-frame-options"]).toBe("DENY");
      expect(h["referrer-policy"]).toBe("strict-origin-when-cross-origin");
      expect(h["permissions-policy"]).toContain("geolocation=(self)");
      expect(h["permissions-policy"]).toContain("camera=()");
      const csp = h["content-security-policy"] ?? "";
      for (const rule of ["default-src 'self'", "object-src 'none'", "base-uri 'self'", "form-action 'self'", "frame-ancestors 'none'", "connect-src 'self'"]) {
        expect(csp, rule).toContain(rule);
      }
      // The one other site a page may show inside itself: YouTube's no-cookie player, after the reader presses play.
      expect(/frame-src https:\/\/www\.youtube-nocookie\.com(;|$)/.test(csp), "frame-src").toBe(true);
    }
  });

  test("a page contacts only this site, Wikimedia for photographs and OpenStreetMap for map tiles, and never YouTube by itself", async ({ page }) => {
    const allowed = new Set([new URL(process.env.E2E_BASE_URL || "http://localhost:3000").host, "upload.wikimedia.org", "tile.openstreetmap.org"]);
    const others = new Set<string>();
    page.on("request", (r) => {
      const u = new URL(r.url());
      if ((u.protocol === "http:" || u.protocol === "https:") && !allowed.has(u.host)) others.add(u.host);
    });
    for (const path of ["/en", "/en/map", "/en/support", `/en/festivals/${FESTIVAL}`]) {
      await page.goto(path, { waitUntil: "networkidle" });
    }
    // A record page too: an approved video there loads nothing from YouTube until the reader presses play.
    await page.goto(await firstRecordPath(page, "en"), { waitUntil: "networkidle" });
    expect([...others]).toEqual([]);
  });
});
