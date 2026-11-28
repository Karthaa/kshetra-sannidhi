import Link from "next/link";
import { TempleMark } from "@/components/icons";
import { getDictionary } from "@/i18n";
import { getLocale } from "@/lib/locale";

export default async function NotFound() {
  const locale = await getLocale();
  const dict = getDictionary(locale);
  return (
    <div className="container-page grid place-items-center py-24 text-center">
      <span className="grid h-16 w-16 place-items-center rounded-full bg-brand-soft text-brand"><TempleMark size={36} /></span>
      <h1 className="h-page mt-6">{dict.common.notFoundTitle}</h1>
      <p className="mt-3 max-w-md text-ink-soft">{dict.site.notFoundBody}</p>
      <div className="mt-7 flex flex-wrap justify-center gap-3">
        <Link href={`/${locale}`} className="btn btn-primary">{dict.common.goHome}</Link>
        <Link href={`/${locale}/temples`} className="btn btn-secondary">{dict.home.browseAll}</Link>
      </div>
    </div>
  );
}
