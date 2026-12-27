import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";
import type { Locale } from "@/i18n/routing";
import { alternates } from "@/lib/seo";

type Props = { params: Promise<{ locale: string }> };
const SECTIONS = ["together", "screen", "private", "ai"] as const;
const AAP = "https://www.healthychildren.org/English/family-life/Media/Pages/helping-kids-thrive-in-a-digital-world-AAP-Policy-Explained.aspx";

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const locale = (await params).locale as Locale;
  const t = await getTranslations({ locale, namespace: "parents" });
  return { title: t("title"), description: t("text"), alternates: alternates(locale, "/parents") };
}

export default async function Parents({ params }: Props) {
  const locale = (await params).locale as Locale;
  setRequestLocale(locale);
  const t = await getTranslations("parents");
  return (
    <article className="mx-auto max-w-3xl">
      <h1 className="text-5xl sm:text-6xl">{t("title")}</h1>
      <p className="mt-3 text-xl leading-snug">{t("text")}</p>
      <div className="mt-8 space-y-5">
        {SECTIONS.map((s) => (
          <section key={s} className="card-paper p-6 sm:p-8">
            <h2 className="text-3xl">{t(`${s}.title`)}</h2>
            <div className="mt-3 space-y-3 text-lg leading-relaxed">
              {(t.raw(`${s}.lines`) as string[]).map((line) => (
                <p key={line}>{line}</p>
              ))}
              {s === "screen" && (
                <p>
                  <a href={AAP} className="font-bold underline underline-offset-4">
                    {t("screen.source")}
                  </a>
                </p>
              )}
            </div>
          </section>
        ))}
      </div>
    </article>
  );
}
