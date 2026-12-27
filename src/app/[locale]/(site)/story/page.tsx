import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { StoryMaker } from "@/components/site/StoryMaker";
import type { Locale } from "@/i18n/routing";
import { alternates } from "@/lib/seo";

type Props = { params: Promise<{ locale: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const locale = (await params).locale as Locale;
  const t = await getTranslations({ locale, namespace: "story" });
  return { title: t("title"), description: t("text"), alternates: alternates(locale, "/story") };
}

export default async function Story({ params }: Props) {
  const locale = (await params).locale as Locale;
  setRequestLocale(locale);
  const t = await getTranslations("story");
  return (
    <>
      <h1 className="text-5xl sm:text-7xl">{t("title")}</h1>
      <p className="mb-8 mt-3 max-w-[60ch] text-xl leading-snug">{t("text")}</p>
      <StoryMaker locale={locale} />
      <p className="mt-5 text-ink/85">{t("note")}</p>
    </>
  );
}
