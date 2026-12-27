"use client";

import dynamic from "next/dynamic";
import { Sparkles } from "lucide-react";
import { useEffect, useState } from "react";
import { useTranslations } from "next-intl";
import { followScroll } from "@/components/world/scroll";
import { SURPRISES, useFound } from "@/components/world/surprises";
import type { Locale } from "@/i18n/routing";

const World = dynamic(() => import("@/components/world/World"), { ssr: false });

/** Can this device draw the world, and does its owner want things to move? */
function wanted() {
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return false;
  const canvas = document.createElement("canvas");
  const gl = canvas.getContext("webgl2");
  gl?.getExtension("WEBGL_lose_context")?.loseContext();
  return !!gl;
}

/**
 * The toy world behind the page. The page is complete without it: a painted sky and a still picture
 * are there from the first moment, and the world fades in when it has loaded.
 */
export function HomeWorld({ locale, photos }: { locale: Locale; photos: string[] }) {
  const [on, setOn] = useState(false);
  const [shown, setShown] = useState(false);
  useEffect(() => {
    const root = document.getElementById("day");
    if (!root) return;
    const stop = followScroll(root);
    const idle = window.setTimeout(() => setOn(wanted()), 150);
    return () => {
      stop();
      window.clearTimeout(idle);
    };
  }, []);
  useEffect(() => {
    if (!on) return;
    const timer = window.setInterval(() => {
      if (document.querySelector("#world canvas")) {
        window.clearInterval(timer);
        window.setTimeout(() => setShown(true), 500);
      }
    }, 100);
    return () => window.clearInterval(timer);
  }, [on]);
  return (
    <div id="world" className="fixed inset-0 z-0 bg-[linear-gradient(#63bff2,#ffe9cf)]">
      <picture>
        <source media="(orientation: portrait)" srcSet="/covers/home-tall.webp" />
        { }
        <img src="/covers/home-wide.webp" alt="" className="absolute inset-0 size-full object-cover" fetchPriority="high" />
      </picture>
      {on && <div className={`absolute inset-0 transition-opacity duration-700 ${shown ? "opacity-100" : "opacity-0"}`}><World locale={locale} photos={photos} /></div>}
    </div>
  );
}

/** "3 of 12 surprises": the hunt that runs through the whole page. */
export function SurpriseCount() {
  const t = useTranslations("home");
  const found = useFound().length;
  return (
    <p className="pop-in pointer-events-none fixed bottom-3 left-3 z-30 flex items-center gap-2 rounded-full bg-[#fffdf8] py-2 pl-3 pr-4 font-bold shadow-[0_.3rem_0_rgba(31,47,86,.14)] motion-reduce:hidden" key={found} role="status">
      <Sparkles className="size-5 text-red" />
      {found === SURPRISES.length ? t("allFound") : t("found", { n: found, all: SURPRISES.length })}
    </p>
  );
}
