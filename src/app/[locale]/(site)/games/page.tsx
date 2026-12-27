import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { GameCard } from "@/components/site/GameCard";
import { GAMES } from "@/game/registry";
import type { Locale } from "@/i18n/routing";
import { alternates } from "@/lib/seo";

type Props = { params: Promise<{ locale: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const locale = (await params).locale as Locale;
  const t = await getTranslations({ locale, namespace: "games" });
  return { title: t("title"), description: t("text"), alternates: alternates(locale, "/games") };
}

/** Shelves by age, because "is it right for mine?" is what a parent asks first. */
const SHELVES = [
  { id: "little", from: 1, to: 2 },
  { id: "bigger", from: 3, to: 99 },
] as const;

export default async function Games({ params }: Props) {
  const locale = (await params).locale as Locale;
  setRequestLocale(locale);
  const t = await getTranslations("games");
  return (
    <>
      <h1 className="text-5xl sm:text-7xl">{t("title")}</h1>
      <p className="mt-3 max-w-[58ch] text-xl leading-snug">{t("text")}</p>
      {SHELVES.map((s) => (
        <section key={s.id} aria-labelledby={s.id} className="mt-10">
          <h2 id={s.id} className="text-3xl sm:text-4xl">
            {t(`shelf.${s.id}`)}
          </h2>
          <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {GAMES.filter((g) => g.age >= s.from && g.age <= s.to).map((g) => (
              <GameCard key={g.id} game={g} eager={s.id === "little"} />
            ))}
          </div>
        </section>
      ))}
    </>
  );
}
