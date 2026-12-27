"use client";

import { useFrame } from "@react-three/fiber";
import { useCallback, useEffect, useMemo, useRef, useState, type RefObject } from "react";
import * as THREE from "three";
import { bell, pentatonic, playMusic, sfx } from "../../kit/audio";
import { burst, Confetti } from "../../kit/fx";
import type { Line } from "../../kit/lines";
import { clamp, damp, rand, shuffle, springOut } from "../../kit/math";
import { Model, Pet, preload, type PetAction } from "../../kit/Model";
import { G, Parts, type Part } from "../../kit/parts";
import { Plants } from "../../kit/plants";
import { Cloud, Floor, Hills } from "../../kit/scenery";
import { useSession } from "../../kit/session";
import { Light, Shot, Sky, Stage, useTall } from "../../kit/Stage";
import { painted, toy } from "../../kit/toy";
import { Teddy } from "../../kit/Teddy";
import { wait } from "../../kit/tween";
import { Umay, umayControls } from "../../kit/Umay";

/** Who lives where: an animal, its wallpaper and the things in its room. */
interface Home {
  pet: string;
  where: Line;
  wall: string;
  dots: string;
  things: { name: string; fit: number; at: [number, number, number]; turn?: number }[];
}
const HOMES: Home[] = [
  { pet: "cat", where: "whereCat", wall: "#ffd0da", dots: "#ff9fb2", things: [{ name: "loungeSofa", fit: 0.8, at: [-0.05, 0, -0.42] }, { name: "fish", fit: 0.24, at: [0.42, 0.02, 0.1], turn: 0.6 }] },
  { pet: "penguin", where: "wherePenguin", wall: "#c9e6ff", dots: "#ffffff", things: [{ name: "snowman", fit: 0.55, at: [-0.4, 0, -0.35], turn: 0.4 }, { name: "ice-cream", fit: 0.28, at: [0.42, 0, 0.05] }] },
  { pet: "monkey", where: "whereMonkey", wall: "#ffe49a", dots: "#ffc93c", things: [{ name: "guitar", fit: 0.62, at: [-0.42, 0.02, -0.4], turn: 0.3 }, { name: "banana", fit: 0.26, at: [0.42, 0.02, 0.1], turn: 1 }] },
  { pet: "bunny", where: "whereBunny", wall: "#c6ecc0", dots: "#8fd07f", things: [{ name: "pottedPlant", fit: 0.62, at: [-0.42, 0, -0.38] }, { name: "carrot", fit: 0.3, at: [0.4, 0.02, 0.1], turn: 0.8 }] },
  { pet: "lion", where: "whereLion", wall: "#ffc79a", dots: "#ff8a3d", things: [{ name: "lampRoundFloor", fit: 0.85, at: [0.44, 0, -0.42] }, { name: "cake-birthday", fit: 0.3, at: [-0.42, 0, 0.08] }] },
  { pet: "elephant", where: "whereElephant", wall: "#d8ccff", dots: "#b49cf2", things: [{ name: "bookcaseOpenLow", fit: 0.62, at: [-0.2, 0, -0.5] }, { name: "watermelon", fit: 0.3, at: [0.44, 0, 0.08] }] },
  { pet: "dog", where: "whereDog", wall: "#bfe9e2", dots: "#6cc7ba", things: [{ name: "bedSingle", fit: 0.85, at: [0.1, 0, -0.35], turn: Math.PI / 2 }, { name: "bone", fit: 0.3, at: [-0.4, 0.04, 0.15], turn: 0.7 }] },
  { pet: "panda", where: "wherePanda", wall: "#ffd6ec", dots: "#ffffff", things: [{ name: "teddy", fit: 0.42, at: [-0.42, 0, -0.1], turn: 0.5 }, { name: "tableCoffee", fit: 0.5, at: [0.32, 0, -0.4] }] },
  { pet: "giraffe", where: "whereGiraffe", wall: "#ffefbf", dots: "#e8b04a", things: [{ name: "televisionVintage", fit: 0.42, at: [0.4, 0, -0.4], turn: -0.4 }, { name: "apple", fit: 0.2, at: [-0.4, 0, 0.12] }] },
];
preload(...HOMES.flatMap((h) => [h.pet, ...h.things.map((t) => t.name).filter((n) => n !== "teddy")]));

const COLS = 3;
const W = 1.72;
const H = 1.62;
const cell = (i: number): [number, number] => [((i % COLS) - 1) * W, 2.55 + (1 - Math.floor(i / COLS)) * H + 0.05];

/** Morning, evening, night: the sky follows how far the evening has come. */
const SKIES: [string, string][] = [["#58b7f0", "#e8f8ff"], ["#ff9e6b", "#ffe9c2"], ["#1c2358", "#5b58a8"]];

type Phase = "meet" | "hide" | "seek" | "sleep" | "done";

export default function House() {
  const { say, finish } = useSession();
  const homes = useMemo(() => shuffle(HOMES), []);
  const [phase, setPhase] = useState<Phase>("meet");
  const [open, setOpen] = useState<boolean[]>(() => homes.map(() => false));
  const [lit, setLit] = useState<boolean[]>(() => homes.map(() => true));
  const [asked, setAsked] = useState(-1);
  const questions = useRef<number[]>([]);
  const busy = useRef(false);
  const alive = useRef(true);
  const umay = useRef(umayControls("idle"));
  useEffect(() => {
    alive.current = true;
    return () => void (alive.current = false);
  }, []);
  const later = useCallback((ms: number, then: () => void) => void wait(ms).then(() => (alive.current ? then() : undefined)), []);
  const wave = (ms = 1000, pose: "wave" | "cheer" = "wave") => {
    umay.current.pose = pose;
    umay.current.happy = 1;
    later(ms, () => (umay.current.pose = "idle"));
  };

  const ask = useCallback(
    (i: number) => {
      setAsked(i);
      void say(homes[i].where, { queue: true });
    },
    [homes, say]
  );

  const bedtime = useCallback(() => {
    setPhase("sleep");
    setAsked(-1);
    setOpen(homes.map(() => true));
    playMusic("night");
    busy.current = false;
    void say("houseSleep", { queue: true });
  }, [homes, say]);

  const touch = (i: number) => {
    if (busy.current) return;
    const home = homes[i];
    if (phase === "meet") {
      if (open[i]) {
        sfx.boing(i);
        void say(home.pet as Line);
        return;
      }
      const next = open.map((o, n) => o || n === i);
      setOpen(next);
      sfx.pop(i);
      window.setTimeout(() => bell(pentatonic(i, 72), 0, 0.14), 80);
      const [x, y] = cell(i);
      burst([x, y, 1.1], { count: 16, power: 3, colours: [home.wall, home.dots, "#ffffff"], size: 0.07 });
      void say("peek");
      void say(home.pet as Line, { queue: true });
      wave();
      if (next.every(Boolean)) {
        busy.current = true;
        wave(2000, "cheer");
        later(3600, () => {
          void say("houseHide");
          setPhase("hide");
          later(1800, () => {
            sfx.whoosh();
            setOpen(homes.map(() => false));
            questions.current = shuffle(homes.map((_, n) => n)).slice(0, 3);
            later(1000, () => {
              setPhase("seek");
              busy.current = false;
              ask(questions.current.shift()!);
            });
          });
        });
      }
      return;
    }
    if (phase === "seek") {
      const right = i === asked;
      setOpen((o) => o.map((v, n) => v || n === i));
      if (!right) {
        // Somebody else is home: they say hello, and the window closes again.
        sfx.boing(-3);
        void say(home.pet as Line);
        void say("tryAnother", { queue: true });
        later(2000, () => !busy.current && setOpen((o) => o.map((v, n) => (n === i ? false : v))));
        return;
      }
      busy.current = true;
      sfx.cheer();
      const [x, y] = cell(i);
      burst([x, y, 1.2], { count: 40, power: 4.5 });
      void say("found");
      void say(home.pet as Line, { queue: true });
      wave(1600, "cheer");
      later(2800, () => {
        const following = questions.current.shift();
        if (following === undefined) return bedtime();
        setOpen(homes.map(() => false));
        busy.current = false;
        ask(following);
      });
      return;
    }
    if (phase === "sleep" && lit[i]) {
      const next = lit.map((v, n) => (n === i ? false : v));
      setLit(next);
      bell(pentatonic(8 - next.filter((v) => !v).length, 60), 0, 0.16);
      if (next.filter((v) => !v).length % 3 === 1) void say("shh");
      if (!next.some(Boolean)) {
        busy.current = true;
        setPhase("done");
        umay.current.pose = "sleep";
        later(900, () => void say("goodNight"));
        later(5200, () => finish());
      }
    }
  };

  const met = open.filter(Boolean).length;
  const dark = phase === "sleep" || phase === "done";
  const sky = dark ? 2 : phase === "meet" && met < 5 ? 0 : 1;
  const action: PetAction = phase === "meet" && met === homes.length ? "dance" : "gesture-positive";
  return (
    <Stage>
      <Sky top={SKIES[sky][0]} bottom={SKIES[sky][1]} />
      <Daylight dark={dark} warm={sky === 1} />
      <View />
      <Garden dark={dark} />
      <Building />
      {homes.map((home, i) => (
        <Flat key={home.pet} home={home} index={i} open={open[i]} lit={lit[i]} action={action} asleep={!lit[i]} onTouch={() => touch(i)} />
      ))}
      <Neighbour umay={umay} />
      <Confetti />
    </Stage>
  );
}

/** Umay stands beside the house, or in front of it on a tall phone. */
function Neighbour({ umay }: { umay: RefObject<ReturnType<typeof umayControls>> }) {
  const tall = useTall();
  return <Umay controls={umay} position={tall ? [0, -0.55, 3.2] : [3.35, 0, 1.55]} scale={1.2} rotation={[0, tall ? 0 : -0.45, 0]} />;
}

function View() {
  const tall = useTall();
  return <Shot at={[0, tall ? 2.7 : 3.2, 13]} look={[0, tall ? 2.35 : 2.95, 0]} width={tall ? 6.2 : 8} fov={34} />;
}

/** The studio light goes down with the sun, so the lamps in the rooms take over. */
function Daylight({ dark, warm }: { dark: boolean; warm: boolean }) {
  return <Light key={dark ? "night" : "day"} sun={[4, 8, 8]} reach={7} power={dark ? 0.5 : warm ? 2 : 2.4} colour={dark ? "#8fa2ff" : warm ? "#ffd0a0" : "#fff1d6"} ambient={dark ? 0.35 : 0.85} sky={dark ? "#7c86d8" : "#dff1ff"} ground={dark ? "#3a3a78" : "#ffd9b0"} />;
}

function Garden({ dark }: { dark: boolean }) {
  const spots = useMemo(() => Array.from({ length: 30 }, (_, i) => ({ at: [(i % 2 ? 1 : -1) * rand(2.9, 7), 0, rand(-1, 3.2)] as [number, number, number], size: rand(0.8, 1.2), turn: rand(0, 6) })), []);
  const front = useMemo(() => Array.from({ length: 14 }, (_, i) => ({ at: [-2.5 + i * 0.38, 0, 1.12 + (i % 2) * 0.1] as [number, number, number], size: 0.85 })).filter((s) => Math.abs(s.at[0]) > 0.62), []);
  return (
    <>
      <Floor colour={dark ? "#5b9a78" : "#8fd07f"} />
      <Hills y={-0.3} z={-4} wide={34} trees={8} flowers={0} colours={dark ? ["#4f8f7a", "#467f70", "#5b9a78"] : undefined} />
      <Plants kind="grass" spots={spots} shadow={false} />
      <Plants kind="red" spots={front.filter((_, i) => i % 2)} shadow={false} />
      <Plants kind="yellow" spots={front.filter((_, i) => !(i % 2))} shadow={false} />
      <Plants kind="oak" spots={[{ at: [-4.6, 0, -1.2], size: 1.9 }, { at: [4.9, 0, -1.6], size: 2.1 }]} />
      <Plants kind="blossom" spots={[{ at: [-3.7, 0, 0.7], size: 1.25 }]} />
      <Cloud seed={3} position={[-4.4, 6.2, -8]} />
      <Cloud seed={8} position={[4.8, 5.2, -9]} scale={1.2} />
      {dark && <Night />}
    </>
  );
}

function Night() {
  const stars = useRef<THREE.InstancedMesh>(null!);
  const list = useMemo(() => Array.from({ length: 70 }, () => ({ x: rand(-13, 13), y: rand(2.5, 12), s: rand(0.02, 0.07), p: rand(0, 6) })), []);
  const m = useMemo(() => new THREE.Matrix4(), []);
  useFrame(({ clock }) => {
    list.forEach((s, i) => {
      const k = s.s * (0.7 + 0.5 * Math.sin(clock.elapsedTime * 1.6 + s.p));
      stars.current.setMatrixAt(i, m.makeScale(k, k, k).setPosition(s.x, s.y, -12));
    });
    stars.current.instanceMatrix.needsUpdate = true;
  });
  const moon = toy("#fff3c4", { emissive: "#ffe9a8", emissiveIntensity: 0.9 });
  return (
    <>
      <instancedMesh ref={stars} args={[G.bead, moon, list.length]} frustumCulled={false} />
      <mesh geometry={G.ball} material={moon} position={[-4.2, 6.3, -11]} scale={0.9} />
    </>
  );
}

/** A fat toy building: striped walls, scalloped red roof, a door with a gingham awning. */
function Building() {
  const parts = useMemo<Part[]>(() => {
    const wall = toy("#fff1dc", { roughness: 0.85 });
    const trim = toy("#ffffff", { roughness: 0.6 });
    const roof = toy("#e0533d", { roughness: 0.7 });
    const roof2 = toy("#c9432f", { roughness: 0.7 });
    const brick = toy("#f2a65e", { roughness: 0.85 });
    const teal = toy("#1f8a7a", { roughness: 0.55 });
    const gold = toy("#ffc93c", { roughness: 0.3 });
    const box = new THREE.BoxGeometry(1, 1, 1);
    const width = COLS * W + 0.34;
    const out: Part[] = [];
    // Walls are strips between the windows, so the rooms behind stay open.
    for (let c = 0; c <= COLS; c++) out.push({ geo: box, mat: wall, at: [(c - COLS / 2) * W, 2.6, 0.3], size: [0.46, 3 * H + 0.4, 0.7] });
    for (let r = 0; r <= 3; r++) out.push({ geo: box, mat: wall, at: [0, 2.6 + (r - 1.5) * H + 0.05, 0.3], size: [width, 0.42, 0.7] });
    for (let r = 1; r < 3; r++) out.push({ geo: box, mat: trim, at: [0, 2.6 + (r - 1.5) * H + 0.05, 0.66], size: [width + 0.06, 0.09, 0.08] });
    out.push(
      { geo: box, mat: toy("#7b6a92", { roughness: 1 }), at: [0, 2.6, -1.02], size: [width, 3 * H + 0.4, 0.1] },
      { geo: box, mat: brick, at: [0, 0.1, 0.32], size: [width + 0.16, 0.24, 0.86] },
      // Roof: rows of round tiles
      ...Array.from({ length: 5 }, (_, row) =>
        Array.from({ length: 13 - row }, (_, i): Part => ({ geo: G.ball, mat: (i + row) % 2 ? roof : roof2, at: [(i - (12 - row) / 2) * 0.46, 5.24 + row * 0.24, 0.62 - row * 0.17], size: [0.27, 0.27, 0.14] }))
      ).flat(),
      { geo: box, mat: roof2, at: [0, 5.35, -0.15], size: [width - 0.1, 0.7, 1] },
      { geo: box, mat: brick, at: [1.7, 6.35, -0.1], size: [0.5, 0.9, 0.5] },
      { geo: box, mat: trim, at: [1.7, 6.82, -0.1], size: [0.62, 0.12, 0.62] },
      // A bell by the entrance
      { geo: G.ball, mat: gold, at: [-2.86, 0.62, 0.7], size: 0.07 },
      { geo: box, mat: teal, at: [-2.86, 0.62, 0.66], size: [0.16, 0.3, 0.04] }
    );
    return out;
  }, []);
  return <Parts list={parts} />;
}

const dotted = new Map<string, THREE.Texture>();
function wallpaper(home: Home) {
  let map = dotted.get(home.pet);
  if (!map) {
    map = painted(
      128,
      (ctx, s) => {
        ctx.fillStyle = home.wall;
        ctx.fillRect(0, 0, s, s);
        ctx.fillStyle = home.dots;
        for (const [x, y] of [[32, 32], [96, 96]]) {
          ctx.beginPath();
          ctx.arc(x, y, 13, 0, 7);
          ctx.fill();
        }
      },
      [3, 3]
    );
    dotted.set(home.pet, map);
  }
  return map;
}

const unseen = new THREE.MeshBasicMaterial({ visible: false });
const hitPlane = new THREE.PlaneGeometry(W * 0.96, H * 0.96);
const panel = new THREE.PlaneGeometry(1.42, 1.3);
const SHUTTERS = ["#1f8a7a", "#3a86ff", "#e5383b", "#ff8a3d", "#8f6fe0"];

/** One flat: a lit little room, its owner, and two shutters that fly open. */
function Flat({ home, index, open, lit, action, asleep, onTouch }: { home: Home; index: number; open: boolean; lit: boolean; action: PetAction; asleep: boolean; onTouch: () => void }) {
  const [x, y] = cell(index);
  const left = useRef<THREE.Group>(null!);
  const right = useRef<THREE.Group>(null!);
  const who = useRef<THREE.Group>(null!);
  const lamp = useRef<THREE.PointLight>(null!);
  const s = useRef({ since: 9, was: open, t: rand(0, 4), glow: 0 });
  const paper = useMemo(() => new THREE.MeshStandardMaterial({ map: wallpaper(home), roughness: 0.95, emissive: "#ffffff", emissiveMap: wallpaper(home), emissiveIntensity: 0.4 }), [home]);
  const shutter = useMemo<Part[]>(() => {
    const c = toy(SHUTTERS[index % SHUTTERS.length], { roughness: 0.6 });
    const line = toy("#ffffff", { roughness: 0.7, opacity: 0.55 });
    const box = new THREE.BoxGeometry(1, 1, 1);
    return [
      { geo: box, mat: c, at: [0.34, 0, 0], size: [0.67, 1.24, 0.07] },
      ...[-0.4, -0.2, 0, 0.2, 0.4].map((dy): Part => ({ geo: box, mat: line, at: [0.34, dy, 0.04], size: [0.5, 0.05, 0.02] })),
      { geo: G.bead, mat: toy("#ffc93c", { roughness: 0.3 }), at: [0.6, -0.02, 0.07], size: 0.045 },
    ];
  }, [index]);
  const frame = useMemo<Part[]>(() => {
    const white = toy("#ffffff", { roughness: 0.5 });
    const box = new THREE.BoxGeometry(1, 1, 1);
    const pot = toy("#d9783f", { roughness: 0.8 });
    return [
      { geo: box, mat: white, at: [0, 0.65, 0.66], size: [1.44, 0.1, 0.1] },
      { geo: box, mat: white, at: [0, -0.66, 0.72], size: [1.56, 0.12, 0.26] },
      { geo: box, mat: white, at: [-0.68, 0, 0.66], size: [0.09, 1.3, 0.1] },
      { geo: box, mat: white, at: [0.68, 0, 0.66], size: [0.09, 1.3, 0.1] },
      { geo: box, mat: pot, at: [0, -0.56, 0.84], size: [1.1, 0.12, 0.12] },
      ...Array.from({ length: 7 }, (_, i): Part => ({ geo: G.bead, mat: toy(["#ff5a5f", "#ffd23f", "#ff9fb2", "#ffffff"][(i + index) % 4]), at: [(i - 3) * 0.16, -0.47 + (i % 2) * 0.03, 0.86], size: 0.055 })),
    ];
  }, [index]);
  useFrame((_, raw) => {
    const dt = Math.min(raw, 0.05);
    const v = s.current;
    v.t += dt;
    if (v.was !== open) {
      v.was = open;
      v.since = 0;
    }
    v.since += dt;
    const k = open ? springOut(clamp(v.since / 0.75, 0, 1)) : 1 - clamp(v.since / 0.4, 0, 1);
    // A giggle behind closed shutters: they rattle now and then.
    const beat = (v.t + index * 0.7) % 5.5;
    const rattle = !open && beat < 0.5 ? Math.abs(Math.sin(beat * 38)) * (0.5 - beat) * 0.5 : 0;
    left.current.rotation.y = -(k * 2.55 + rattle);
    right.current.rotation.y = k * 2.55 + rattle;
    who.current.position.y = -0.61 + (open ? Math.max(0, Math.sin(clamp(v.since / 0.7, 0, 1) * Math.PI)) * 0.3 : 0);
    who.current.position.z = 0.1 + k * 0.12;
    who.current.visible = k > 0.03;
    v.glow = damp(v.glow, lit ? (open ? 1 : 0.35) : 0, 5, dt);
    paper.emissiveIntensity = 0.06 + v.glow * 0.42;
    lamp.current.intensity = v.glow * 2.1;
  });
  return (
    <group position={[x, y, 0]}>
      <mesh
        geometry={hitPlane}
        material={unseen}
        position-z={1}
        onPointerDown={(e) => {
          e.stopPropagation();
          onTouch();
        }}
      />
      <mesh geometry={panel} material={paper} position={[0, 0, -0.9]} />
      <mesh geometry={panel} material={paper} position={[-0.7, 0, -0.25]} rotation-y={Math.PI / 2} />
      <mesh geometry={panel} material={paper} position={[0.7, 0, -0.25]} rotation-y={-Math.PI / 2} />
      <mesh geometry={panel} material={toy("#c98d55", { roughness: 0.8 })} position={[0, -0.62, -0.25]} rotation-x={-Math.PI / 2} />
      <pointLight ref={lamp} position={[0, 0.5, 0.15]} color="#ffdf9e" distance={1.9} decay={1.4} />
      <group position={[0, -0.61, -0.28]}>
        {home.things.map((t) =>
          t.name === "teddy" ? <Teddy key={t.name} scale={t.fit} position={t.at} rotation={[0, t.turn ?? 0, 0]} /> : <Model key={t.name} name={t.name} fit={t.fit} position={t.at} rotation={[0, t.turn ?? 0, 0]} />
        )}
      </group>
      <group ref={who}>
        <Pet name={home.pet} action={asleep ? "static" : action} fit={0.82} rotation={[asleep ? 0.18 : 0, 0, 0]} />
      </group>
      <Parts list={frame} />
      <group ref={left} position={[-0.68, 0, 0.7]}>
        <Parts list={shutter} />
      </group>
      <group ref={right} position={[0.68, 0, 0.7]}>
        <group rotation-y={Math.PI} scale={[1, 1, -1]}>
          <Parts list={shutter} />
        </group>
      </group>
    </group>
  );
}
