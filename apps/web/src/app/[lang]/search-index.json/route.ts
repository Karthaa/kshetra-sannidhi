import { locales } from "@/i18n/config";
import { getSearchIndex } from "@/lib/data";

// The suggestion index: names of recorded places, districts and deities.
// It holds nothing that the public pages do not already show.

export function generateStaticParams() {
  return locales.map((lang) => ({ lang }));
}

export async function GET() {
  return Response.json(await getSearchIndex(), { headers: { "Cache-Control": "public, max-age=300" } });
}
