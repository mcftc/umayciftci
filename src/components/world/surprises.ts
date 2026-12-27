"use client";

import { useSyncExternalStore } from "react";

/** Things in the world that do something when touched. Found ones are remembered on this device. */
export const SURPRISES = ["umay", "letters", "sun", "cloud", "balloon", "train", "tree", "giraffe", "cat", "dog", "rocket", "moon"] as const;
export type Surprise = (typeof SURPRISES)[number];

const KEY = "umay:surprises";
const NONE: Surprise[] = [];
let found: Surprise[] = NONE;
let read = false;
const listeners = new Set<() => void>();

function current() {
  if (!read && typeof window !== "undefined") {
    read = true;
    try {
      const kept = (JSON.parse(localStorage.getItem(KEY) ?? "[]") as Surprise[]).filter((s) => SURPRISES.includes(s));
      if (kept.length) found = kept;
    } catch {}
  }
  return found;
}

/** Returns true the first time somebody finds it. */
export function find(surprise: Surprise): boolean {
  if (current().includes(surprise)) return false;
  found = [...found, surprise];
  try {
    localStorage.setItem(KEY, JSON.stringify(found));
  } catch {}
  listeners.forEach((l) => l());
  return true;
}

export const useFound = () =>
  useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => void listeners.delete(l);
    },
    current,
    () => NONE
  );
