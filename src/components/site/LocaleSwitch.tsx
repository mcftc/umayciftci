"use client";

import { useLocale, useTranslations } from "next-intl";
import { useParams } from "next/navigation";
import { Link, usePathname } from "@/i18n/navigation";

export function LocaleSwitch() {
  const locale = useLocale();
  const t = useTranslations("nav");
  const pathname = usePathname();
  const params = useParams();
  const other = locale === "tr" ? "en" : "tr";
  return (
    // The path always matches the page we are on; the types cannot know that.
    // @ts-expect-error -- pathname and params belong together at run time
    <Link href={{ pathname, params }} locale={other} hrefLang={other} aria-label={t("switch")} className="grid size-11 shrink-0 place-items-center rounded-full bg-ink font-bold text-white">
      {other.toUpperCase()}
    </Link>
  );
}
