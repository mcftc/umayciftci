# Umay'ın Dünyası (umayciftci.com)

A family site for Umay (born 2 September 2025) that other families use too: a scroll-driven 3D home page
and eight narrated 3D games a parent plays together with a child of 1–6. Turkish first, English second.

## Rules that must hold
- **Children first:** no ads, no accounts, no losing, nothing that needs reading. Touch targets ≥ 56 px in
  games. Leaving a game takes a press-and-hold. No links to money or other sites inside a game.
- **Nothing about a child leaves the device.** Camera (hands), microphone (blowing) and drawings are read
  in the browser with models served from `/ml`. The story API gets choices only; the name is put in on the
  page (`NAME_MARK`). Scores, stars and the island live in `localStorage` (`umay:*`).
- **Gemini API must not run in the site:** its terms forbid services for under-18s. It is used offline to
  record the narrator (`scripts/voice.mjs`), nothing else.
- Facts about Umay come from `src/lib/umay.ts` only.

## Map
- `src/app/[locale]/(home)` the day page · `(site)` quiet pages · `(play)/games/[slug]` full-screen games
- `src/components/world` the 3D world behind the home page (`scroll.ts` says which hour it is)
- `src/game/kit` the toy engine: `toy.ts` (the one material, rim light, `bend`), `Umay.tsx`, `Model.tsx`
  (kit models + pets), `plants.tsx`, `Stage.tsx` (canvas, light, camera), `audio.ts` (all sound is
  synthesised), `voice.ts` + `lines.ts` (narrator), `GameShell.tsx` (start, leave, end)
- `src/game/registry.ts` the shelf; `src/game/games/<id>` one folder per game, loaded only on its page
- `messages/*.json` interface texts; texts that belong to data are `{ tr, en }` next to the data

## Adding a game
1. An entry in `registry.ts`, a line in `GameShell.tsx`'s `load`, a folder in `games/`.
2. New narrator lines in `lines.ts`, then `GEMINI_API_KEY=… node scripts/voice.mjs` (records only new ones;
   the daily allowance counts requests, so lines are read in batches and cut apart).
3. `node scripts/covers.mjs <id>` against `next dev -p 3300` for its cover.

## Gotchas
- `kit/debug.ts#expose` gives the scripts a handle (`window.__run` …) in development only.
- Parts of a scene that leave the screen are unmounted by `<Stop>`; a frame loop must live inside the scene
  component, or it runs on with empty refs.
- WebGLRenderer on purpose: three's WebGPURenderer was slower with many small meshes when this was built.
- `npm run ml` (before dev and build) copies the AI runtimes from `node_modules` to `public/ml/run`.
- `/tr/yonet?key=ADMIN_KEY` is the family's archive of the 2026 birthday guest book (Vercel Blob).
- Story model: `STORY_MODEL` (default an open model on Vercel AI Gateway's free allowance). When it does not
  answer, the page tells its own story from `src/lib/story.ts`.
