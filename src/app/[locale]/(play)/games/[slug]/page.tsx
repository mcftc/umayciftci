import type { Metadata } from "next";
import { setRequestLocale } from "next-intl/server";
import { notFound } from "next/navigation";
import { GameShell } from "@/game/kit/GameShell";
import { gameBySlug, GAMES } from "@/game/registry";
import type { Locale } from "@/i18n/routing";
import { alternates } from "@/lib/seo";

type Props = { params: Promise<{ locale: string; slug: string }> };

export function generateStaticParams({ params }: { params: { locale: string } }) {
  return GAMES.map((g) => ({ slug: g.slug[params.locale as Locale] }));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug, ...rest } = await params;
  const locale = rest.locale as Locale;
  const game = gameBySlug(slug);
  if (!game) return {};
  return {
    title: game.name[locale],
    description: game.pitch[locale],
    alternates: alternates(locale, (l) => ({ pathname: "/games/[slug]", params: { slug: game.slug[l] } })),
    openGraph: { images: [`/covers/${game.id}.webp`] },
  };
}

export default async function GamePage({ params }: Props) {
  const { slug, ...rest } = await params;
  const locale = rest.locale as Locale;
  setRequestLocale(locale);
  const game = gameBySlug(slug);
  if (!game) notFound();
  return <GameShell id={game.id} locale={locale} />;
}
