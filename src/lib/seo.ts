import { getPathname } from "@/i18n/navigation";
import { routing, type Locale } from "@/i18n/routing";

type Href = Parameters<typeof getPathname>[0]["href"];

/** Canonical address and its twin in the other language. */
export function alternates(locale: Locale, href: Href | ((locale: Locale) => Href)) {
  const at = (l: Locale) => getPathname({ locale: l, href: typeof href === "function" ? href(l) : href });
  return { canonical: at(locale), languages: { ...Object.fromEntries(routing.locales.map((l) => [l, at(l)])), "x-default": at(routing.defaultLocale) } };
}
