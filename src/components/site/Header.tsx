import { useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import { Bow } from "./Bow";
import { LocaleSwitch } from "./LocaleSwitch";

export function Header() {
  const t = useTranslations("nav");
  return (
    <header className="pointer-events-none fixed inset-x-0 top-0 z-40 p-2.5 sm:p-4">
      <nav aria-label={t("label")} className="pointer-events-auto mx-auto flex max-w-6xl items-center gap-1 rounded-full bg-[#fffdf8] py-1.5 pl-3 pr-1.5 shadow-[0_.3rem_0_rgba(31,47,86,.12)] sm:gap-2 sm:pl-5">
        <Link href="/" className="mr-auto flex min-h-11 items-center gap-2.5 font-display text-lg font-extrabold leading-none sm:text-xl">
          <Bow className="h-7 w-auto" />
          <span className="pt-1 max-[380px]:sr-only">{t("name")}</span>
        </Link>
        <Link href="/games" className="flex min-h-11 items-center rounded-full px-3 font-bold hover:bg-sky/40 sm:px-4">
          {t("games")}
        </Link>
        <Link href="/story" className="flex min-h-11 items-center rounded-full px-3 font-bold hover:bg-sky/40 sm:px-4">
          {t("story")}
        </Link>
        <Link href="/parents" className="hidden min-h-11 items-center rounded-full px-4 font-bold hover:bg-sky/40 md:flex">
          {t("parents")}
        </Link>
        <LocaleSwitch />
      </nav>
    </header>
  );
}
