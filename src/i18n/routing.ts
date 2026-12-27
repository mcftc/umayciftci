import { defineRouting } from "next-intl/routing";

export const routing = defineRouting({
  locales: ["tr", "en"],
  defaultLocale: "tr",
  localePrefix: "always",
  pathnames: {
    "/": "/",
    "/games": { tr: "/oyunlar", en: "/games" },
    "/games/[slug]": { tr: "/oyunlar/[slug]", en: "/games/[slug]" },
    "/story": { tr: "/masal", en: "/story" },
    "/parents": { tr: "/ebeveynler", en: "/parents" },
    "/gift": { tr: "/hediye", en: "/gift" },
    "/paw-friends": { tr: "/pati-dostlar", en: "/paw-friends" },
    "/yonet": "/yonet",
  },
});

export type Locale = (typeof routing.locales)[number];
/** A text in both languages; used where the text belongs to the data (games, photos, milestones). */
export type Both = Record<Locale, string>;
