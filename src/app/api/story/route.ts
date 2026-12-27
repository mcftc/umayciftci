import { streamText } from "ai";
import { z } from "zod";
import { isWish, storyPrompt } from "@/lib/story";
import { allow } from "@/lib/limit";

export const maxDuration = 45;

const Body = z.object({ pet: z.string().max(20), place: z.string().max(20), lesson: z.string().max(20), locale: z.enum(["tr", "en"]) });

/**
 * An open model through Vercel's AI Gateway, inside its free monthly allowance: when that is used up the
 * gateway refuses, nothing is billed, and the page falls back to its own story.
 */
const MODEL = process.env.STORY_MODEL ?? "openai/gpt-oss-120b";

export async function POST(request: Request) {
  const parsed = Body.safeParse(await request.json().catch(() => null));
  if (!parsed.success || !isWish(parsed.data)) return new Response("Bad request", { status: 400 });
  if (!allow(request)) return new Response("Too many stories", { status: 429 });
  const { locale, ...wish } = parsed.data;

  const result = streamText({
    model: MODEL,
    ...storyPrompt(wish, locale),
    temperature: 0.8,
    maxOutputTokens: 1800,
    maxRetries: 1,
    abortSignal: request.signal,
    onError: ({ error }) => console.error("story:", error instanceof Error ? error.message : error),
  });
  // Wait for the first words: if the writer is not there, the page should know now, not get an empty page.
  const reader = result.textStream[Symbol.asyncIterator]();
  const first = await reader.next().catch(() => ({ done: true as const, value: undefined }));
  if (first.done || !first.value) return new Response("The writer is asleep", { status: 503 });
  const encoder = new TextEncoder();
  const body = new ReadableStream<Uint8Array>({
    start: (c) => c.enqueue(encoder.encode(first.value)),
    async pull(c) {
      const next = await reader.next().catch(() => ({ done: true as const, value: undefined }));
      if (next.done) c.close();
      else c.enqueue(encoder.encode(next.value));
    },
  });
  return new Response(body, { headers: { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "no-store" } });
}
