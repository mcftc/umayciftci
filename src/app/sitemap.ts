import type { MetadataRoute } from "next";
import { GAMES } from "@/game/registry";
import { getPathname } from "@/i18n/navigation";
import { routing, type Locale } from "@/i18n/routing";
import { SITE_URL } from "@/lib/site";

type Href = Parameters<typeof getPathname>[0]["href"];

export default function sitemap(): MetadataRoute.Sitemap {
  const pages: ((l: Locale) => Href)[] = [
    ...(["/", "/games", "/story", "/parents", "/paw-friends", "/gift"] as const).map((href) => () => href),
    ...GAMES.map((g) => (l: Locale) => ({ pathname: "/games/[slug]" as const, params: { slug: g.slug[l] } })),
  ];
  return pages.flatMap((href) => {
    const at = (l: Locale) => SITE_URL + getPathname({ locale: l, href: href(l) });
    const languages = Object.fromEntries(routing.locales.map((l) => [l, at(l)]));
    return routing.locales.map((l) => ({ url: at(l), alternates: { languages } }));
  });
}
