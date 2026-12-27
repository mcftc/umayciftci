"use client";

import { useFrame } from "@react-three/fiber";
import { Eraser, Lightbulb, Sparkles, Undo2 } from "lucide-react";
import { useCallback, useEffect, useMemo, useRef, useState, type RefObject } from "react";
import { useTranslations } from "next-intl";
import * as THREE from "three";
import { sfx } from "../../kit/audio";
import { burst, Confetti } from "../../kit/fx";
import { LINES, type Line } from "../../kit/lines";
import { clamp, damp, pick, seeded, springOut } from "../../kit/math";
import { Model, Pet } from "../../kit/Model";
import { LEARN } from "../../kit/palette";
import { G, Parts, type Part } from "../../kit/parts";
import { Plants, type PlantKind } from "../../kit/plants";
import { Cloud, Shade, Sun } from "../../kit/scenery";
import { useSession } from "../../kit/session";
import { Light, Shot, Sky, Stage, useTall } from "../../kit/Stage";
import { Teddy } from "../../kit/Teddy";
import { toy } from "../../kit/toy";
import { Umay, umayControls } from "../../kit/Umay";
import { guess, loadGuesser, type Guess, type Stroke } from "./guess";
import { IDEAS, THINGS, type Thing } from "./things";

const KEEP = "umay:island";
/** The island is full after this many; the oldest makes room. */
const ROOM = 22;
const SURE = 0.34;

interface Resident {
  id: number;
  thing: string;
  fresh?: boolean;
}

function remembered(): Resident[] {
  try {
    return (JSON.parse(localStorage.getItem(KEEP) ?? "[]") as Resident[]).filter((r) => THINGS[r.thing]).map((r) => ({ id: r.id, thing: r.thing }));
  } catch {
    return [];
  }
}

export default function Draw() {
  const t = useTranslations("draw");
  const { locale, say, finish } = useSession();
  const [island, setIsland] = useState<Resident[]>(remembered);
  const [strokes, setStrokes] = useState<Stroke[]>([]);
  const [guesses, setGuesses] = useState<Guess[]>([]);
  const [thinking, setThinking] = useState(false);
  const [idea, setIdea] = useState<string | null>(null);
  const [made, setMade] = useState(0);
  const umay = useRef(umayControls("idle"));
  const latest = useRef(0);

  useEffect(() => void loadGuesser().catch(() => {}), []);
  useEffect(() => {
    try {
      localStorage.setItem(KEEP, JSON.stringify(island.map(({ id, thing }) => ({ id, thing }))));
    } catch {}
  }, [island]);

  /** Looks at the drawing a moment after the finger lifts. */
  useEffect(() => {
    const turn = ++latest.current;
    if (!strokes.length) return;
    const timer = window.setTimeout(async () => {
      setThinking(true);
      try {
        const found = await guess(strokes);
        if (turn === latest.current) setGuesses(found);
      } catch {
        if (turn === latest.current) setGuesses([]);
      }
      if (turn === latest.current) setThinking(false);
    }, 320);
    return () => window.clearTimeout(timer);
  }, [strokes]);

  const change = (next: Stroke[]) => {
    setStrokes(next);
    if (!next.length) setGuesses([]);
  };

  const alive = useCallback(
    (thing: string) => {
      setIsland((list) => [...list, { id: Date.now(), thing, fresh: true }].slice(-ROOM));
      setStrokes([]);
      setGuesses([]);
      setIdea(null);
      setMade((n) => n + 1);
      sfx.sparkle();
      window.setTimeout(() => sfx.boing(4), 350);
      void say("drawAlive");
      const line = `it_${thing.replace(/[^a-z]/g, "_")}`;
      if (line in LINES) void say(line as Line, { queue: true });
      umay.current.pose = "cheer";
      window.setTimeout(() => (umay.current.pose = "idle"), 1600);
    },
    [say]
  );

  const best = guesses[0];
  return (
    <div className="absolute inset-0 flex flex-col-reverse bg-[#8fd3f7] landscape:flex-row-reverse">
      <section className="relative z-10 flex min-h-0 basis-[56%] flex-col gap-2 p-3 pb-[max(.75rem,env(safe-area-inset-bottom))] landscape:basis-[46%] landscape:py-5 landscape:pr-5 landscape:pt-24">
        <Paper strokes={strokes} onChange={change} idea={idea ? THINGS[idea].name[locale] : null} hint={t("hint")} />
        <div className="flex min-h-15 items-center justify-center gap-2" aria-live="polite">
          {!strokes.length && (
            <button
              type="button"
              className="btn-toy px-6 py-4 text-xl"
              style={{ "--c": "#8f6fe0" } as React.CSSProperties}
              onClick={() => {
                sfx.tap();
                setIdea(pick(IDEAS.filter((i) => i !== idea)));
              }}
            >
              <Lightbulb className="size-6" /> {t("idea")}
            </button>
          )}
          {!!strokes.length && !guesses.length && <span className="font-bold">{t(thinking ? "thinking" : "more")}</span>}
          {best && (
            <>
              <button key={best.thing} type="button" className="btn-toy pop-in px-6 py-4 text-2xl" style={{ "--c": best.sure > SURE ? "#e5383b" : "#ff8a3d" } as React.CSSProperties} onClick={() => alive(best.thing)}>
                <Sparkles className="size-6" /> {THINGS[best.thing].name[locale]}!
              </button>
              {guesses.slice(1).map((g) => (
                <button key={g.thing} type="button" className="min-h-12 rounded-full bg-white px-4 font-bold shadow-[0_3px_0_rgba(31,47,86,.18)] active:translate-y-0.5" onClick={() => alive(g.thing)}>
                  {THINGS[g.thing].name[locale]}
                </button>
              ))}
            </>
          )}
        </div>
      </section>
      <section className="relative min-h-0 flex-1">
        <Stage>
          <Sky top="#4fb0ee" bottom="#d9f3ff" />
          <Light sun={[4, 9, 6]} reach={6.5} ambient={0.9} />
          <View />
          <Island residents={island} umay={umay} />
          <Confetti />
        </Stage>
        {made > 2 && (
          <button type="button" onClick={() => finish({ score: island.length, unit: t("residents") })} className="absolute bottom-3 left-1/2 min-h-11 -translate-x-1/2 rounded-full bg-white/85 px-5 font-bold">
            {t("done")}
          </button>
        )}
      </section>
    </div>
  );
}

function View() {
  const tall = useTall();
  return <Shot at={[0, tall ? 6 : 5.4, 10]} look={[0, 0.55, 0]} width={7.4} fov={34} />;
}

/** The sheet of paper: a thick crayon that changes colour with every line. */
function Paper({ strokes, onChange, idea, hint }: { strokes: Stroke[]; onChange: (s: Stroke[]) => void; idea: string | null; hint: string }) {
  const t = useTranslations("draw");
  const canvas = useRef<HTMLCanvasElement>(null!);
  const current = useRef<Stroke | null>(null);

  const paint = useCallback((list: Stroke[]) => {
    const el = canvas.current;
    if (!el) return;
    const ratio = Math.min(2, window.devicePixelRatio);
    const { width, height } = el.getBoundingClientRect();
    if (el.width !== Math.round(width * ratio) || el.height !== Math.round(height * ratio)) {
      el.width = Math.round(width * ratio);
      el.height = Math.round(height * ratio);
    }
    const ctx = el.getContext("2d")!;
    ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
    ctx.clearRect(0, 0, width, height);
    ctx.lineCap = ctx.lineJoin = "round";
    ctx.lineWidth = Math.max(9, Math.min(width, height) * 0.032);
    list.forEach((s, n) => {
      ctx.strokeStyle = LEARN[n % LEARN.length].hex;
      ctx.beginPath();
      s.forEach((p, i) => {
        if (!i) return ctx.moveTo(p.x, p.y);
        const before = s[i - 1];
        ctx.quadraticCurveTo(before.x, before.y, (before.x + p.x) / 2, (before.y + p.y) / 2);
      });
      if (s.length === 1) ctx.lineTo(s[0].x + 0.1, s[0].y);
      ctx.stroke();
    });
  }, []);
  useEffect(() => {
    paint(strokes);
    const again = () => paint(strokes);
    window.addEventListener("resize", again);
    return () => window.removeEventListener("resize", again);
  }, [paint, strokes]);

  const at = (e: React.PointerEvent) => {
    const box = canvas.current.getBoundingClientRect();
    return { x: e.clientX - box.left, y: e.clientY - box.top };
  };
  const lift = () => {
    if (!current.current) return;
    onChange([...strokes, current.current]);
    current.current = null;
  };
  return (
    <div className="relative min-h-0 flex-1 overflow-hidden rounded-[2rem] bg-[#fffdf8] shadow-[0_.4rem_0_rgba(31,47,86,.16)]" style={{ backgroundImage: "radial-gradient(rgba(31,47,86,.1) 1.5px, transparent 1.6px)", backgroundSize: "26px 26px" }}>
      {!strokes.length && (
        <p className="pointer-events-none absolute inset-0 grid place-items-center px-6 text-center font-display text-3xl font-extrabold text-ink/35 sm:text-4xl">{idea ? t("draw", { thing: idea }) : hint}</p>
      )}
      <canvas
        ref={canvas}
        role="img"
        aria-label={hint}
        className="absolute inset-0 size-full touch-none"
        onPointerDown={(e) => {
          if (current.current) return;
          e.currentTarget.setPointerCapture(e.pointerId);
          current.current = [at(e)];
          sfx.tap();
          paint([...strokes, current.current]);
        }}
        onPointerMove={(e) => {
          if (!current.current) return;
          const p = at(e);
          const last = current.current[current.current.length - 1];
          if (Math.hypot(p.x - last.x, p.y - last.y) < 3) return;
          current.current.push(p);
          paint([...strokes, current.current]);
        }}
        onPointerUp={lift}
        onPointerCancel={lift}
      />
      {!!strokes.length && (
        <div className="absolute right-3 top-3 flex flex-col gap-2">
          <button type="button" aria-label={t("undo")} onClick={() => onChange(strokes.slice(0, -1))} className="grid size-12 place-items-center rounded-full bg-ink/8 active:bg-ink/20">
            <Undo2 />
          </button>
          <button type="button" aria-label={t("clear")} onClick={() => onChange([])} className="grid size-12 place-items-center rounded-full bg-ink/8 active:bg-ink/20">
            <Eraser />
          </button>
        </div>
      )}
    </div>
  );
}

/** Where each newcomer goes: a sunflower spiral on the grass, a ring in the sky. */
function seat(index: number, kind: Thing["kind"]): [number, number, number] {
  const a = index * 2.39996;
  if (kind === "sky") return [Math.cos(a) * 3.4, 2.7 + (index % 3) * 0.45, -1.4 - Math.abs(Math.sin(a)) * 1.2];
  const r = 0.95 + Math.sqrt((index % ROOM) / ROOM) * 2.1;
  return [Math.cos(a) * r, 0, Math.sin(a) * r * 0.86];
}

function Island({ residents, umay }: { residents: Resident[]; umay: RefObject<ReturnType<typeof umayControls>> }) {
  const sea = useRef<THREE.Mesh>(null!);
  const parts = useMemo<Part[]>(() => {
    const sand = toy("#f3d9a0", { roughness: 0.95 });
    const grass = toy("#93d480", { roughness: 0.95 });
    const r = seeded(4);
    return [
      { geo: G.ball, mat: sand, at: [0, -0.42, 0], size: [4.1, 0.44, 3.7] },
      { geo: G.ball, mat: grass, at: [0, -0.36, 0], size: [3.65, 0.42, 3.25] },
      ...Array.from({ length: 9 }, (_, i): Part => {
        const a = (i / 9) * 6.28 + r();
        return { geo: G.ball, mat: sand, at: [Math.cos(a) * 3.5, -0.42, Math.sin(a) * 3.2], size: [0.9, 0.34, 0.8] };
      }),
    ];
  }, []);
  const water = useMemo(
    () =>
      new THREE.ShaderMaterial({
        uniforms: { time: { value: 0 } },
        vertexShader: "varying vec2 p; void main(){ p = position.xy; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }",
        fragmentShader: `uniform float time; varying vec2 p;
          void main(){
            float d = length(p*vec2(1.,1.1));
            float foam = smoothstep(.09, .0, abs(fract(d*.55 - time*.12) - .5) - .02) * smoothstep(7.5, 4., d);
            float w = sin(p.x*2.2 + time)*sin(p.y*2.6 - time*.8);
            vec3 c = mix(vec3(.24,.69,.86), vec3(.42,.83,.93), smoothstep(9., 3.5, d) + w*.06);
            gl_FragColor = vec4(mix(c, vec3(1.), foam*.45), 1.);
            #include <colorspace_fragment>
          }`,
      }),
    []
  );
  useFrame(({ clock }) => void (water.uniforms.time.value = clock.elapsedTime));
  return (
    <>
      <mesh ref={sea} rotation-x={-Math.PI / 2} position-y={-0.45} material={water}>
        <circleGeometry args={[30, 48]} />
      </mesh>
      <Parts list={parts} />
      <Umay controls={umay} position={[0, 0.03, 0.15]} scale={1.1} />
      {residents.map((r, i) => (
        <Newcomer key={r.id} resident={r} index={i} />
      ))}
    </>
  );
}

function Newcomer({ resident, index }: { resident: Resident; index: number }) {
  const thing = THINGS[resident.thing];
  const ref = useRef<THREE.Group>(null!);
  const home = useMemo(() => seat(index, thing.kind), [index, thing.kind]);
  const s = useRef({ t: resident.fresh ? 0 : 9, spin: 0, landed: !resident.fresh, x: home[0], z: home[2], goal: home as number[], rest: index, turn: 0 });
  const walks = thing.kind === "pet";
  const [walking, setWalking] = useState(false);
  useFrame(({ clock }, raw) => {
    const dt = Math.min(raw, 0.05);
    const v = s.current;
    v.t += dt;
    const g = ref.current;
    const k = clamp(v.t / 0.9, 0, 1);
    if (walks) {
      // Pets stroll about their own corner.
      v.rest -= dt;
      if (v.rest < 0) {
        v.rest = 3 + Math.random() * 5;
        v.goal = walking ? [v.x, 0, v.z] : [home[0] + (Math.random() - 0.5) * 1.1, 0, home[2] + (Math.random() - 0.5) * 1.1];
        setWalking(!walking);
      }
      const dx = v.goal[0] - v.x;
      const dz = v.goal[2] - v.z;
      const d = Math.hypot(dx, dz);
      if (walking && d > 0.05) {
        v.x += (dx / d) * dt * 0.35;
        v.z += (dz / d) * dt * 0.35;
        v.turn = Math.atan2(dx, dz);
      } else if (!walking) v.turn = 0;
      g.rotation.y = damp(g.rotation.y, v.turn, 5, dt) + (1 - k) * 0.3;
    } else g.rotation.y = (thing.kind === "sky" ? Math.sin(clock.elapsedTime * 0.4 + index) * 0.2 : ((index * 1.7) % 1.2) - 0.6) + (1 - k) * 8;
    const float = thing.kind === "sky" ? Math.sin(clock.elapsedTime * 0.8 + index) * 0.12 : 0;
    g.position.set(v.x, home[1] + float + Math.sin(k * Math.PI) * 1.1, v.z);
    g.scale.setScalar(Math.max(0.001, springOut(k)));
    if (k === 1 && !v.landed) {
      v.landed = true;
      sfx.thud(0.4);
      burst([v.x, home[1] + 0.5, v.z], { count: 40, power: 3.6 });
    }
  });
  return (
    <group ref={ref} position={home} scale={0.001}>
      <Shape thing={thing} walking={walking} seed={index + 1} />
      {thing.kind !== "sky" && <Shade size={(thing.size ?? 0.7) * 1.2} />}
    </group>
  );
}

const HERE = [{ at: [0, 0, 0] as [number, number, number] }];
function Shape({ thing, walking, seed }: { thing: Thing; walking: boolean; seed: number }) {
  if (thing.model === "sun") return <Sun scale={thing.size} />;
  if (thing.model === "teddy") return <Teddy scale={thing.size} />;
  if (thing.model === "cloud") return <Cloud seed={seed} scale={thing.size} drift={0} />;
  if (thing.kind === "plant") return <group scale={thing.size}><Plants kind={thing.model as PlantKind} spots={HERE} /></group>;
  if (thing.kind === "pet") return <Pet name={thing.model} action={walking ? "walk" : "idle"} fit={0.78} />;
  return <Model name={thing.model} fit={thing.size ?? 0.6} />;
}
