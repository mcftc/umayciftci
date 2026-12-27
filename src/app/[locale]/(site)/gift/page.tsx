import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { Copy } from "@/components/site/Copy";
import { Link } from "@/i18n/navigation";
import type { Locale } from "@/i18n/routing";
import { alternates } from "@/lib/seo";

type Props = { params: Promise<{ locale: string }> };
/** The family's account, as it has always been on this page. */
const ACCOUNT = { holder: "Bilal ÇİFTÇİ", bank: "Garanti BBVA", iban: "TR13 0006 2000 4880 0006 6373 09" };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const locale = (await params).locale as Locale;
  const t = await getTranslations({ locale, namespace: "gift" });
  return { title: t("title"), description: t("text"), alternates: alternates(locale, "/gift") };
}

export default async function Gift({ params }: Props) {
  const locale = (await params).locale as Locale;
  setRequestLocale(locale);
  const t = await getTranslations("gift");
  return (
    <article className="mx-auto max-w-2xl">
      <h1 className="text-5xl sm:text-6xl">{t("title")}</h1>
      <p className="mt-3 text-xl leading-snug">{t("text")}</p>
      <dl className="card-paper mt-7 space-y-4 p-6 text-lg sm:p-8">
        <div>
          <dt className="text-ink/75">{t("holder")}</dt>
          <dd className="font-bold">{ACCOUNT.holder}</dd>
        </div>
        <div>
          <dt className="text-ink/75">{t("bank")}</dt>
          <dd className="font-bold">{ACCOUNT.bank}</dd>
        </div>
        <div>
          <dt className="text-ink/75">IBAN</dt>
          <dd className="flex flex-wrap items-center gap-3 font-bold">
            <span>{ACCOUNT.iban}</span>
            <Copy text={ACCOUNT.iban.replaceAll(" ", "")} label={t("copy")} done={t("copied")} />
          </dd>
        </div>
      </dl>
      <p className="mt-6 text-lg leading-snug">
        {t("instead")}{" "}
        <Link href="/paw-friends" className="font-bold underline underline-offset-4">
          {t("paws")}
        </Link>
      </p>
    </article>
  );
}
