"use client";

import { useFrame, useThree } from "@react-three/fiber";
import { Heart } from "lucide-react";
import { useCallback, useEffect, useMemo, useRef, useState, type RefObject } from "react";
import { useTranslations } from "next-intl";
import * as THREE from "three";
import { marimba, pentatonic, sfx } from "../../kit/audio";
import { expose } from "../../kit/debug";
import { burst, Confetti } from "../../kit/fx";
import type { Line } from "../../kit/lines";
import { clamp, damp, pick, seeded } from "../../kit/math";
import { Model, Pet, preload } from "../../kit/Model";
import { G, Parts, type Part } from "../../kit/parts";
import { Plants, type PlantKind, type Spot } from "../../kit/plants";
import { Cloud, Shade, Sun } from "../../kit/scenery";
import { useSession } from "../../kit/session";
import { Light, Sky, Stage } from "../../kit/Stage";
import { bend, toy } from "../../kit/toy";
import { Umay, umayControls } from "../../kit/Umay";

const LANE = 1.25;
const GAP = 7.5;
const AHEAD = 62;
const START = 5.6;
const TOP = 13.5;
const LIVES = 3;
const GRAVITY = 21;
const JUMP = 7.6;
/** A new land every so many metres. */
const LAND = 170;

type Kind = "low" | "tall" | "fruit" | "friend";
interface Thing {
  id: number;
  kind: Kind;
  model: string;
  lane: number;
  z: number;
  y: number;
  gone: boolean;
}
const FRUIT = ["banana", "strawberry", "apple", "orange"];
const FRIENDS = ["chick", "bunny", "cat", "dog", "penguin", "fox", "panda", "koala"];

interface Land {
  sky: [string, string];
  ground: string;
  path: string;
  low: string[];
  tall: string[];
  plants: [PlantKind, number][];
}
const LANDS: Land[] = [
  { sky: ["#4fb0ee", "#e4f7ff"], ground: "#93d480", path: "#f1d59b", low: ["log_stack", "mushroom_redGroup", "duck"], tall: ["plant", "hay"], plants: [["oak", 1.7], ["round", 1.5], ["red", 1.4], ["grass", 1.6]] },
  { sky: ["#38b6e0", "#fff3cf"], ground: "#f6dc9c", path: "#fff1cc", low: ["crab", "duck", "watermelon"], tall: ["umbrella", "palm"], plants: [["rock", 2.2], ["grass", 1.4], ["yellow", 1.2], ["bush", 0.9]] },
  { sky: ["#8a8ff0", "#ffe1ec"], ground: "#ffd3e2", path: "#fff6e5", low: ["donut-sprinkles", "cupcake", "cookie-chocolate"], tall: ["lollypop", "ice-cream"], plants: [["blossom", 1.8], ["pink", 1.5], ["white", 1.4], ["mushroom", 1.8]] },
  { sky: ["#7ea6f2", "#eef6ff"], ground: "#ffffff", path: "#dcebfb", low: ["log_stack", "penguin", "rock_smallA"], tall: ["snowman", "pine"], plants: [["pine", 1.8], ["pine", 1.4], ["rock", 1.8], ["white", 1.1]] },
];
preload(...FRUIT, ...FRIENDS, "log_stack", "mushroom_redGroup", "duck", "crab", "watermelon", "umbrella", "donut-sprinkles", "cupcake", "lollypop", "snowman");

/** Everything that changes every frame lives here, not in React. */
interface World {
  metres: number;
  speed: number;
  lane: number;
  x: number;
  y: number;
  vy: number;
  hurt: number;
  over: boolean;
  things: Thing[];
  nextRow: number;
  id: number;
  streak: number;
  friendAt: number;
  trail: { x: number; y: number }[];
}

export default function Run() {
  const t = useTranslations("run");
  const { say, finish } = useSession();
  const [lives, setLives] = useState(LIVES);
  const [fruit, setFruit] = useState(0);
  const [friends, setFriends] = useState<string[]>([]);
  const [metres, setMetres] = useState(0);
  const world = useRef<World>({ metres: 0, speed: START, lane: 0, x: 0, y: 0, vy: 0, hurt: 0, over: false, things: [], nextRow: 16, id: 0, streak: 0, friendAt: 45, trail: [] });
  const umay = useRef(umayControls("run"));
  const live = useRef({ lives: LIVES, fruit: 0, friends: [] as string[] });
  const land = LANDS[Math.floor(metres / LAND) % LANDS.length];

  useEffect(() => {
    bend.value = 0.0032;
    expose("run", world);
    return () => void (bend.value = 0);
  }, []);

  const steer = useCallback((by: number) => {
    const w = world.current;
    if (w.over) return;
    const next = clamp(w.lane + by, -1, 1);
    if (next !== w.lane) sfx.whoosh();
    w.lane = next;
  }, []);
  const jump = useCallback(() => {
    const w = world.current;
    if (w.over || w.y > 0.02) return;
    w.vy = JUMP;
    sfx.boing(5);
  }, []);

  /* Swipes on a phone, arrows or WASD on a keyboard. A plain tap jumps. */
  const touch = useRef<{ x: number; y: number; used: boolean } | null>(null);
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      const k = e.code;
      if (["ArrowLeft", "KeyA"].includes(k)) steer(-1);
      else if (["ArrowRight", "KeyD"].includes(k)) steer(1);
      else if (["ArrowUp", "KeyW", "Space"].includes(k)) jump();
      else return;
      e.preventDefault();
    };
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, [jump, steer]);

  const meet = useCallback(
    (thing: Thing, at: [number, number, number]) => {
      const w = world.current;
      if (thing.kind === "fruit") {
        live.current.fruit++;
        w.streak++;
        setFruit(live.current.fruit);
        marimba(pentatonic(w.streak % 11, 67), 0, 0.3);
        burst(at, { count: 8, colours: ["#ffd23f", "#ffffff"], power: 2.4, size: 0.06 });
        return;
      }
      if (thing.kind === "friend") {
        live.current.friends = [...live.current.friends, thing.model];
        setFriends(live.current.friends);
        sfx.cheer();
        burst(at, { count: 30, power: 4 });
        void say(thing.model as Line);
        umay.current.happy = 1.4;
        return;
      }
      // Bump! She sits down, laughs and gets up again.
      w.hurt = 1.5;
      w.streak = 0;
      w.speed = Math.max(START, w.speed * 0.72);
      live.current.lives--;
      setLives(live.current.lives);
      sfx.thud(1);
      sfx.oops();
      burst(at, { count: 22, colours: ["#ffffff", "#ffe08a"], power: 3 });
      umay.current.pose = "fall";
      if (live.current.lives > 0) return void say("hoppa");
      w.over = true;
      void say("runEnd");
      window.setTimeout(() => finish({ score: Math.floor(w.metres), unit: t("metres") }), 2400);
    },
    [finish, say, t]
  );
  const reached = useCallback((m: number) => setMetres(m), []);
  const nextLand = useRef(1);
  useEffect(() => {
    if (metres >= nextLand.current * LAND) {
      nextLand.current++;
      sfx.sparkle();
      void say("runFast");
    }
  }, [metres, say]);

  return (
    <>
      <div
        className="absolute inset-0"
        onPointerDown={(e) => void (touch.current = { x: e.clientX, y: e.clientY, used: false })}
        onPointerMove={(e) => {
          const s = touch.current;
          if (!s || s.used) return;
          const dx = e.clientX - s.x;
          const dy = e.clientY - s.y;
          if (Math.abs(dx) > 28 && Math.abs(dx) > Math.abs(dy)) {
            steer(Math.sign(dx));
            s.used = true;
          } else if (dy < -28) {
            jump();
            s.used = true;
          }
        }}
        onPointerUp={() => {
          if (touch.current && !touch.current.used) jump();
          touch.current = null;
        }}
      >
        <Stage>
          <Sky top={land.sky[0]} bottom={land.sky[1]} radius={120} />
          <Light sun={[5, 10, 5]} reach={11} ambient={0.95} />
          <fog attach="fog" args={[land.sky[1], 34, 66]} />
          <Camera world={world} />
          <Ground world={world} land={land} />
          <Sun position={[-9, 10.5, -30]} scale={1.6} />
          <Cloud seed={3} position={[8, 13.5, -29]} scale={1.4} />
          <Cloud seed={8} position={[-1, 15.5, -31]} scale={1.3} />
          <Track world={world} land={land} friends={friends} meet={meet} reached={reached} />
          <Hero world={world} umay={umay} friends={friends} />
          <Confetti />
        </Stage>
      </div>
      <div className="pointer-events-none absolute inset-x-0 top-3 z-10 flex flex-col items-center gap-1 sm:top-5">
        <span className="flex items-baseline gap-1 rounded-full bg-white px-6 pb-1 pt-3 font-display text-4xl font-extrabold leading-none">
          {metres}
          <small className="text-lg">m</small>
        </span>
        <span className="flex items-center gap-1" aria-label={t("lives", { n: lives })}>
          {Array.from({ length: LIVES }, (_, i) => (
            <Heart key={i} className={i < lives ? "size-7 fill-red text-red" : "size-7 text-white/80"} />
          ))}
        </span>
        <span className="rounded-full bg-white/85 px-3 py-0.5 font-bold">🍌 {fruit}</span>
      </div>
    </>
  );
}

function Camera({ world }: { world: RefObject<World> }) {
  const { camera, size } = useThree();
  const x = useRef(0);
  useFrame((_, dt) => {
    const w = world.current!;
    const tall = size.width / size.height < 0.8;
    x.current = damp(x.current, w.x * 0.55, 6, dt);
    const cam = camera as THREE.PerspectiveCamera;
    const shake = w.hurt > 1.25 ? 0.12 : 0;
    cam.position.set(x.current + (Math.random() - 0.5) * shake, tall ? 4.1 : 3.3, tall ? 8 : 6.6);
    cam.lookAt(x.current * 0.7, tall ? 0.9 : 1.15, -5);
    const fov = 46 + (w.speed - START) * 1.1;
    if (Math.abs(cam.fov - fov) > 0.1) {
      cam.fov = fov;
      cam.updateProjectionMatrix();
    }
  });
  return null;
}

/** The path and what grows beside it, slid towards us and started again: an endless road from one piece. */
const TILE = 34;
function Ground({ world, land }: { world: RefObject<World>; land: Land }) {
  const tiles = useRef<THREE.Group>(null!);
  const layout = useMemo(() => {
    const r = seeded(21);
    return Array.from({ length: 4 }, (_, k): Spot[] =>
      Array.from({ length: k < 2 ? 9 : 14 }, () => {
        const side = r() < 0.5 ? -1 : 1;
        const near = k < 2 ? 3.9 : 2.5;
        return { at: [side * (near + r() * r() * 11), 0, -r() * TILE], turn: r() * 6, size: 0.8 + r() * 0.5 };
      })
    );
  }, []);
  const stripes = useMemo<Part[]>(() => {
    const line = toy("#ffffff", { roughness: 0.9, opacity: 0.6 });
    const box = new THREE.BoxGeometry(1, 1, 1);
    const stone = toy("#ffffff", { roughness: 0.8 });
    return [
      ...Array.from({ length: 10 }, (_, i): Part[] => [-0.5, 0.5].map((s) => ({ geo: box, mat: line, at: [s * LANE, 0.012, -(i + 0.5) * (TILE / 10)], size: [0.07, 0.01, 1.5] }))).flat(),
      ...Array.from({ length: 17 }, (_, i): Part[] => [-1, 1].map((s) => ({ geo: G.ball, mat: stone, at: [s * 2.08, 0.05, -(i + 0.5) * (TILE / 17)], size: [0.17, 0.13, 0.24] }))).flat(),
    ];
  }, []);
  useFrame(() => void (tiles.current.position.z = 8 + (world.current!.metres % TILE)));
  return (
    <>
      <mesh rotation-x={-Math.PI / 2} position={[0, -0.03, -30]} material={toy(land.ground, { roughness: 1 })} receiveShadow>
        <planeGeometry args={[90, 90, 1, 60]} />
      </mesh>
      <mesh rotation-x={-Math.PI / 2} position={[0, 0, -30]} material={toy(land.path, { roughness: 0.95 })} receiveShadow>
        <planeGeometry args={[4.1, 90, 1, 60]} />
      </mesh>
      <group ref={tiles}>
        {[0, 1, 2].map((i) => (
          <group key={i} position-z={-i * TILE}>
            <Parts list={stripes} />
            {land.plants.map(([kind, size], k) => (
              <group key={k}>
                <Plants kind={kind} spots={scaled(layout[k], size)} shadow={i === 0 && k < 2} />
              </group>
            ))}
          </group>
        ))}
      </group>
    </>
  );
}
const cache = new WeakMap<Spot[], Map<number, Spot[]>>();
/** The same list for the same size, so plants are not planted again on every render. */
function scaled(spots: Spot[], size: number) {
  let sizes = cache.get(spots);
  if (!sizes) cache.set(spots, (sizes = new Map()));
  if (!sizes.has(size)) sizes.set(size, spots.map((s) => ({ ...s, size: (s.size ?? 1) * size })));
  return sizes.get(size)!;
}

function Track({ world, land, friends, meet, reached }: { world: RefObject<World>; land: Land; friends: string[]; meet: (t: Thing, at: [number, number, number]) => void; reached: (m: number) => void }) {
  const [, redraw] = useState(0);
  const group = useRef<THREE.Group>(null!);
  const refs = useRef(new Map<number, THREE.Group>());
  const shown = useRef(-1);

  /** One row: something to avoid, and fruit that shows the good way through. */
  const row = (w: World) => {
    const z = w.nextRow;
    const add = (kind: Kind, model: string, lane: number, dz = 0, y = 0) => w.things.push({ id: w.id++, kind, model, lane, z: z + dz, y, gone: false });
    const lanes = [-1, 0, 1].sort(() => Math.random() - 0.5);
    if (z > w.friendAt && friends.length < FRIENDS.length) {
      w.friendAt = z + 75;
      add("friend", FRIENDS[friends.length], lanes[0]);
      add("tall", pick(land.tall), lanes[1]);
    } else {
      const hard = clamp(z / 500, 0, 1);
      const r = Math.random();
      if (r < 0.42) {
        // Jump over it: the fruit draws the arc.
        add("low", pick(land.low), lanes[0]);
        for (let i = -2; i <= 2; i++) add("fruit", FRUIT[Math.floor(z / 40) % FRUIT.length], lanes[0], i * 0.95, 1.35 - i * i * 0.2);
        if (Math.random() < hard) add("tall", pick(land.tall), lanes[1]);
      } else if (r < 0.8) {
        add("tall", pick(land.tall), lanes[0]);
        if (Math.random() < 0.35 + hard * 0.4) add(Math.random() < 0.5 ? "tall" : "low", pick(land.low), lanes[1]);
        for (let i = 0; i < 4; i++) add("fruit", FRUIT[Math.floor(z / 40) % FRUIT.length], lanes[2], (i - 1.5) * 1.05, 0.35);
      } else for (let i = 0; i < 6; i++) add("fruit", FRUIT[Math.floor(z / 40) % FRUIT.length], lanes[Math.floor(i / 2)], i * 1.1 - 2.5, 0.35);
    }
    w.nextRow += GAP + w.speed * 0.42;
  };

  useFrame(({ clock }, raw) => {
    const w = world.current!;
    const dt = Math.min(raw, 0.05);
    w.speed = w.over ? damp(w.speed, 0, 3, dt) : Math.min(TOP, w.speed + dt * 0.085);
    const pace = w.hurt > 0.8 ? 0.12 : 1;
    w.metres += w.speed * pace * dt;
    w.hurt = Math.max(0, w.hurt - dt);
    const m = Math.floor(w.metres);
    if (m !== shown.current) {
      shown.current = m;
      reached(m);
    }
    let changed = false;
    while (w.nextRow < w.metres + AHEAD) {
      row(w);
      changed = true;
    }
    group.current.position.z = w.metres;
    for (const thing of w.things) {
      if (thing.gone) continue;
      const away = thing.z - w.metres;
      const g = refs.current.get(thing.id);
      if (g && thing.kind === "fruit") g.rotation.y = clock.elapsedTime * 3 + thing.z;
      if (g && thing.kind === "friend") g.position.y = Math.abs(Math.sin(clock.elapsedTime * 5)) * 0.2;
      if (away < -7) {
        thing.gone = true;
        changed = true;
        continue;
      }
      const dx = Math.abs(thing.lane * LANE - w.x);
      const near = Math.abs(away) < (thing.kind === "fruit" ? 0.7 : 0.5);
      if (!near || w.over) continue;
      const at: [number, number, number] = [thing.lane * LANE, thing.y + 0.6, -away];
      if (thing.kind === "fruit" ? dx < 0.75 && Math.abs(w.y + 0.45 - thing.y) < 0.85 : thing.kind === "friend" ? dx < 0.8 : dx < 0.66 && w.hurt === 0 && (thing.kind === "tall" || w.y < 0.42)) {
        thing.gone = true;
        changed = true;
        meet(thing, at);
      }
    }
    if (changed) {
      w.things = w.things.filter((t) => !t.gone);
      redraw((n) => n + 1);
    }
  });

  return (
    <group ref={group}>
      {world.current!.things.map((t) => (
        <group key={t.id} ref={(g) => void (g ? refs.current.set(t.id, g) : refs.current.delete(t.id))} position={[t.lane * LANE, t.y, -t.z]}>
          <Look thing={t} />
        </group>
      ))}
    </group>
  );
}

const ORIGIN: Spot[] = [{ at: [0, 0, 0], size: 1.15 }];
const TALL_SIZE: Record<string, number> = { umbrella: 1.9, lollypop: 1.7, "ice-cream": 1.6, snowman: 1.65 };
function Look({ thing }: { thing: Thing }) {
  if (thing.kind === "fruit") return <Model name={thing.model} fit={0.46} />;
  if (thing.kind === "friend") return <Pet name={thing.model} action="gesture-positive" fit={0.95} rotation={[0, 0.3, 0]} />;
  if (thing.kind === "tall" && !TALL_SIZE[thing.model]) {
    if (thing.model === "pine" || thing.model === "palm") return <Plants kind={thing.model} spots={ORIGIN} />;
    if (thing.model === "plant") return <Plants kind="round" spots={ORIGIN} />;
    return <Hay />;
  }
  if (thing.model === "crab" || thing.model === "penguin") return <Pet name={thing.model} action="idle" fit={0.72} />;
  return <Model name={thing.model} fit={TALL_SIZE[thing.model] ?? 0.85} />;
}

function Hay() {
  const parts = useMemo<Part[]>(() => {
    const straw = toy("#f0c052", { roughness: 0.95 });
    const band = toy("#c9782f", { roughness: 0.9 });
    return [
      { geo: G.tube, mat: straw, at: [0, 0.5, 0], turn: [0, 0, Math.PI / 2], size: [0.5, 1.05, 0.5] },
      { geo: G.tube, mat: straw, at: [0, 1.25, 0], turn: [0, 0, Math.PI / 2], size: [0.34, 0.8, 0.34] },
      ...[-0.28, 0.28].map((x): Part => ({ geo: G.tube, mat: band, at: [x, 0.5, 0], turn: [0, 0, Math.PI / 2], size: [0.51, 0.07, 0.51] })),
    ];
  }, []);
  return <Parts list={parts} />;
}

/** Umay in front, and everybody she has met trotting behind her in a row. */
function Hero({ world, umay, friends }: { world: RefObject<World>; umay: RefObject<ReturnType<typeof umayControls>>; friends: string[] }) {
  const ref = useRef<THREE.Group>(null!);
  const shade = useRef<THREE.Mesh>(null!);
  const line = useRef<(THREE.Group | null)[]>([]);
  useFrame(({ clock }, raw) => {
    const w = world.current!;
    const dt = Math.min(raw, 0.05);
    w.x = damp(w.x, w.lane * LANE, 11, dt);
    if (w.vy !== 0 || w.y > 0) {
      w.y += w.vy * dt;
      w.vy -= GRAVITY * dt;
      if (w.y <= 0) {
        w.y = 0;
        w.vy = 0;
        burst([w.x, 0.05, 0.1], { count: 6, colours: ["#ffffff"], power: 1.4, size: 0.05 });
      }
    }
    if (!w.over) umay.current!.pose = w.hurt > 0.8 ? "fall" : w.y > 0.05 ? "jump" : "run";
    umay.current!.speed = 0.8 + w.speed * 0.06;
    const g = ref.current;
    g.position.set(w.x, w.y, 0);
    g.rotation.z = (w.x - w.lane * LANE) * 0.18;
    g.rotation.y = Math.PI + (w.over || w.hurt > 0.8 ? Math.PI : (w.lane * LANE - w.x) * -0.35);
    g.visible = !(w.hurt > 0 && w.hurt < 0.8 && Math.floor(clock.elapsedTime * 14) % 2);
    shade.current.position.set(w.x, 0.02, 0);
    shade.current.scale.setScalar(1.25 - w.y * 0.25);
    w.trail.unshift({ x: w.x, y: w.y });
    w.trail.length = Math.min(w.trail.length, 150);
    line.current.forEach((f, i) => {
      if (!f) return;
      const past = w.trail[Math.min(w.trail.length - 1, (i + 1) * 9)];
      f.position.set(past.x + Math.sin(i * 2.1) * 0.12, past.y, 0.75 + i * 0.62);
    });
  });
  return (
    <>
      <group ref={ref}>
        <Umay controls={umay} scale={1.25} />
      </group>
      <Shade ref={shade} />
      {friends.map((name, i) => (
        <group key={name} ref={(g) => void (line.current[i] = g)}>
          <Pet name={name} action="run" fit={0.62} rotation={[0, Math.PI, 0]} speed={1.3} />
          <Shade size={0.7} />
        </group>
      ))}
    </>
  );
}
