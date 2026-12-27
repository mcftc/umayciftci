import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { ExternalLink } from "lucide-react";
import type { Locale } from "@/i18n/routing";
import { alternates } from "@/lib/seo";

type Props = { params: Promise<{ locale: string }> };
const DONATE = "https://fonzip.com/haytap/bagis";

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const locale = (await params).locale as Locale;
  const t = await getTranslations({ locale, namespace: "paws" });
  return { title: t("title"), description: t("text"), alternates: alternates(locale, "/paw-friends") };
}

export default async function PawFriends({ params }: Props) {
  const locale = (await params).locale as Locale;
  setRequestLocale(locale);
  const t = await getTranslations("paws");
  return (
    <article className="mx-auto grid max-w-5xl items-center gap-8 md:grid-cols-[1.1fr_1fr]">
      <div>
        <h1 className="text-5xl sm:text-6xl">{t("title")}</h1>
        <p className="mt-4 text-xl leading-snug">{t("text")}</p>
        <ul className="mt-6 space-y-3 text-lg leading-snug">
          {(t.raw("today") as string[]).map((line) => (
            <li key={line} className="rounded-3xl bg-[#fffdf8] px-5 py-3.5">
              {line}
            </li>
          ))}
        </ul>
        <a href={DONATE} target="_blank" rel="noopener noreferrer" className="btn-toy mt-7 px-7 py-5 text-2xl" style={{ "--c": "#17786a" } as React.CSSProperties}>
          {t("donate")} <ExternalLink className="size-6" />
        </a>
        <p className="mt-3 text-ink/80">{t("note")}</p>
      </div>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src="/covers/friends.webp" alt="" width={900} height={1000} className="card-paper w-full border-8 border-white object-cover" />
    </article>
  );
}
