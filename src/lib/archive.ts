import { del, list } from "@vercel/blob";
import { timingSafeEqual } from "node:crypto";

/** The guest book and guest list of Umay's first birthday (2026), kept for the family. Nothing new is written. */
export type GuestNote = { id: string; name: string; message: string; at: number };
export type Guest = { id: string; firstName: string; lastName: string; at: number };

async function entries<T extends { at: number }>(prefix: string): Promise<(T & { url: string })[]> {
  const { blobs } = await list({ prefix });
  const all = await Promise.all(
    blobs.map(async ({ url }) => {
      const response = await fetch(url, { cache: "no-store" }).catch(() => null);
      return response?.ok ? { ...((await response.json()) as T), url } : null;
    })
  );
  return all.filter((e): e is Awaited<typeof e> & { at: number; url: string } & T => !!e && typeof e.at === "number").sort((a, b) => b.at - a.at);
}
export const notes = () => entries<GuestNote>("guestbook/");
export const guests = () => entries<Guest>("rsvp/");
export const removeNote = (url: string) => del(url);

/** The family's key, from the link they keep. Closed when none is set. */
export function isFamily(key: string | null | undefined): boolean {
  const real = process.env.ADMIN_KEY;
  if (!real || !key) return false;
  const a = Buffer.from(key);
  const b = Buffer.from(real);
  return a.length === b.length && timingSafeEqual(a, b);
}
