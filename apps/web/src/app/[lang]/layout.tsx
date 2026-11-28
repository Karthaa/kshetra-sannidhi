import type { Metadata, Viewport } from "next";
import { Anek_Malayalam, Literata, Noto_Serif_Malayalam, Source_Sans_3 } from "next/font/google";
import "../globals.css";
import { PreviewBanner } from "@/components/PreviewBanner";
import { SiteFooter } from "@/components/SiteFooter";
import { SiteHeader } from "@/components/SiteHeader";
import { getDictionary } from "@/i18n";
import { locales } from "@/i18n/config";
import { getSiteConfig } from "@/lib/data";
import { getLocale } from "@/lib/locale";
import { languageAlternates } from "@/lib/meta";

// Literata for English headings and long reading, Source Sans 3 for the interface.
// Malayalam has its own pair, loaded only when a page uses it.
const literata = Literata({ subsets: ["latin"], variable: "--font-literata", display: "swap", axes: ["opsz"] });
const body = Source_Sans_3({ subsets: ["latin"], variable: "--font-body", display: "swap" });
const mlSerif = Noto_Serif_Malayalam({ subsets: ["malayalam"], variable: "--font-ml-serif", display: "swap", preload: false });
const mlSans = Anek_Malayalam({ subsets: ["malayalam"], variable: "--font-ml-sans", display: "swap", preload: false });

export function generateStaticParams() {
  return locales.map((lang) => ({ lang }));
}

const siteUrl = process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000";

export async function generateMetadata(): Promise<Metadata> {
  const locale = await getLocale();
  const dict = getDictionary(locale);
  const config = await getSiteConfig();
  return {
    metadataBase: new URL(siteUrl),
    title: { default: `${dict.brand.name}: ${dict.brand.tagline}`, template: `%s | ${dict.brand.name}` },
    description: dict.home.lead,
    applicationName: dict.brand.name,
    alternates: languageAlternates(""),
    // A research preview holds unreviewed records, so it must not be indexed.
    robots: config.previewMode ? { index: false, follow: false } : undefined,
    openGraph: { siteName: dict.brand.name, type: "website", locale: locale === "ml" ? "ml_IN" : "en_IN" },
  };
}

export const viewport: Viewport = {
  themeColor: "#f8f5ee",
  width: "device-width",
  initialScale: 1,
};

export default async function RootLayout({ children }: LayoutProps<"/[lang]">) {
  const locale = await getLocale();
  const dict = getDictionary(locale);
  const config = await getSiteConfig();
  return (
    <html lang={locale} className={`${literata.variable} ${body.variable} ${mlSerif.variable} ${mlSans.variable}`}>
      <body className="flex min-h-dvh flex-col antialiased">
        {config.previewMode && <PreviewBanner locale={locale} dict={dict} />}
        <SiteHeader locale={locale} dict={dict} />
        <main id="main" className="flex-1">{children}</main>
        <SiteFooter locale={locale} dict={dict} preview={config.previewMode} />
      </body>
    </html>
  );
}
