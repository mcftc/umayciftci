import { useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import { cn } from "@/lib/cn";

export function Footer({ night = false }: { night?: boolean }) {
  const t = useTranslations("footer");
  return (
    <footer className={cn("relative z-10 px-4 pb-8 pt-6 text-center", night ? "pb-24 text-white" : "text-ink")}>
      <nav aria-label={t("label")} className="flex flex-wrap justify-center gap-x-2">
        {(["/games", "/story", "/parents", "/paw-friends", "/gift"] as const).map((href) => (
          <Link key={href} href={href} className="flex min-h-11 items-center px-3 font-bold underline-offset-4 hover:underline">
            {t(href.slice(1))}
          </Link>
        ))}
      </nav>
      <p className="mt-2 opacity-85">{t("line")}</p>
    </footer>
  );
}
