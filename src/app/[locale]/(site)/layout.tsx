import { setRequestLocale } from "next-intl/server";
import type { ReactNode } from "react";
import { Footer } from "@/components/site/Footer";
import { Header } from "@/components/site/Header";

/** Quiet pages for grown-ups: the same sky, a board-book page, a strip of gingham. */
export default async function SiteLayout({ children, params }: { children: ReactNode; params: Promise<{ locale: string }> }) {
  setRequestLocale((await params).locale);
  return (
    <div className="flex min-h-dvh flex-col bg-[linear-gradient(#8fd0f4,#dff3ff_60%,#fff0d2)]">
      <Header />
      <main className="mx-auto w-full max-w-6xl flex-1 px-4 pb-10 pt-24 sm:pt-28">{children}</main>
      <Footer />
      <div className="gingham h-5" aria-hidden />
    </div>
  );
}
