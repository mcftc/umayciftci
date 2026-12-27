"use client";

import { createContext, useContext } from "react";
import type { Locale } from "@/i18n/routing";
import type { Line } from "./lines";

/** What the shell gives to a game. */
export interface Session {
  locale: Locale;
  say: (line: Line, options?: { queue?: boolean }) => Promise<void>;
  /** The round is over: shows the closing card. `score` is compared with the best on this device. */
  finish: (result?: { score?: number; unit?: string }) => void;
  tr: boolean;
}
export const SessionContext = createContext<Session | null>(null);
export function useSession(): Session {
  const session = useContext(SessionContext);
  if (!session) throw new Error("A game must run inside <GameShell>");
  return session;
}

const KEY = (id: string) => `umay:best:${id}`;
/** Best scores live on this device only; nothing about a child is sent anywhere. */
export function bestScore(id: string): number {
  try {
    return Number(localStorage.getItem(KEY(id)) ?? 0);
  } catch {
    return 0;
  }
}
export function keepBest(id: string, score: number): boolean {
  if (score <= bestScore(id)) return false;
  try {
    localStorage.setItem(KEY(id), String(score));
  } catch {}
  return true;
}
