"use client";

import { useFrame } from "@react-three/fiber";
import { useCallback, useEffect, useMemo, useRef, useState, type RefObject } from "react";
import { useTranslations } from "next-intl";
import * as THREE from "three";
import { bell, pentatonic, sfx } from "../../kit/audio";
import { burst, Confetti } from "../../kit/fx";
import type { Line } from "../../kit/lines";
import { clamp, damp, rand, shuffle, springOut } from "../../kit/math";
import { Model, Pet, preload, type PetAction } from "../../kit/Model";
import { capsule, G, Parts, type Part } from "../../kit/parts";
import { Plants } from "../../kit/plants";
import { Cloud, Floor, Hills } from "../../kit/scenery";
import { useSession } from "../../kit/session";
import { Light, Shot, Sky, Stage, useTall } from "../../kit/Stage";
import { gingham, glyph, toy } from "../../kit/toy";
import { wait } from "../../kit/tween";
import { Umay, umayControls } from "../../kit/Umay";

/** Who comes, and what they like best. */
const GUESTS: { pet: string; likes: string }[] = [
  { pet: "cat", likes: "fish" },
  { pet: "dog", likes: "bone" },
  { pet: "bunny", likes: "carrot" },
  { pet: "monkey", likes: "banana" },
  { pet: "fox", likes: "strawberry" },
  { pet: "chick", likes: "corn" },
  { pet: "panda", likes: "broccoli" },
  { pet: "beaver", likes: "apple" },
];
const ROUNDS = 8;
/** How many of each, growing slowly from "one" to a mixed order. */
const ORDERS = [[1], [2], [3], [2, 1], [4], [2, 2], [5], [3, 2]];
preload(...GUESTS.flatMap((g) => [g.pet, g.likes]), "bowl");

interface Wish {
  food: string;
  count: number;
}
interface Guest {
  key: number;
  pet: string;
  wishes: Wish[];
  /** Four plates to choose from. */
  menu: string[];
}

function newGuest(round: number, guests: typeof GUESTS): Guest {
  const guest = guests[round];
  const others = shuffle(GUESTS.map((g) => g.likes).filter((f) => f !== guest.likes));
  const counts = ORDERS[round];
  const wishes = counts.map((count, i) => ({ food: i === 0 ? guest.likes : others[0], count }));
  const need = wishes.map((w) => w.food);
  return { key: round, pet: guest.pet, wishes, menu: shuffle([...need, ...others.filter((f) => !need.includes(f)).slice(0, 4 - need.length)]) };
}

export default function Cafe() {
  const t = useTranslations("cafe");
  const { say, finish } = useSession();
  const guests = useMemo(() => shuffle(GUESTS), []);
  const [round, setRound] = useState(0);
  const guest = useMemo(() => newGuest(round, guests), [round, guests]);
  const [given, setGiven] = useState<string[]>([]);
  const [mood, setMood] = useState<"coming" | "waiting" | "no" | "eating" | "leaving">("coming");
  const [full, setFull] = useState<string[]>([]);
  const busy = useRef(true);
  const alive = useRef(true);
  const umay = useRef(umayControls("idle"));

  useEffect(() => {
    alive.current = true;
    return () => void (alive.current = false);
  }, []);
  useEffect(() => {
    const timer = window.setTimeout(() => {
      setMood("waiting");
      busy.current = false;
      sfx.ding(round);
    }, 1250);
    return () => window.clearTimeout(timer);
  }, [round]);

  const serve = useCallback(
    async (food: string) => {
      if (busy.current) return;
      const wish = guest.wishes.find((w) => w.food === food);
      const already = given.filter((g) => g === food).length;
      if (!wish || already >= wish.count) {
        // It shakes its head; nothing is lost.
        busy.current = true;
        sfx.boing(-4);
        setMood("no");
        void say("notThis");
        await wait(900);
        if (!alive.current) return;
        setMood("waiting");
        busy.current = false;
        return;
      }
      const next = [...given, food];
      setGiven(next);
      sfx.pop(next.length);
      bell(pentatonic(next.length, 72), 0.25, 0.12);
      void say(`n${already + 1}` as Line);
      umay.current.happy = 0.8;
      if (next.length < guest.wishes.reduce((n, w) => n + w.count, 0)) return;
      busy.current = true;
      await wait(900);
      if (!alive.current) return;
      setMood("eating");
      umay.current.pose = "cheer";
      void say("yum");
      for (let i = 0; i < 3; i++) window.setTimeout(() => alive.current && (sfx.munch(), burst([0, 1.05, 0.5], { count: 8, power: 1.8, size: 0.05 })), 250 + i * 480);
      await wait(1900);
      if (!alive.current) return;
      setGiven([]);
      burst([0, 1.6, 0.4], { count: 24, colours: ["#ff7fa3", "#ff4d6d", "#ffffff"], power: 3 });
      void say("thanks");
      setMood("leaving");
      await wait(1100);
      if (!alive.current) return;
      umay.current.pose = "idle";
      setFull((f) => [...f, guest.pet]);
      if (round + 1 === ROUNDS) {
        umay.current.pose = "cheer";
        void say("cafeDone", { queue: true });
        for (let i = 0; i < 5; i++) window.setTimeout(() => burst([rand(-3, 3), rand(1.5, 3), 0], { count: 34, power: 4 }), i * 380);
        await wait(4200);
        if (alive.current) finish();
        return;
      }
      setMood("coming");
      setRound(round + 1);
    },
    [finish, given, guest, round, say]
  );

  return (
    <>
      <div className="absolute inset-0">
        <Stage>
          <Sky top="#ffb27a" bottom="#fff1d4" />
          <Light sun={[-4, 7, 6]} reach={7} colour="#ffe2bd" ambient={0.95} />
          <View />
          <Street />
          <Counter />
          <Customer key={guest.key} guest={guest} mood={mood} given={given} />
          <Bowl given={given} eating={mood === "eating"} />
          <Menu menu={guest.menu} onPick={serve} hint={mood === "waiting" ? guest.wishes.find((w) => given.filter((g) => g === w.food).length < w.count)?.food : undefined} />
          <Garden full={full} />
          <Chef umay={umay} />
          <Confetti />
        </Stage>
      </div>
      <p className="sr-only" aria-live="polite">
        {mood === "waiting" && guest.wishes.map((w) => `${w.count} ${t(`food.${w.food}`)}`).join(", ")}
      </p>
      <div className="pointer-events-none absolute inset-x-0 top-7 z-10 flex justify-center gap-1.5">
        {Array.from({ length: ROUNDS }, (_, i) => (
          <span key={i} className={`size-3.5 rounded-full border-2 border-white transition-colors ${i < full.length ? "bg-red" : "bg-white/40"}`} />
        ))}
      </div>
    </>
  );
}

function View() {
  const tall = useTall();
  return <Shot at={tall ? [0, 5, 8.6] : [0, 3.1, 8.6]} look={[0, tall ? 1.2 : 1.42, tall ? 0.9 : 0]} width={tall ? 3.75 : 5.4} fov={36} />;
}

function Chef({ umay }: { umay: RefObject<ReturnType<typeof umayControls>> }) {
  const tall = useTall();
  return <Umay controls={umay} position={tall ? [-1.18, 0.42, 0.2] : [-1.75, 0.42, 0.1]} scale={tall ? 1.05 : 1.35} rotation={[0, 0.45, 0]} />;
}

function Street() {
  const flowers = useMemo(() => Array.from({ length: 22 }, () => ({ at: [rand(-6, 6), 0, rand(-3, -1.4)] as [number, number, number], size: rand(0.8, 1.1) })), []);
  return (
    <>
      <Floor colour="#a9d98b" />
      <Hills y={-0.2} z={-4.5} wide={32} trees={8} flowers={8} colours={["#a9d98b", "#96cc7c", "#bfe39d"]} />
      <Cloud seed={5} position={[-3.8, 4.6, -9]} />
      <Cloud seed={10} position={[4.2, 5.2, -9]} scale={1.2} />
      <Plants kind="yellow" spots={flowers.slice(0, 11)} shadow={false} />
      <Plants kind="pink" spots={flowers.slice(11)} shadow={false} />
      <Plants kind="oak" spots={[{ at: [-4.6, 0, -2.8], size: 2 }, { at: [4.4, 0, -3], size: 1.8 }]} />
      <Model name="house" fit={3} position={[3.9, 0, -5.2]} rotation={[0, -0.5, 0]} />
    </>
  );
}

/** A little wooden stand with a gingham cloth and an awning. */
function Counter() {
  const deep = useTall() ? 2.25 : 1.1;
  const parts = useMemo<Part[]>(() => {
    const wood = toy("#d79a5f", { roughness: 0.75 });
    const dark = toy("#b0723c", { roughness: 0.8 });
    const cloth = toy("#ffffff", { roughness: 0.9, map: gingham() });
    const red = toy("#e5383b", { roughness: 0.75 });
    const cream = toy("#fff6e5", { roughness: 0.8 });
    const box = new THREE.BoxGeometry(1, 1, 1);
    return [
      { geo: box, mat: wood, at: [0, 0.32, 1 + deep / 2], size: [5, 0.64, deep] },
      { geo: box, mat: cloth, at: [0, 0.665, 1 + deep / 2], size: [5.12, 0.05, deep + 0.1] },
      { geo: box, mat: cloth, at: [0, 0.52, 1.06 + deep], size: [5.12, 0.3, 0.05] },
      ...Array.from({ length: 9 }, (_, i): Part => ({ geo: box, mat: dark, at: [(i - 4) * 0.56, 0.2, 1.03 + deep], size: [0.03, 0.4, 0.03] })),
      // The step the guests stand on, so everybody can reach the table.
      { geo: box, mat: dark, at: [0, 0.24, 0.2], size: [5, 0.42, 1.25] },
      ...[-2.6, 2.6].map((x): Part => ({ geo: capsule(0.07, 3.9), mat: dark, at: [x, 2, 0.95] })),
      ...Array.from({ length: 12 }, (_, i): Part => ({ geo: capsule(0.235, 0.5), mat: i % 2 ? cream : red, at: [(i - 5.5) * 0.48, 4.05, 1.12], turn: [1.05, 0, 0] })),
    ];
  }, [deep]);
  return <Parts list={parts} />;
}

const bubblePlate = new THREE.CircleGeometry(1, 48);

/** Where a guest stands: a little right of the middle, with Umay on the left. */
const HERE = 0.25;

function Customer({ guest, mood, given }: { guest: Guest; mood: string; given: string[] }) {
  const ref = useRef<THREE.Group>(null!);
  const cloud = useRef<THREE.Group>(null!);
  const v = useRef({ t: 0, talk: 0 });
  useFrame(({ clock }, raw) => {
    const dt = Math.min(raw, 0.05);
    v.current.t += dt;
    const g = ref.current;
    const inside = mood === "leaving" ? 4.6 : HERE;
    if (mood === "coming") g.position.x = damp(g.position.x, HERE, 3.6, dt);
    else g.position.x = damp(g.position.x, inside, mood === "leaving" ? 2.2 : 8, dt);
    const walking = Math.abs(g.position.x - HERE) > 0.25;
    g.rotation.y = damp(g.rotation.y, mood === "leaving" ? Math.PI / 2 : walking ? Math.PI / 2 : 0, 9, dt);
    g.position.y = 0.46 + (mood === "no" ? 0 : Math.abs(Math.sin(clock.elapsedTime * 2)) * 0.02);
    v.current.talk = mood === "waiting" || mood === "no" ? Math.min(1, v.current.talk + dt * 2) : Math.max(0, v.current.talk - dt * 5);
    const s = springOut(v.current.talk);
    cloud.current.scale.setScalar(Math.max(0.001, s));
    cloud.current.position.y = 2.95 + Math.sin(clock.elapsedTime * 1.4) * 0.03;
  });
  const action: PetAction = mood === "coming" || mood === "leaving" ? "walk" : mood === "no" ? "gesture-negative" : mood === "eating" ? "eat" : "idle";
  return (
    <>
      <group ref={ref} position={[-4.8, 0.46, 0.2]} rotation={[0, Math.PI / 2, 0]}>
        <Pet name={guest.pet} action={action} fit={1.9} />
      </group>
      <group ref={cloud} position={[1.15, 2.95, 0.5]}>
        <Wishes guest={guest} given={given} />
      </group>
    </>
  );
}

/** The order as real little foods, dimmed until they are in the bowl. */
function Wishes({ guest, given }: { guest: Guest; given: string[] }) {
  const cells = guest.wishes.flatMap((w) => Array.from({ length: w.count }, (_, i) => ({ food: w.food, done: given.filter((g) => g === w.food).length > i })));
  const per = cells.length > 3 ? 3 : cells.length;
  const rows = Math.ceil(cells.length / per);
  const wide = 0.32 + per * 0.23;
  const high = 0.3 + rows * 0.24;
  const paper = toy("#ffffff", { roughness: 0.9, emissive: "#ffffff", emissiveIntensity: 0.35 });
  return (
    <group>
      <mesh geometry={bubblePlate} material={paper} scale={[wide, high, 1]} />
      <mesh geometry={bubblePlate} material={paper} position={[-wide * 0.72, -high * 0.95, 0]} scale={0.11} />
      <mesh geometry={bubblePlate} material={paper} position={[-wide * 0.92, -high * 1.22, 0]} scale={0.065} />
      {cells.map((c, i) => {
        const row = Math.floor(i / per);
        const inRow = Math.min(per, cells.length - row * per);
        return (
          <group key={i} position={[((i % per) - (inRow - 1) / 2) * 0.44, ((rows - 1) / 2 - row) * 0.44, 0.12]}>
            <Model name={c.food} fit={0.36} position={[0, -0.15, 0]} rotation={[0.25, 0.4, 0]} />
            {c.done && (
              <mesh position={[0.12, -0.12, 0.25]} geometry={bubblePlate} material={toy("#4fb35a", { emissive: "#4fb35a", emissiveIntensity: 0.3 })} scale={0.1} />
            )}
          </group>
        );
      })}
    </group>
  );
}

function Bowl({ given, eating }: { given: string[]; eating: boolean }) {
  const ref = useRef<THREE.Group>(null!);
  useFrame(({ clock }) => {
    ref.current.rotation.z = eating ? Math.sin(clock.elapsedTime * 24) * 0.05 : 0;
  });
  return (
    <group ref={ref} position={[HERE, 0.7, 1.32]}>
      <Model name="bowl" fit={0.82} />
      {given.map((food, i) => (
        <Dropped key={i} food={food} n={i} gone={eating} />
      ))}
    </group>
  );
}

function Dropped({ food, n, gone }: { food: string; n: number; gone: boolean }) {
  const ref = useRef<THREE.Group>(null!);
  const v = useRef({ t: 0, away: 0 });
  const a = n * 2.4;
  const r = n === 0 ? 0 : 0.17;
  const y = 0.2 + Math.floor(n / 3) * 0.14;
  useFrame((_, dt) => {
    v.current.t += dt;
    const k = clamp(v.current.t / 0.34, 0, 1);
    ref.current.position.set(Math.cos(a) * r, y + (1 - k * k) * 1.5, Math.sin(a) * r);
    ref.current.rotation.set(0.4 + n, a, 0.3 * n);
    if (gone) v.current.away += dt;
    ref.current.scale.setScalar(Math.max(0.001, 1 - clamp((v.current.away - n * 0.16) / 0.3, 0, 1)));
  });
  return (
    <group ref={ref}>
      <Model name={food} fit={0.38} />
    </group>
  );
}

const unseen = new THREE.MeshBasicMaterial({ visible: false });
const hit = new THREE.SphereGeometry(0.56, 10, 8);

function Menu({ menu, onPick, hint }: { menu: string[]; onPick: (food: string) => void; hint?: string }) {
  const tall = useTall();
  return menu.map((food, i) => <Plate key={`${i}-${food}`} food={food} x={tall ? ((i % 2) - 0.5) * 1.5 : (i - 1.5) * 1.14} z={tall ? 1.92 + Math.floor(i / 2) * 1 : 1.88} onPick={() => onPick(food)} hint={hint === food} />);
}

function Plate({ food, x, z, onPick, hint }: { food: string; x: number; z: number; onPick: () => void; hint: boolean }) {
  const ref = useRef<THREE.Group>(null!);
  const v = useRef({ press: 0, idle: 0 });
  useFrame(({ clock }, dt) => {
    const s = v.current;
    s.press = Math.max(0, s.press - dt * 4);
    // After a while the right plate hops by itself: help without words.
    s.idle = hint ? s.idle + dt : 0;
    const nudge = s.idle > 5 ? Math.abs(Math.sin(clock.elapsedTime * 5)) * 0.14 : 0;
    ref.current.position.y = 0.1 + nudge;
    ref.current.rotation.y = clock.elapsedTime * 0.6 + x;
    ref.current.scale.setScalar(1 + s.press * 0.3);
  });
  return (
    <group position={[x, 0.7, z]}>
      <mesh
        geometry={hit}
        material={unseen}
        position={[0, 0.25, 0]}
        onPointerDown={(e) => {
          e.stopPropagation();
          v.current.press = 1;
          v.current.idle = 0;
          onPick();
        }}
      />
      <mesh geometry={G.tube} material={toy("#ffffff", { roughness: 0.25 })} scale={[0.42, 0.05, 0.36]} position-y={0.03} castShadow receiveShadow />
      <mesh geometry={G.tube} material={toy("#dff1ff", { roughness: 0.25 })} scale={[0.31, 0.055, 0.26]} position-y={0.032} />
      <group ref={ref}>
        <Model name={food} fit={0.66} rotation={[0.2, 0, 0]} />
      </group>
    </group>
  );
}

/** Guests who have eaten stay and nap on the grass. */
function Garden({ full }: { full: string[] }) {
  return full.map((pet, i) => (
    <group key={pet} position={[(i % 2 ? 1 : -1) * (2.7 + Math.floor(i / 2) * 0.85), 0, -1.4 - (i % 3) * 0.5]} rotation={[0, (i % 2 ? -1 : 1) * 0.4, 0]}>
      <Pet name={pet} action="gesture-positive" fit={1.05} speed={0.6} />
      <mesh position={[0, 1.25, 0]} scale={0.42}>
        <planeGeometry />
        <meshBasicMaterial map={glyph("♥", "#ff4d6d")} transparent toneMapped={false} />
      </mesh>
    </group>
  ));
}
