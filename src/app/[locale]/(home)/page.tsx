import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { ArrowDown, BookOpen, Gamepad2, HeartHandshake } from "lucide-react";
import type { ReactNode } from "react";
import { Album } from "@/components/site/Album";
import { Footer } from "@/components/site/Footer";
import { GameCard } from "@/components/site/GameCard";
import { Header } from "@/components/site/Header";
import { HomeWorld, SurpriseCount } from "@/components/site/HomeWorld";
import { AgeClock, Doing } from "@/components/site/Live";
import { GAMES } from "@/game/registry";
import { Link } from "@/i18n/navigation";
import type { Locale } from "@/i18n/routing";
import { cn } from "@/lib/cn";
import { alternates } from "@/lib/seo";
import { blockUrl, MILESTONES, PHOTOS, TEETH_COUNT } from "@/lib/umay";

type Props = { params: Promise<{ locale: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale } = await params;
  return { alternates: alternates(locale as Locale, "/") };
}

/**
 * One day of Umay's, from morning to night. Every section is a stop in the 3D world behind it; the
 * empty space above a card is a window, and touches there reach the world.
 */
export default async function Home({ params }: Props) {
  const locale = (await params).locale as Locale;
  setRequestLocale(locale);
  const t = await getTranslations("home");
  return (
    <>
      <Header />
      <HomeWorld locale={locale} photos={PHOTOS.map((p) => blockUrl(p.id))} />
      <main id="day" className="pointer-events-none relative z-10">
        <section data-hour="morning" className="flex min-h-[170svh] flex-col px-5 pt-24 landscape:min-h-[185svh] landscape:pt-28">
          <div className="mx-auto w-full max-w-6xl">
            <h1 className="text-[clamp(2.9rem,12.5vw,6.2rem)] text-ink [text-shadow:0_2px_0_rgba(255,255,255,.55)] landscape:text-[clamp(2.6rem,7.6vw,6.4rem)]">{t("title")}</h1>
            <div className="mt-3 flex flex-col gap-x-10 gap-y-5 landscape:flex-row landscape:items-center">
              <p className="max-w-[34ch] text-lg leading-snug sm:text-xl">{t("intro", { teeth: TEETH_COUNT })}</p>
              <div className="flex flex-wrap gap-3">
                <Link href="/games" className="btn-toy pointer-events-auto px-6 py-4 text-xl sm:px-7 sm:py-4.5 sm:text-2xl" style={{ "--c": "#d92d33" } as React.CSSProperties}>
                  <Gamepad2 className="size-7" /> {t("play")}
                </Link>
                <Link href="/story" className="btn-toy pointer-events-auto px-5 py-4 text-xl sm:px-6 sm:py-4.5 sm:text-2xl" style={{ "--c": "#17786a" } as React.CSSProperties}>
                  <BookOpen className="size-6" /> {t("read")}
                </Link>
              </div>
            </div>
          </div>
        </section>

        <section data-hour="play" className="px-4 pb-[70svh]" aria-labelledby="play">
          <Window />
          <div className="mx-auto max-w-6xl">
            <div className="card-paper pointer-events-auto mx-auto mb-6 max-w-2xl p-6 text-center sm:p-8">
              <h2 id="play" className="text-4xl sm:text-5xl">
                {t("games.title")}
              </h2>
              <p className="mt-2 text-lg leading-snug">{t("games.text")}</p>
            </div>
            <div className="pointer-events-auto grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              {GAMES.map((g) => (
                <GameCard key={g.id} game={g} />
              ))}
            </div>
          </div>
        </section>

        <Stop hour="grow" side="left" title={t("grow.title")}>
          <p className="text-lg leading-snug">
            {t("grow.now")} <Doing locale={locale} />
          </p>
          <div className="my-5 rounded-3xl bg-sky/35 p-4">
            <AgeClock />
          </div>
          <ol className="space-y-3">
            {MILESTONES.map((m) => (
              <li key={m.title.en} className="flex gap-3.5">
                <span aria-hidden className="mt-1.5 size-4 shrink-0 rounded-full" style={{ background: m.colour }} />
                <span className="leading-snug">
                  <b className="block">{m.title[locale]}</b>
                  {m.note[locale]}
                </span>
              </li>
            ))}
          </ol>
        </Stop>

        <Stop hour="album" side="right" title={t("album.title")}>
          <p className="text-lg leading-snug">{t("album.text")}</p>
          <Album locale={locale} />
        </Stop>

        <Stop hour="friends" side="left" title={t("friends.title")}>
          <p className="text-lg leading-snug">{t("friends.text")}</p>
          <div className="mt-5 flex flex-wrap items-center gap-x-5 gap-y-3">
            <Link href="/paw-friends" className="btn-toy px-6 py-4 text-xl" style={{ "--c": "#17786a" } as React.CSSProperties}>
              <HeartHandshake className="size-6" /> {t("friends.help")}
            </Link>
            <Link href="/gift" className="min-h-11 content-center font-bold underline underline-offset-4">
              {t("friends.gift")}
            </Link>
          </div>
        </Stop>

        <Stop hour="night" side="right" title={t("night.title")} last>
          <p className="text-lg leading-snug">{t("night.text")}</p>
          <div className="mt-5 flex flex-wrap gap-3">
            <Link href="/story" className="btn-toy px-6 py-4 text-xl" style={{ "--c": "#5a46b8" } as React.CSSProperties}>
              <BookOpen className="size-6" /> {t("night.story")}
            </Link>
            <Link href={{ pathname: "/games/[slug]", params: { slug: GAMES.find((g) => g.id === "brush")!.slug[locale] } }} className="btn-toy px-6 py-4 text-xl" style={{ "--c": "#d9507c" } as React.CSSProperties}>
              {t("night.brush")}
            </Link>
          </div>
        </Stop>
      </main>
      <div className="relative z-10 bg-[linear-gradient(transparent,#121846_40%)]">
        <Footer night />
      </div>
      <SurpriseCount />
      <p className="pointer-events-none absolute left-1/2 top-[calc(100svh-4.2rem)] z-20 flex -translate-x-1/2 items-center gap-2 whitespace-nowrap rounded-full bg-[#fffdf8]/90 px-4 py-2 font-bold motion-reduce:hidden max-sm:top-[calc(100svh-7.4rem)]">
        {t("hint")} <ArrowDown className="size-5 animate-bounce" />
      </p>
    </>
  );
}

/** Nothing here: the world shows through, and can be touched. */
const Window = ({ short = false }: { short?: boolean }) => <div className={short ? "h-[52svh] landscape:h-[24svh]" : "h-[58svh]"} aria-hidden />;

function Stop({ hour, side, title, children, last = false }: { hour: string; side: "left" | "right"; title: string; children: ReactNode; last?: boolean }) {
  return (
    <section data-hour={hour} aria-label={title} className={cn("px-4", last ? "min-h-[108svh] pb-10" : "min-h-[190svh] landscape:min-h-[210svh]")}>
      <Window short />
      <div className="mx-auto max-w-6xl">
        <div className={cn("card-paper pointer-events-auto p-6 sm:p-8 landscape:w-[min(46%,33rem)]", side === "right" && "landscape:ml-auto")}>
          <h2 className="mb-3 text-4xl sm:text-5xl">{title}</h2>
          {children}
        </div>
      </div>
    </section>
  );
}
