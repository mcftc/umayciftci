"use client";

import dynamic from "next/dynamic";
import { Hand, Home, Play, RotateCcw, Users, Volume2, VolumeX } from "lucide-react";
import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore, type ComponentType } from "react";
import { useTranslations } from "next-intl";
import type { Locale } from "@/i18n/routing";
import { useRouter } from "@/i18n/navigation";
import { GAMES, gameById, type GameId } from "../registry";
import { initAudio, isMuted, onMuteChange, playMusic, setMuted, sfx, stopMusic } from "./audio";
import { LINES, type Line } from "./lines";
import { bestScore, keepBest, SessionContext, type Session } from "./session";
import { BigButton, RoundButton } from "./ui";
import { hush, loadVoice, sayLine } from "./voice";

/** Each game is its own download, fetched only on its own page. */
const load: Record<GameId, ComponentType> = {
  bubbles: dynamic(() => import("../games/bubbles"), { ssr: false }),
  house: dynamic(() => import("../games/house"), { ssr: false }),
  band: dynamic(() => import("../games/band"), { ssr: false }),
  tower: dynamic(() => import("../games/tower"), { ssr: false }),
  cafe: dynamic(() => import("../games/cafe"), { ssr: false }),
  draw: dynamic(() => import("../games/draw"), { ssr: false }),
  run: dynamic(() => import("../games/run"), { ssr: false }),
  brush: dynamic(() => import("../games/brush"), { ssr: false }),
};

const HOLD_MS = 700;

export function GameShell({ id, locale }: { id: GameId; locale: Locale }) {
  const game = gameById(id);
  const t = useTranslations("play");
  const router = useRouter();
  const [phase, setPhase] = useState<"start" | "play" | "end">("start");
  const [round, setRound] = useState(0);
  const [result, setResult] = useState<{ score?: number; unit?: string; record?: boolean }>({});
  const muted = useSyncExternalStore(onMuteChange, isMuted, () => false);

  const say = useCallback((line: Line, options?: { queue?: boolean }) => sayLine(locale, line, LINES[line][locale], options), [locale]);
  const finish = useCallback<Session["finish"]>(
    (r = {}) => {
      setResult({ ...r, record: r.score !== undefined && keepBest(id, r.score) });
      setPhase("end");
      sfx.cheer();
    },
    [id]
  );
  const session = useMemo<Session>(() => ({ locale, say, finish, tr: locale === "tr" }), [locale, say, finish]);

  useEffect(() => {
    const quiet = () => {
      if (document.hidden) {
        stopMusic();
        hush();
      }
    };
    document.addEventListener("visibilitychange", quiet);
    return () => {
      document.removeEventListener("visibilitychange", quiet);
      stopMusic();
      hush();
    };
  }, []);

  const start = () => {
    initAudio();
    void loadVoice(locale);
    if (game.song) playMusic(game.song);
    sfx.sparkle();
    setRound((r) => r + 1);
    setPhase("play");
    void say(game.intro);
    // A phone in full screen has no address bar for small fingers to find.
    if (window.matchMedia("(pointer: coarse)").matches) void document.documentElement.requestFullscreen?.().catch(() => {});
  };
  const leave = () => {
    if (document.fullscreenElement) void document.exitFullscreen().catch(() => {});
    router.push("/games");
  };

  const Game = load[id];
  const others = GAMES.filter((g) => g.id !== id).slice(0, 3);
  const best = phase === "end" ? bestScore(id) : 0;

  return (
    <SessionContext.Provider value={session}>
      <main className="fixed inset-0 touch-none select-none overflow-hidden overscroll-none" style={{ background: "#bfe6fa" }} data-phase={phase}>
        <h1 className="sr-only">{game.name[locale]}</h1>
        {phase !== "start" && <Game key={round} />}

        {phase !== "start" && (
          <div className="pointer-events-none absolute inset-x-0 top-0 z-20 flex justify-between p-3 sm:p-5">
            <HoldToLeave label={t("leave")} onLeave={leave} />
            <RoundButton label={muted ? t("soundOn") : t("soundOff")} onClick={() => setMuted(!muted)}>
              {muted ? <VolumeX /> : <Volume2 />}
            </RoundButton>
          </div>
        )}

        {phase === "start" && (
          <div className="absolute inset-0 grid touch-pan-y place-items-center overflow-y-auto p-4" style={{ background: game.colour }}>
            <div className="card-paper w-full max-w-2xl overflow-hidden">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={`/covers/${id}.webp`} alt="" width={1280} height={720} className="aspect-video w-full object-cover" />
              <div className="p-5 text-center sm:p-8">
                <p className="font-display text-4xl font-extrabold text-ink sm:text-5xl">{game.name[locale]}</p>
                <p className="mx-auto mt-2 max-w-[42ch] text-lg leading-snug text-ink/80">{game.pitch[locale]}</p>
                <BigButton colour={game.colour} onClick={start} className="mt-5 px-10 py-4 text-3xl" autoFocus>
                  <Play className="size-8 fill-current" /> {t("start")}
                </BigButton>
                <p className="mx-auto mt-6 flex max-w-[50ch] items-start gap-3 rounded-2xl bg-sky/30 p-4 text-left leading-snug">
                  <Users className="mt-0.5 size-6 shrink-0 text-teal" />
                  <span>
                    <b className="block">{t("together")}</b>
                    {game.together[locale]}
                  </span>
                </p>
                <button type="button" onClick={leave} className="mt-4 min-h-11 px-4 underline underline-offset-4">
                  {t("allGames")}
                </button>
              </div>
            </div>
          </div>
        )}

        {phase === "end" && (
          <div className="absolute inset-0 z-30 grid place-items-center overflow-y-auto bg-ink/35 p-4 backdrop-blur-[2px]">
            <div className="card-paper pop-in w-full max-w-lg p-6 text-center sm:p-8">
              <p className="font-display text-5xl font-extrabold text-red">{result.record ? t("record") : t("bravo")}</p>
              {result.score !== undefined && (
                <p className="mt-3 text-xl">
                  <b className="font-display text-6xl text-ink">{result.score}</b> {result.unit}
                  <span className="mt-1 block text-base text-ink/70">{t("best", { best })}</span>
                </p>
              )}
              <BigButton colour={game.colour} onClick={start} className="mt-6 px-8 py-4 text-2xl" autoFocus>
                <RotateCcw className="size-7" /> {t("again")}
              </BigButton>
              <div className="mt-6 grid grid-cols-3 gap-2">
                {others.map((g) => (
                  <a key={g.id} href={`/${locale}/${locale === "tr" ? "oyunlar" : "games"}/${g.slug[locale]}`} className="block text-sm font-bold leading-tight">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={`/covers/${g.id}.webp`} alt="" className="mb-1 aspect-video w-full rounded-xl object-cover" />
                    {g.name[locale]}
                  </a>
                ))}
              </div>
              <button type="button" onClick={leave} className="mt-4 min-h-11 px-4 underline underline-offset-4">
                {t("allGames")}
              </button>
            </div>
          </div>
        )}
      </main>
    </SessionContext.Provider>
  );
}

/** Small hands press everything. Leaving takes a short hold, and a tap explains that. */
function HoldToLeave({ label, onLeave }: { label: string; onLeave: () => void }) {
  const [held, setHeld] = useState(0);
  const [hint, setHint] = useState(false);
  const timer = useRef(0);
  const began = useRef(0);
  const stop = () => {
    cancelAnimationFrame(timer.current);
    if (began.current && performance.now() - began.current < HOLD_MS) {
      setHint(true);
      window.setTimeout(() => setHint(false), 1800);
    }
    began.current = 0;
    setHeld(0);
  };
  const begin = () => {
    began.current = performance.now();
    const frame = () => {
      const k = (performance.now() - began.current) / HOLD_MS;
      setHeld(Math.min(1, k));
      if (k >= 1) {
        began.current = 0;
        onLeave();
      } else timer.current = requestAnimationFrame(frame);
    };
    timer.current = requestAnimationFrame(frame);
  };
  return (
    <div className="flex items-center gap-3">
      <RoundButton
        label={label}
        onPointerDown={begin}
        onPointerUp={stop}
        onPointerLeave={stop}
        onPointerCancel={stop}
        onContextMenu={(e) => e.preventDefault()}
        onKeyDown={(e) => (e.key === "Enter" || e.key === " ") && onLeave()}
        style={{ background: `conic-gradient(var(--color-red) ${held * 360}deg, #fff 0)` }}
      >
        <span className="grid size-11 place-items-center rounded-full bg-white sm:size-13">
          <Home />
        </span>
      </RoundButton>
      {hint && (
        <span role="status" className="pop-in flex items-center gap-2 rounded-full bg-white px-4 py-2 font-bold">
          <Hand className="size-5" /> {label}
        </span>
      )}
    </div>
  );
}
