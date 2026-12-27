"use client";

import { useFrame } from "@react-three/fiber";
import { Pause, Play, Star } from "lucide-react";
import { useCallback, useEffect, useMemo, useRef, useState, type RefObject } from "react";
import { useTranslations } from "next-intl";
import * as THREE from "three";
import { sfx } from "../../kit/audio";
import { expose } from "../../kit/debug";
import { burst, Confetti } from "../../kit/fx";
import type { Line } from "../../kit/lines";
import { clamp, damp, rand } from "../../kit/math";
import { capsule, G, Parts, type Part } from "../../kit/parts";
import { useSession } from "../../kit/session";
import { Light, Shot, Sky, Stage } from "../../kit/Stage";
import { painted, toy } from "../../kit/toy";
import { RoundButton } from "../../kit/ui";

/** Two minutes, split the way dentists ask for: every side, top and bottom, and the tongue. */
interface Zone {
  line: Line;
  seconds: number;
  /** Where the brush works, in the lion's mouth. */
  from: [number, number];
  to: [number, number];
  row: "top" | "bottom" | "tongue";
}
const ZONES: Zone[] = [
  { line: "brushTopFront", seconds: 18, from: [-0.45, 0.44], to: [0.45, 0.44], row: "top" },
  { line: "brushTopLeft", seconds: 18, from: [-1.25, 0.34], to: [-0.6, 0.42], row: "top" },
  { line: "brushTopRight", seconds: 18, from: [0.6, 0.42], to: [1.25, 0.34], row: "top" },
  { line: "brushBottomFront", seconds: 18, from: [-0.45, -0.82], to: [0.45, -0.82], row: "bottom" },
  { line: "brushBottomLeft", seconds: 18, from: [-1.15, -0.66], to: [-0.6, -0.78], row: "bottom" },
  { line: "brushBottomRight", seconds: 18, from: [0.6, -0.78], to: [1.15, -0.66], row: "bottom" },
  { line: "brushTongue", seconds: 12, from: [-0.3, -0.42], to: [0.3, -0.42], row: "tongue" },
];
const TOTAL = ZONES.reduce((n, z) => n + z.seconds, 0);
const DIARY = "umay:brushing";

/** Which days were brushed, morning and evening; kept on this device. */
type Diary = Record<string, ("am" | "pm")[]>;
const dayKey = (d: Date) => `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`;
function readDiary(): Diary {
  try {
    return JSON.parse(localStorage.getItem(DIARY) ?? "{}") as Diary;
  } catch {
    return {};
  }
}
function note(): Diary {
  const diary = readDiary();
  const now = new Date();
  const part = now.getHours() < 14 ? "am" : "pm";
  const today = diary[dayKey(now)] ?? [];
  if (!today.includes(part)) diary[dayKey(now)] = [...today, part];
  try {
    localStorage.setItem(DIARY, JSON.stringify(diary));
  } catch {}
  return diary;
}

export default function Brush() {
  const t = useTranslations("brush");
  const { say, finish, locale } = useSession();
  const [paused, setPaused] = useState(false);
  const [left, setLeft] = useState(TOTAL);
  const [zone, setZone] = useState(-1);
  const [diary, setDiary] = useState<Diary | null>(null);
  const clock = useRef({ t: -4.2, paused: false, done: false, zone: -1, half: false });
  useEffect(() => void (clock.current.paused = paused), [paused]);
  useEffect(() => expose("brush", clock), []);

  const tick = useCallback(
    (dt: number) => {
      const c = clock.current;
      if (c.paused || c.done) return;
      c.t += dt;
      if (c.t < 0) return;
      let sum = 0;
      let now = ZONES.length - 1;
      for (let i = 0; i < ZONES.length; i++) {
        if (c.t < sum + ZONES[i].seconds) {
          now = i;
          break;
        }
        sum += ZONES[i].seconds;
      }
      const remains = Math.max(0, Math.ceil(TOTAL - c.t));
      setLeft((v) => (v === remains ? v : remains));
      if (now !== c.zone && c.t < TOTAL) {
        c.zone = now;
        setZone(now);
        sfx.ding(now);
        void say(ZONES[now].line);
      }
      if (!c.half && c.t > TOTAL / 2 + 4) {
        c.half = true;
        void say("brushHalf");
      }
      if (c.t >= TOTAL) {
        c.done = true;
        setZone(ZONES.length);
        sfx.cheer();
        void say("brushDone");
        setDiary(note());
        for (let i = 0; i < 7; i++) window.setTimeout(() => (burst([rand(-2.5, 2.5), rand(0, 2.5), 1.6], { count: 36, power: 4.5, colours: ["#ffffff", "#bfe9ff", "#ffd23f"] }), sfx.sparkle()), i * 420);
      }
    },
    [say]
  );

  const week = useMemo(() => {
    if (!diary) return [];
    const names = new Intl.DateTimeFormat(locale, { weekday: "short" });
    return Array.from({ length: 7 }, (_, i) => {
      const d = new Date();
      d.setDate(d.getDate() - 6 + i);
      return { name: names.format(d), parts: diary[dayKey(d)] ?? [], today: i === 6 };
    });
  }, [diary, locale]);

  const done = zone === ZONES.length;
  return (
    <>
      <div className="absolute inset-0">
        <Stage>
          <Sky top="#7fd6e8" bottom="#eafcff" />
          <Light sun={[3, 7, 9]} reach={6} ambient={1} />
          <Shot at={[0, 0.25, 9.5]} look={[0, 0.05, 0]} width={5.3} fov={36} />
          <Ticker tick={tick} />
          <Wall />
          <Lion clock={clock} zone={zone} />
          <Confetti />
        </Stage>
      </div>
      <div className="pointer-events-none absolute inset-x-0 top-3 z-10 flex justify-center landscape:justify-end landscape:pr-5 landscape:pt-22">
        <Dial left={left} />
      </div>
      {!done && (
        <div className="pointer-events-none absolute inset-x-0 bottom-0 z-10 flex items-end justify-center gap-3 p-4 pb-[max(1rem,env(safe-area-inset-bottom))]">
          <span className="rounded-full bg-white px-6 pb-2 pt-3 font-display text-2xl font-extrabold" aria-live="polite">
            {zone < 0 ? t("ready") : t(`zone.${ZONES[zone].line}`)}
          </span>
          <RoundButton label={paused ? t("resume") : t("pause")} onClick={() => setPaused(!paused)}>
            {paused ? <Play className="fill-current" /> : <Pause className="fill-current" />}
          </RoundButton>
        </div>
      )}
      {done && (
        <div className="absolute inset-x-0 bottom-0 z-20 p-4 pb-[max(1rem,env(safe-area-inset-bottom))]">
          <div className="card-paper pop-in mx-auto max-w-xl p-5 text-center">
            <p className="font-display text-3xl font-extrabold text-teal">{t("clean")}</p>
            <ol className="mt-3 grid grid-cols-7 gap-1.5">
              {week.map((d, i) => (
                <li key={i} className={`rounded-2xl p-1.5 text-sm font-bold ${d.today ? "bg-sky/60" : "bg-ink/5"}`}>
                  {d.name}
                  <span className="mt-1 flex flex-col items-center gap-0.5">
                    {(["am", "pm"] as const).map((p) => (
                      <Star key={p} aria-label={d.parts.includes(p) ? t(p) : undefined} className={`size-6 ${d.parts.includes(p) ? "pop-in fill-sun text-[#d99a00]" : "text-ink/20"}`} />
                    ))}
                  </span>
                </li>
              ))}
            </ol>
            <button type="button" onClick={() => finish()} className="btn-toy mt-4 px-8 py-4 text-xl" style={{ "--c": "#17786a" } as React.CSSProperties}>
              {t("finish")}
            </button>
          </div>
        </div>
      )}
    </>
  );
}

function Ticker({ tick }: { tick: (dt: number) => void }) {
  // Real time, not frames: a slow phone must still count two true minutes.
  const last = useRef(0);
  useFrame(() => {
    const now = performance.now();
    if (last.current) tick(Math.min(1, (now - last.current) / 1000));
    last.current = now;
  });
  return null;
}

function Dial({ left }: { left: number }) {
  const k = 1 - left / TOTAL;
  return (
    <span role="timer" className="grid size-28 place-items-center rounded-full bg-white p-2.5 sm:size-32" style={{ background: `conic-gradient(var(--color-red) ${k * 360}deg, #ffd9da 0)` }}>
      <span className="grid size-full place-items-center rounded-full bg-white pt-2 font-display text-4xl font-extrabold tabular-nums">
        {Math.floor(left / 60)}:{String(left % 60).padStart(2, "0")}
      </span>
    </span>
  );
}

function Wall() {
  const map = useMemo(
    () =>
      painted(
        256,
        (ctx, s) => {
          ctx.fillStyle = "#c9f0f5";
          ctx.fillRect(0, 0, s, s);
          const c = s / 4;
          for (let y = 0; y < 4; y++)
            for (let x = 0; x < 4; x++) {
              ctx.fillStyle = (x + y) % 5 === 0 ? "#ffe3e6" : "#f4fdff";
              ctx.beginPath();
              ctx.roundRect(x * c + 2, y * c + 2, c - 4, c - 4, 10);
              ctx.fill();
            }
        },
        [7, 5]
      ),
    []
  );
  return (
    <mesh position={[0, 0, -3]} material={toy("#ffffff", { map, roughness: 0.35 })} receiveShadow>
      <planeGeometry args={[26, 18]} />
    </mesh>
  );
}

const TEETH_TOP = [-1.28, -0.98, -0.66, -0.33, 0, 0.33, 0.66, 0.98, 1.28];
const tooth = new THREE.CapsuleGeometry(0.135, 0.13, 8, 16);
interface Germ {
  x: number;
  y: number;
  row: Zone["row"];
  colour: string;
  phase: number;
}

/** A big friendly lion with his mouth wide open, his brush and the little germs it chases away. */
function Lion({ clock, zone }: { clock: RefObject<{ t: number; paused: boolean; done: boolean }>; zone: number }) {
  const head = useRef<THREE.Group>(null!);
  const lids = useRef<THREE.Group>(null!);
  const pupils = useRef<THREE.Group>(null!);
  const brush = useRef<THREE.Group>(null!);
  const foam = useRef<THREE.InstancedMesh>(null!);
  const at = useRef({ x: 2.4, y: -1.6, scrub: 0, foam: [] as { x: number; y: number; s: number; life: number }[], next: 0, blink: 2 });
  const germs = useMemo<Germ[]>(
    () => [
      ...TEETH_TOP.map((x, i): Germ => ({ x: x + 0.05, y: 0.4 - Math.abs(x) * 0.06, row: "top", colour: ["#8fd35a", "#b07be0", "#ff9d3d"][i % 3], phase: i })),
      ...TEETH_TOP.slice(1, -1).map((x, i): Germ => ({ x: x * 0.98, y: -0.82 + Math.abs(x) * 0.11, row: "bottom", colour: ["#ff9d3d", "#8fd35a", "#b07be0"][i % 3], phase: i + 4 })),
      { x: -0.25, y: -0.42, row: "tongue", colour: "#8fd35a", phase: 2 },
      { x: 0.28, y: -0.44, row: "tongue", colour: "#b07be0", phase: 5 },
    ],
    []
  );
  const alive = useRef(germs.map(() => 1));
  const germRefs = useRef<(THREE.Group | null)[]>([]);
  const m = useMemo(() => new THREE.Matrix4(), []);

  const { mane, face, jaw, teeth } = useMemo(() => {
    const fur = toy("#ffc45c", { roughness: 0.75 });
    const light = toy("#fff0cf", { roughness: 0.8 });
    const m1 = toy("#e0742e", { roughness: 0.85 });
    const m2 = toy("#c95f22", { roughness: 0.85 });
    const dark = toy("#4a2514", { roughness: 0.3 });
    const inside = toy("#7a1f30", { roughness: 0.7 });
    const gum = toy("#ff8b93", { roughness: 0.5 });
    const tongue = toy("#ff6f80", { roughness: 0.45 });
    const white = toy("#ffffff", { roughness: 0.12 });
    const shine = toy("#ffffff", { emissive: "#ffffff", emissiveIntensity: 0.8 });
    const mane: Part[] = [0, 1].flatMap((ringNo) =>
      Array.from({ length: 16 }, (_, i): Part => {
        const a = ((i + ringNo * 0.5) / 16) * Math.PI * 2;
        const r = ringNo ? 2.42 : 2.2;
        return { geo: G.ball, mat: (i + ringNo) % 2 ? m1 : m2, at: [Math.cos(a) * r, Math.sin(a) * r * 0.98 + 0.1, -0.75 - ringNo * 0.35], size: [0.62, 0.62, 0.5] };
      })
    );
    const face: Part[] = [
      { geo: G.ball, mat: fur, at: [0, 0.35, -0.55], size: [2.12, 2.02, 1.05] },
      ...[-1.55, 1.55].flatMap((x): Part[] => [
        { geo: G.ball, mat: fur, at: [x, 2.05, -0.7], size: [0.52, 0.52, 0.3] },
        { geo: G.ball, mat: gum, at: [x, 2.03, -0.46], size: [0.3, 0.3, 0.12] },
      ]),
      // Muzzle above the mouth, nose, cheeks, whisker dots
      { geo: G.ball, mat: light, at: [-0.52, 0.86, 0.3], size: [0.72, 0.42, 0.42] },
      { geo: G.ball, mat: light, at: [0.52, 0.86, 0.3], size: [0.72, 0.42, 0.42] },
      { geo: G.ball, mat: dark, at: [0, 1.16, 0.66], size: [0.3, 0.2, 0.17] },
      { geo: G.bead, mat: shine, at: [-0.09, 1.23, 0.81], size: [0.06, 0.035, 0.02] },
      ...[-1, 1].flatMap((s) => [[0.62, 0.95], [0.82, 0.82], [0.6, 0.75]].map(([x, y]): Part => ({ geo: G.bead, mat: dark, at: [s * x, y, 0.71 - x * 0.08], size: 0.03 }))),
      { geo: G.ball, mat: gum, at: [-1.52, 0.78, 0.22], size: [0.26, 0.18, 0.1] },
      { geo: G.ball, mat: gum, at: [1.52, 0.78, 0.22], size: [0.26, 0.18, 0.1] },
      // Eyes
      ...[-0.78, 0.78].map((x): Part => ({ geo: G.ball, mat: white, at: [x, 1.55, 0.28], size: [0.34, 0.4, 0.18] })),
      ...[-0.78, 0.78].map((x): Part => ({ geo: capsule(0.045, 0.32), mat: dark, at: [x, 2.05, 0.28], turn: [0, 0, x > 0 ? 1.32 : -1.32] })),
    ];
    const jaw: Part[] = [
      { geo: G.ball, mat: light, at: [0, -0.28, 0.02], size: [1.75, 1.2, 0.62] },
      { geo: G.ball, mat: inside, at: [0, -0.18, 0.34], size: [1.55, 0.92, 0.36] },
      { geo: G.ball, mat: tongue, at: [0, -0.56, 0.52], size: [0.72, 0.34, 0.22] },
      { geo: G.ball, mat: toy("#f25c70", { roughness: 0.5 }), at: [0, -0.5, 0.72], size: [0.035, 0.22, 0.03] },
      ...TEETH_TOP.map((x): Part => ({ geo: G.ball, mat: gum, at: [x, 0.6 - Math.abs(x) * 0.13, 0.5 - Math.abs(x) * 0.09], size: [0.21, 0.13, 0.12] })),
      ...TEETH_TOP.slice(1, -1).map((x): Part => ({ geo: G.ball, mat: gum, at: [x * 0.98, -1.02 + Math.abs(x) * 0.16, 0.5 - Math.abs(x) * 0.08], size: [0.2, 0.12, 0.12] })),
    ];
    const teeth: Part[] = [
      ...TEETH_TOP.map((x): Part => ({ geo: tooth, mat: white, at: [x, 0.42 - Math.abs(x) * 0.12, 0.58 - Math.abs(x) * 0.1], size: [1.05, Math.abs(Math.abs(x) - 0.98) < 0.01 ? 1.35 : 1, 0.7] })),
      ...TEETH_TOP.slice(1, -1).map((x): Part => ({ geo: tooth, mat: white, at: [x * 0.98, -0.85 + Math.abs(x) * 0.15, 0.58 - Math.abs(x) * 0.09], size: [0.98, 0.92, 0.7] })),
    ];
    return { mane, face, jaw, teeth };
  }, []);

  const tool = useMemo<Part[]>(() => {
    const body = toy("#3a86ff", { roughness: 0.3 });
    const grip = toy("#ffffff", { roughness: 0.4 });
    const hair = toy("#eaf6ff", { roughness: 0.9 });
    const red = toy("#ff5a5f", { roughness: 0.9 });
    return [
      { geo: capsule(0.115, 0.5), mat: body, at: [0, 0, 0.16], turn: [0, 0, Math.PI / 2] },
      { geo: capsule(0.085, 1.5), mat: body, at: [1.2, -0.42, 0.42], turn: [0.24, 0, Math.PI / 2 - 0.4] },
      { geo: capsule(0.13, 0.9), mat: grip, at: [2.05, -0.8, 0.62], turn: [0.24, 0, Math.PI / 2 - 0.4] },
      ...Array.from({ length: 15 }, (_, i): Part => ({ geo: capsule(0.042, 0.12), mat: i % 5 === 2 ? red : hair, at: [((i % 5) - 2) * 0.12, (Math.floor(i / 5) - 1) * 0.07, 0.0], turn: [Math.PI / 2, 0, 0] })),
    ];
  }, []);
  const germ = useMemo(
    () =>
      Object.fromEntries(
        ["#8fd35a", "#b07be0", "#ff9d3d"].map((c): [string, Part[]] => [
          c,
          [
            { geo: G.ball, mat: toy(c, { roughness: 0.4 }), size: [0.12, 0.1, 0.08] },
            { geo: G.bead, mat: toy("#ffffff"), at: [-0.04, 0.03, 0.07], size: 0.032 },
            { geo: G.bead, mat: toy("#ffffff"), at: [0.04, 0.03, 0.07], size: 0.032 },
            { geo: G.bead, mat: toy("#1a1a2e"), at: [-0.036, 0.03, 0.097], size: 0.015 },
            { geo: G.bead, mat: toy("#1a1a2e"), at: [0.044, 0.03, 0.097], size: 0.015 },
            { geo: capsule(0.012, 0.05), mat: toy(c), at: [-0.06, 0.12, 0], turn: [0, 0, 0.4] },
            { geo: capsule(0.012, 0.05), mat: toy(c), at: [0.06, 0.12, 0], turn: [0, 0, -0.4] },
          ],
        ])
      ),
    []
  );

  useFrame(({ clock: time }, raw) => {
    const dt = Math.min(raw, 0.05);
    const now = time.elapsedTime;
    const c = clock.current!;
    const v = at.current;
    const z = ZONES[zone];
    const working = !!z && !c.paused && !c.done;
    let tx = 2.5;
    let ty = -1.5;
    if (z) {
      // Short strokes that wander along the part being cleaned.
      const wander = (Math.sin(now * 0.9) + 1) / 2;
      tx = z.from[0] + (z.to[0] - z.from[0]) * wander + (working ? Math.sin(now * 17) * 0.13 : 0);
      ty = z.from[1] + (z.to[1] - z.from[1]) * wander + (working ? Math.cos(now * 17) * 0.05 : 0);
    }
    v.x = damp(v.x, tx, 16, dt);
    v.y = damp(v.y, ty, 16, dt);
    brush.current.position.set(v.x, v.y, 0.86 - Math.abs(v.x) * 0.08);
    brush.current.rotation.z = Math.sin(now * 17) * (working ? 0.03 : 0);
    if (working) {
      v.scrub -= dt;
      if (v.scrub < 0) {
        v.scrub = 0.19;
        sfx.scrub();
      }
      v.next -= dt;
      if (v.next < 0) {
        v.next = 0.045;
        v.foam.push({ x: v.x + rand(-0.32, 0.32), y: v.y + rand(-0.14, 0.14), s: rand(0.05, 0.13), life: rand(2.4, 5) });
        if (v.foam.length > 90) v.foam.shift();
      }
      germs.forEach((g, i) => {
        if (alive.current[i] === 1 && g.row === z.row && Math.hypot(g.x - v.x, g.y - v.y) < 0.24 && Math.random() < dt * 0.9) {
          alive.current[i] = 0.99;
          sfx.pop(i);
          burst([g.x, g.y, 1], { count: 8, colours: [g.colour, "#ffffff"], power: 2, size: 0.05 });
        }
      });
    }
    germs.forEach((g, i) => {
      const r = germRefs.current[i];
      if (!r) return;
      if (alive.current[i] < 1 || c.done) alive.current[i] = Math.max(0, alive.current[i] - dt * 5);
      r.scale.setScalar(Math.max(0.001, alive.current[i]));
      const scared = z && g.row === z.row && Math.hypot(g.x - v.x, g.y - v.y) < 0.7 ? 3 : 1;
      r.position.set(g.x + Math.sin(now * 3 * scared + g.phase) * 0.025 * scared, g.y + Math.abs(Math.sin(now * 2.4 * scared + g.phase)) * 0.035, 0.76 - Math.abs(g.x) * 0.1);
    });
    v.foam.forEach((f) => (f.life -= dt));
    for (let i = 0; i < 90; i++) {
      const f = v.foam[i];
      const s = f ? f.s * clamp(f.life, 0, 1) : 0;
      m.makeScale(s, s, s * 0.6).setPosition(f?.x ?? 0, (f?.y ?? 0) - (f ? (3 - f.life) * 0.015 : 0), 0.78 - Math.abs(f?.x ?? 0) * 0.09);
      foam.current.setMatrixAt(i, m);
    }
    foam.current.instanceMatrix.needsUpdate = true;
    head.current.rotation.z = Math.sin(now * 1.9) * (c.done ? 0.07 : 0.025);
    head.current.rotation.y = damp(head.current.rotation.y, z ? v.x * -0.05 : 0, 4, dt);
    head.current.position.y = Math.sin(now * 1.6) * 0.03 + (c.done ? Math.abs(Math.sin(now * 5)) * 0.14 : 0);
    pupils.current.position.set(clamp(v.x * 0.07, -0.1, 0.1), clamp((v.y - 0.4) * 0.07, -0.13, 0.05), 0);
    v.blink -= dt;
    if (v.blink < -0.12) v.blink = rand(2, 4.5);
    lids.current.visible = v.blink < 0;
  });

  const eyes = useMemo<Part[]>(() => {
    const dark = toy("#2a1a12", { roughness: 0.1 });
    const shine = toy("#ffffff", { emissive: "#ffffff", emissiveIntensity: 0.9 });
    return [-0.78, 0.78].flatMap((x): Part[] => [
      { geo: G.ball, mat: dark, at: [x, 1.53, 0.4], size: [0.17, 0.21, 0.1] },
      { geo: G.bead, mat: shine, at: [x + 0.06, 1.62, 0.5], size: 0.045 },
      { geo: G.bead, mat: shine, at: [x - 0.06, 1.46, 0.5], size: 0.022 },
    ]);
  }, []);
  const lid = useMemo<Part[]>(() => [-0.78, 0.78].map((x): Part => ({ geo: G.ball, mat: toy("#ffc45c", { roughness: 0.75 }), at: [x, 1.55, 0.34], size: [0.36, 0.42, 0.2] })), []);

  return (
    <group ref={head}>
      <Parts list={mane} />
      <Parts list={face} />
      <Parts list={jaw} />
      <Parts list={teeth} />
      <group ref={pupils}>
        <Parts list={eyes} shadow={false} />
      </group>
      <group ref={lids} visible={false}>
        <Parts list={lid} shadow={false} />
      </group>
      {germs.map((g, i) => (
        <group key={i} ref={(r) => void (germRefs.current[i] = r)}>
          <Parts list={germ[g.colour]} shadow={false} />
        </group>
      ))}
      <instancedMesh ref={foam} args={[G.bead, toy("#ffffff", { roughness: 0.6, emissive: "#e6f7ff", emissiveIntensity: 0.3 }), 90]} frustumCulled={false} />
      <group ref={brush} position={[2.5, -1.5, 0.9]}>
        <Parts list={tool} />
      </group>
    </group>
  );
}
