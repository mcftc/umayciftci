"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import { useTranslations } from "next-intl";
import type { Locale } from "@/i18n/routing";
import { ageAt, BIRTH, DOING } from "@/lib/umay";

const everySecond = (l: () => void) => {
  const id = window.setInterval(l, 1000);
  return () => window.clearInterval(id);
};
const seconds = () => Math.floor(Date.now() / 1000);

/** How long she has been in the world, counting. */
export function AgeClock() {
  const t = useTranslations("home");
  const now = useSyncExternalStore(everySecond, seconds, () => 0);
  const age = now ? ageAt(new Date(now * 1000)) : null;
  const rest = now ? now - Math.floor(BIRTH.getTime() / 1000) : 0;
  const cell = (n: number | null, unit: string) => (
    <span className="flex flex-col items-center">
      <b className="font-display text-3xl font-extrabold leading-none sm:text-4xl">{n ?? "–"}</b>
      <span className="text-sm">{t(`unit.${unit}`)}</span>
    </span>
  );
  return (
    <p role="timer" aria-label={t("clock")} className="flex gap-4 sm:gap-6">
      {cell(age && age.years, "year")}
      {cell(age && age.months, "month")}
      {cell(age && age.days, "day")}
      {cell(age && Math.floor((rest % 86400) / 3600), "hour")}
      {cell(age && Math.floor((rest % 3600) / 60), "minute")}
      {cell(age && rest % 60, "second")}
    </p>
  );
}

/** What she might be doing right now. */
export function Doing({ locale }: { locale: Locale }) {
  const [i, setI] = useState(0);
  useEffect(() => {
    const id = window.setInterval(() => setI((n) => (n + 1 + Math.floor(Math.random() * (DOING.length - 1))) % DOING.length), 4200);
    return () => window.clearInterval(id);
  }, []);
  return (
    <span key={i} className="pop-in inline-block font-bold">
      {DOING[i][locale]}
    </span>
  );
}
