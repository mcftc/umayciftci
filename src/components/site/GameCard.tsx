import { useLocale, useTranslations } from "next-intl";
import type { GameInfo } from "@/game/registry";
import { Link } from "@/i18n/navigation";
import type { Locale } from "@/i18n/routing";

export function GameCard({ game, eager = false }: { game: GameInfo; eager?: boolean }) {
  const locale = useLocale() as Locale;
  const t = useTranslations("games");
  return (
    <Link href={{ pathname: "/games/[slug]", params: { slug: game.slug[locale] } }} className="group card-paper relative flex flex-col overflow-hidden transition-transform duration-300 hover:-translate-y-1.5 hover:rotate-[-.6deg] active:translate-y-1" style={{ "--c": game.colour } as React.CSSProperties}>
      <span className="relative block aspect-video overflow-hidden" style={{ background: game.colour }}>
        {/* Pictures of the games themselves, already the right size. */}
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={`/covers/${game.id}-s.webp`} alt="" width={640} height={360} loading={eager ? "eager" : "lazy"} className="size-full object-cover transition-transform duration-500 group-hover:scale-[1.06]" />
        <span className="absolute left-2.5 top-2.5 rounded-full bg-white px-3 pb-0.5 pt-1.5 font-display text-lg font-extrabold leading-none" title={t("age", { age: game.age })}>
          {game.age}+
        </span>
      </span>
      <span className="flex flex-1 flex-col p-4">
        <span className="font-display text-[1.45rem] font-extrabold leading-[1.05]">{game.name[locale]}</span>
        <span className="mt-1.5 leading-snug text-ink/80">{game.pitch[locale]}</span>
        <span className="mt-auto pt-3 text-sm font-bold" style={{ color: "color-mix(in oklab, var(--c) 62%, #10183a)" }}>
          {game.learns[locale]}
        </span>
      </span>
    </Link>
  );
}
