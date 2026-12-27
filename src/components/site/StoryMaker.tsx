"use client";

import { BookOpen, Pause, Volume2 } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import type { Locale } from "@/i18n/routing";
import { cn } from "@/lib/cn";
import { LESSONS, PETS, PLACES, shelfStory, withName, type Wish } from "@/lib/story";

const NAME_KEY = "umay:story-name";
const PLACE_LOOK: Record<string, string> = { forest: "#2f8f63", moon: "#5a55b0", sea: "#1f86b8", cloud: "#6aa6e8" };

export function StoryMaker({ locale }: { locale: Locale }) {
  const t = useTranslations("story");
  const [name, setName] = useState("");
  const [wish, setWish] = useState<Wish>({ pet: "bunny", place: "forest", lesson: "sleep" });
  const [text, setText] = useState("");
  const [state, setState] = useState<"idle" | "writing" | "done">("idle");
  const [reading, setReading] = useState(false);
  const page = useRef<HTMLElement>(null);
  const abort = useRef<AbortController | null>(null);

  useEffect(() => {
    // Remembered on this device only.
    const timer = window.setTimeout(() => {
      try {
        setName(localStorage.getItem(NAME_KEY) ?? "");
      } catch {}
    }, 0);
    return () => {
      window.clearTimeout(timer);
      abort.current?.abort();
      window.speechSynthesis?.cancel();
    };
  }, []);

  const hero = name.trim() || t("defaultName");

  async function write() {
    abort.current?.abort();
    window.speechSynthesis?.cancel();
    setReading(false);
    const control = (abort.current = new AbortController());
    try {
      localStorage.setItem(NAME_KEY, name.trim());
    } catch {}
    setText("");
    setState("writing");
    window.setTimeout(() => page.current?.scrollIntoView({ behavior: "smooth", block: "start" }), 60);
    let story = "";
    try {
      const response = await fetch("/api/story", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ ...wish, locale }), signal: control.signal });
      if (!response.ok || !response.body) throw new Error(String(response.status));
      const reader = response.body.pipeThrough(new TextDecoderStream()).getReader();
      for (;;) {
        const { done, value } = await reader.read();
        if (done) break;
        story += value;
        setText(story);
      }
      if (story.length < 300) throw new Error("short");
    } catch {
      if (control.signal.aborted) return;
      setText(shelfStory(wish, locale));
    }
    setState("done");
  }

  function read() {
    const synth = window.speechSynthesis;
    if (!synth) return;
    if (reading) {
      synth.cancel();
      setReading(false);
      return;
    }
    synth.cancel();
    const lang = locale === "tr" ? "tr" : "en";
    const voice = synth.getVoices().find((v) => v.lang.toLowerCase().startsWith(lang));
    const parts = withName(text, hero).split(/\n+/).filter(Boolean);
    parts.forEach((p, i) => {
      const u = new SpeechSynthesisUtterance(p);
      u.lang = locale === "tr" ? "tr-TR" : "en-US";
      if (voice) u.voice = voice;
      u.rate = 0.85;
      if (i === parts.length - 1) u.onend = () => setReading(false);
      synth.speak(u);
    });
    setReading(true);
  }

  const [title, ...rest] = withName(text, hero).replace(/^[#*\s]+/, "").split(/\n+/).filter(Boolean);
  return (
    <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,26rem)_1fr]">
      <form
        className="card-paper space-y-6 p-5 sm:p-7"
        onSubmit={(e) => {
          e.preventDefault();
          void write();
        }}
      >
        <label className="block">
          <span className="font-bold">{t("name")}</span>
          <input value={name} onChange={(e) => setName(e.target.value.slice(0, 24))} placeholder={t("defaultName")} autoComplete="off" className="mt-2 h-14 w-full rounded-2xl border-2 border-ink/25 bg-white px-4 text-xl" />
          <span className="mt-1.5 block text-sm">{t("nameNote")}</span>
        </label>
        <Pick label={t("pet")}>
          <div className="grid grid-cols-3 gap-2">
            {PETS.map((p) => (
              <Option key={p.id} on={wish.pet === p.id} onPick={() => setWish({ ...wish, pet: p.id })} className="flex-col py-2">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={`/covers/pet-${p.id}.webp`} alt="" width={96} height={96} className="size-16" />
                {p.label[locale]}
              </Option>
            ))}
          </div>
        </Pick>
        <Pick label={t("place")}>
          <div className="grid grid-cols-2 gap-2">
            {PLACES.map((p) => (
              <Option key={p.id} on={wish.place === p.id} onPick={() => setWish({ ...wish, place: p.id })}>
                <span aria-hidden className="size-5 shrink-0 rounded-full" style={{ background: PLACE_LOOK[p.id] }} />
                {p.label[locale]}
              </Option>
            ))}
          </div>
        </Pick>
        <Pick label={t("lesson")}>
          <div className="grid grid-cols-2 gap-2">
            {LESSONS.map((p) => (
              <Option key={p.id} on={wish.lesson === p.id} onPick={() => setWish({ ...wish, lesson: p.id })}>
                {p.label[locale]}
              </Option>
            ))}
          </div>
        </Pick>
        <button type="submit" disabled={state === "writing"} className="btn-toy w-full px-6 py-5 text-2xl disabled:opacity-70" style={{ "--c": "#5a46b8" } as React.CSSProperties}>
          <BookOpen className="size-7" /> {state === "writing" ? t("writing") : text ? t("another") : t("write")}
        </button>
      </form>

      <article ref={page} aria-live="polite" aria-busy={state === "writing"} className="relative min-h-[28rem] scroll-mt-24 overflow-hidden rounded-[2rem] bg-[#1a2050] p-6 text-[#fff6e0] shadow-[0_.5rem_0_rgba(18,24,70,.35)] sm:p-10">
        {title ? (
          <>
            <h2 className="mb-5 text-3xl text-sun sm:text-4xl">{title}</h2>
            <div className="max-w-[60ch] space-y-4 text-xl leading-relaxed sm:text-2xl sm:leading-relaxed">
              {rest.map((p, i) => (
                <p key={i}>{p}</p>
              ))}
            </div>
            {state === "done" && (
              <button type="button" onClick={read} className="btn-toy mt-8 px-6 py-4 text-xl" style={{ "--c": "#17786a" } as React.CSSProperties}>
                {reading ? <Pause className="size-6" /> : <Volume2 className="size-6" />} {t(reading ? "stop" : "listen")}
              </button>
            )}
          </>
        ) : (
          <div className="grid min-h-[24rem] place-items-center text-center">
            <div>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src="/covers/night.webp" alt="" width={900} height={1000} className="mx-auto h-64 w-56 rounded-[1.75rem] object-cover" />
              <p className="mx-auto mt-5 max-w-[32ch] text-xl leading-snug">{state === "writing" ? t("wait") : t("empty")}</p>
            </div>
          </div>
        )}
      </article>
    </div>
  );
}

function Pick({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <fieldset>
      <legend className="mb-2 font-bold">{label}</legend>
      {children}
    </fieldset>
  );
}

function Option({ on, onPick, className, children }: { on: boolean; onPick: () => void; className?: string; children: React.ReactNode }) {
  return (
    <button type="button" aria-pressed={on} onClick={onPick} className={cn("flex min-h-13 items-center justify-center gap-2 rounded-2xl bg-sky/30 px-2.5 font-bold leading-tight transition active:scale-95 aria-pressed:bg-ink aria-pressed:text-white", className)}>
      {children}
    </button>
  );
}
