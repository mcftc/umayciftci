"use client";

import { Physics, RigidBody, type RapierRigidBody } from "@react-three/rapier";
import { useFrame, useThree } from "@react-three/fiber";
import { RoundedBox } from "@react-three/drei";
import { Heart, User, Users } from "lucide-react";
import { useCallback, useEffect, useMemo, useRef, useState, type RefObject } from "react";
import { useTranslations } from "next-intl";
import * as THREE from "three";
import { bell, pentatonic, sfx } from "../../kit/audio";
import { expose } from "../../kit/debug";
import { burst, Confetti } from "../../kit/fx";
import type { Line } from "../../kit/lines";
import { clamp, damp, rand, seeded } from "../../kit/math";
import { Model, Pet, preload } from "../../kit/Model";
import { PARTY } from "../../kit/palette";
import { Plants } from "../../kit/plants";
import { Cloud, Floor, Hills } from "../../kit/scenery";
import { useSession } from "../../kit/session";
import { Light, Sky, Stage } from "../../kit/Stage";
import { G, Parts, type Part } from "../../kit/parts";
import { glyph, gingham, toy } from "../../kit/toy";
import { Chips } from "../../kit/ui";
import { Umay, umayControls } from "../../kit/Umay";

const SIGNS = "UMAY123ABC";
const H = 0.78;
const DEPTH = 1.1;
const LIVES = 3;
/** Within this distance of the middle a block clicks into place. */
const PERFECT = 0.13;
/** Only this many blocks at the top can still wobble; the ones below have set, or no child would get far. */
const LOOSE = 5;
const FACES = ["bunny", "cat", "panda", "bee", "elephant", "chick", "koala", "fox", "penguin", "parrot"] as const;
preload("hot-air-balloon", ...FACES);

interface Block {
  id: number;
  x: number;
  y: number;
  w: number;
  colour: string;
  sign: string;
  state: "falling" | "set" | "lost";
  fixed: boolean;
}

/** The sky you climb through: from the garden, past the clouds, to the stars. */
const SKIES: { from: number; top: string; bottom: string }[] = [
  { from: 0, top: "#4fb0ee", bottom: "#e2f6ff" },
  { from: 9, top: "#3f8fe6", bottom: "#ffd9b8" },
  { from: 17, top: "#5a4fc0", bottom: "#ffa98f" },
  { from: 26, top: "#141a45", bottom: "#5a55b0" },
];

export default function Tower() {
  const t = useTranslations("tower");
  const { say, finish } = useSession();
  const [blocks, setBlocks] = useState<Block[]>([]);
  const [lives, setLives] = useState(LIVES);
  const [players, setPlayers] = useState<"one" | "two">("one");
  const [turn, setTurn] = useState(0);
  const [score, setScore] = useState(0);
  const crane = useRef({ x: 0, ready: true });
  const top = useRef({ x: 0, y: 0, w: 1.9 });
  const live = useRef({ score: 0, lives: LIVES, over: false, id: 0 });
  const shake = useRef(0);
  useEffect(() => expose("tower", { crane, top }), []);
  const umay = useRef(umayControls("idle"));

  const w = Math.max(1.05, 1.9 - score * 0.028);
  const colour = PARTY[score % PARTY.length];

  const over = useCallback(() => {
    if (live.current.over) return;
    live.current.over = true;
    umay.current.pose = "fall";
    window.setTimeout(() => finish({ score: live.current.score, unit: t("blocks") }), 2300);
  }, [finish, t]);

  const drop = useCallback(() => {
    const c = crane.current;
    if (!c.ready || live.current.over) return;
    c.ready = false;
    const id = ++live.current.id;
    sfx.whoosh();
        setBlocks((list) => [...list, { id, x: c.x, y: top.current.y + 2.75, w, colour, sign: SIGNS[(id - 1) % SIGNS.length], state: "falling", fixed: false }]);
  }, [w, colour]);

  const settled = useCallback(
    (id: number, body: RapierRigidBody) => {
      const l = live.current;
      if (l.over) return;
      const p = body.translation();
      const under = top.current;
      const good = p.y > under.y + H * 0.2;
      if (!good) {
        // It slid off: a cloud heart goes, the tower stays.
        setBlocks((list) => list.map((b) => (b.id === id ? { ...b, state: "lost" } : b)));
        l.lives--;
        setLives(l.lives);
        sfx.oops();
        void say("hoppa");
        if (l.lives <= 0) return over();
      } else {
        const off = p.x - under.x;
        const perfect = l.score > 0 && Math.abs(off) < PERFECT;
        const y = l.score * H + H / 2;
        if (perfect) {
          body.setTranslation({ x: under.x, y, z: 0 }, true);
          body.setLinvel({ x: 0, y: 0, z: 0 }, true);
          body.setAngvel({ x: 0, y: 0, z: 0 }, true);
          body.setRotation({ x: 0, y: 0, z: 0, w: 1 }, true);
          sfx.sparkle();
          burst([under.x, y, 0.7], { count: 34, power: 4.5, colours: ["#ffd23f", "#ffffff"] });
          umay.current.happy = 1.4;
        } else {
          sfx.thud(0.8);
          burst([p.x, y - H / 2, 0.6], { count: 10, power: 2.2, colours: ["#ffffff"], size: 0.06 });
          shake.current = 0.08;
        }
        l.score++;
        bell(pentatonic(l.score, 60), 0.03, 0.14);
        top.current = { x: perfect ? under.x : p.x, y: l.score * H, w };
        setScore(l.score);
        setBlocks((list) => list.map((b, i) => (b.id === id ? { ...b, state: "set" } : list.length - i > LOOSE && b.state === "set" ? { ...b, fixed: true } : b)));
        if (perfect && l.score % 3 === 0) void say("towerPerfect");
        else if (l.score <= 20) void say(`n${l.score}` as Line);
        else if (l.score % 5 === 0) void say("wow");
        umay.current.pose = "cheer";
        window.setTimeout(() => !l.over && (umay.current.pose = "idle"), 700);
      }
      if (players === "two") {
        const next = 1 - turn;
        setTurn(next);
        void say(next ? "turnGrown" : "turnChild", { queue: true });
      }
      crane.current.ready = true;
    },
    [over, players, say, turn, w]
  );

  /** Set blocks that come down mean the tower is falling. */
  const tumbled = useCallback(() => {
    if (live.current.over) return;
    sfx.crash();
    shake.current = 0.5;
    void say("towerFall");
    over();
  }, [over, say]);

  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (e.code === "Space" || e.code === "ArrowDown") {
        e.preventDefault();
        drop();
      }
    };
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, [drop]);

  const sky = [...SKIES].reverse().find((s) => score >= s.from)!;
  return (
    <>
      <div className="absolute inset-0" onPointerDown={drop}>
        <Stage>
          <Sky top={sky.top} bottom={sky.bottom} />
          <Follow top={top} shake={shake} />
          <World score={score} />
          <Physics gravity={[0, -15, 0]} timeStep="vary">
            <RigidBody type="fixed" friction={1.4} position={[0, -0.25, 0]}>
              <RoundedBox args={[3.4, 0.5, 2]} radius={0.14} receiveShadow material={toy("#c98d55", { roughness: 0.7 })} />
            </RigidBody>
            {blocks.map((b) => (
              <Brick key={b.id} block={b} onSettled={settled} onTumble={tumbled} />
            ))}
          </Physics>
          <Crane crane={crane} top={top} w={w} colour={colour} sign={SIGNS[blocks.length % SIGNS.length]} score={score} umay={umay} />
          <Confetti />
        </Stage>
      </div>
      <div className="pointer-events-none absolute inset-x-0 top-3 z-10 flex flex-col items-center gap-1 sm:top-5">
        <span className="rounded-full bg-white px-7 pb-1 pt-3 font-display text-5xl font-extrabold leading-none" aria-label={t("height", { n: score })}>
          {score}
        </span>
        <span className="flex gap-1" aria-label={t("lives", { n: lives })}>
          {Array.from({ length: LIVES }, (_, i) => (
            <Heart key={i} className={i < lives ? "size-7 fill-red text-red" : "size-7 text-white/80"} />
          ))}
        </span>
        {players === "two" && (
          <span key={turn} className="pop-in mt-1 rounded-full px-5 pb-1 pt-2 font-display text-xl font-extrabold text-white" style={{ background: turn ? "#1f8a7a" : "#ff7fa3" }}>
            {t(turn ? "grown" : "child")}
          </span>
        )}
      </div>
      {score === 0 && blocks.length === 0 && (
        <div className="pointer-events-none absolute inset-x-0 bottom-0 z-10 p-3 pb-[max(.75rem,env(safe-area-inset-bottom))]">
          <Chips
            label={t("players")}
            value={players}
            onPick={setPlayers}
            options={[
              { id: "one", label: t("one"), icon: <User className="size-5" /> },
              { id: "two", label: t("two"), icon: <Users className="size-5" /> },
            ]}
          />
        </div>
      )}
    </>
  );
}

function Brick({ block, onSettled, onTumble }: { block: Block; onSettled: (id: number, body: RapierRigidBody) => void; onTumble: () => void }) {
  const body = useRef<RapierRigidBody>(null!);
  const s = useRef({ age: 0, still: 0, told: false, home: 0 });
  useFrame((_, raw) => {
    const b = body.current;
    if (!b) return;
    const v = s.current;
    const dt = Math.min(raw, 0.05);
    v.age += dt;
    const p = b.translation();
    if (block.state === "falling" && !v.told) {
      const speed = Math.hypot(b.linvel().x, b.linvel().y) + Math.abs(b.angvel().z);
      v.still = speed < 0.35 && v.age > 0.3 ? v.still + dt : 0;
      if (v.still > 0.13 || v.age > 2.6 || p.y < -1.5) {
        v.told = true;
        onSettled(block.id, b);
        v.home = b.translation().y;
      }
    } else if (block.state === "set" && !block.fixed && v.told && p.y < v.home - H * 0.9) {
      v.told = false;
      onTumble();
    }
  });
  return (
    <RigidBody ref={body} type={block.fixed ? "fixed" : "dynamic"} position={[block.x, block.y, 0]} friction={1.3} restitution={0.02} density={1.2} linearDamping={0.15} angularDamping={2.2} enabledTranslations={[true, true, false]} enabledRotations={[false, false, true]} colliders="cuboid">
      <BrickShape w={block.w} colour={block.colour} sign={block.sign} />
    </RigidBody>
  );
}

const PLATE = new THREE.PlaneGeometry(0.6, 0.6);
function BrickShape({ w, colour, sign }: { w: number; colour: string; sign: string }) {
  return (
    <group>
      <RoundedBox args={[w, H, DEPTH]} radius={0.09} smoothness={3} castShadow receiveShadow material={toy(colour, { roughness: 0.4 })} />
      <mesh geometry={PLATE} position={[0, 0, DEPTH / 2 + 0.006]}>
        <meshBasicMaterial map={glyph(sign)} transparent toneMapped={false} />
      </mesh>
    </group>
  );
}

/** Umay in her hot-air balloon, carrying the next block from side to side. */
function Crane({ crane, top, w, colour, sign, score, umay }: { crane: RefObject<{ x: number; ready: boolean }>; top: RefObject<{ x: number; y: number }>; w: number; colour: string; sign: string; score: number; umay: RefObject<ReturnType<typeof umayControls>> }) {
  const ref = useRef<THREE.Group>(null!);
  const load = useRef<THREE.Group>(null!);
  const { viewport, camera } = useThree();
  const s = useRef({ t: 0, y: 4 });
  const balloon = useMemo<Part[]>(() => {
    const red = toy("#e5383b", { roughness: 0.55 });
    const cream = toy("#fff6e5", { roughness: 0.55 });
    const wood = toy("#c98d55", { roughness: 0.8 });
    const rope = toy("#8a5a32");
    // Eight slices, two colours.
    const slices = Array.from({ length: 10 }, (_, i): Part => ({ geo: new THREE.SphereGeometry(1, 8, 24, (i / 10) * Math.PI * 2, Math.PI / 5), mat: i % 2 ? red : cream, at: [0, 2.35, 0], size: [1.12, 1.2, 1.12] }));
    return [
      ...slices,
      { geo: new THREE.TorusGeometry(0.62, 0.09, 10, 32), mat: toy("#ffffff", { map: gingham(), roughness: 0.8 }), at: [0, 1.36, 0], turn: [Math.PI / 2, 0, 0] },
      { geo: G.tube, mat: wood, at: [0, 0.16, 0], size: [0.46, 0.44, 0.46] },
      { geo: new THREE.TorusGeometry(0.47, 0.06, 10, 28), mat: rope, at: [0, 0.38, 0], turn: [Math.PI / 2, 0, 0] },
      ...[[-0.4, 0.2], [0.4, 0.2], [-0.4, -0.2], [0.4, -0.2]].map(([x, z]): Part => ({ geo: G.tube, mat: rope, at: [x * 1.1, 0.85, z * 1.1], turn: [0, 0, x > 0 ? -0.13 : 0.13], size: [0.018, 1, 0.018] })),
    ];
  }, []);
  useFrame((_, raw) => {
    const dt = Math.min(raw, 0.05);
    const v = s.current;
    v.t += dt * (0.95 + Math.min(1.1, score * 0.035));
    const wide = Math.min(2.5, viewport.getCurrentViewport(camera, [0, camera.position.y, 0]).width / 2 - 0.9);
    const x = Math.sin(v.t) * wide;
    crane.current!.x = x;
    v.y = damp(v.y, top.current!.y + 3.55, 4, dt);
    ref.current.position.set(x, v.y, 0);
    ref.current.rotation.z = -Math.cos(v.t) * 0.09;
    const show = crane.current!.ready ? 1 : 0;
    load.current.scale.setScalar(damp(load.current.scale.x, show, show ? 12 : 60, dt));
  });
  return (
    <group ref={ref}>
      <group position={[0, 0.05, 0]}>
        <Parts list={balloon} />
        <Umay controls={umay} position={[0, 0.2, 0.06]} scale={0.88} />
      </group>
      <group ref={load} position={[0, -0.8, 0]}>
        <mesh geometry={G.tube} material={toy("#8a5a32")} position-y={0.55} scale={[0.02, 0.5, 0.02]} />
        <BrickShape w={w} colour={colour} sign={sign} />
      </group>
    </group>
  );
}

function Follow({ top, shake }: { top: RefObject<{ x: number; y: number }>; shake: RefObject<number> }) {
  const { camera, size } = useThree();
  const y = useRef(1.6);
  useFrame((_, dt) => {
    const cam = camera as THREE.PerspectiveCamera;
    const tall = size.width / size.height < 0.8;
    y.current = damp(y.current, top.current!.y + (tall ? 1.7 : 2.35), 2.4, Math.min(dt, 0.05));
    const z = tall ? 15 : 14;
    const s = shake.current!;
    cam.position.set((Math.random() - 0.5) * s, y.current + 0.9 + (Math.random() - 0.5) * s, z);
    cam.lookAt(0, y.current + 0.3, 0);
    shake.current = s < 0.005 ? 0 : damp(s, 0, 6, dt);
  });
  return null;
}

/** Everything the tower passes on the way up. */
function World({ score }: { score: number }) {
  const { clouds, stars, fans } = useMemo(() => {
    const r = seeded(11);
    return {
      clouds: Array.from({ length: 16 }, (_, i) => ({ at: [(i % 2 ? 1 : -1) * (3 + r() * 4), 4.5 + i * 1.15, -3 - r() * 6] as [number, number, number], seed: i + 1, size: 0.8 + r() * 0.8 })),
      stars: Array.from({ length: 60 }, () => ({ at: [(r() - 0.5) * 22, 17 + r() * 26, -8] as [number, number, number], size: 0.03 + r() * 0.07 })),
      // A friend waits on a cloud every four blocks.
      fans: FACES.map((name, i) => ({ name, at: [(i % 2 ? 1 : -1) * 2.75, (i + 1) * 4 * H + 0.4, -1.1] as [number, number, number], need: (i + 1) * 4 })),
    };
  }, []);
  const spots = useMemo(() => ({ trees: [-6.5, -4.6, 4.4, 6.2, 8].map((x, i) => ({ at: [x, 0, -2 - (i % 3)] as [number, number, number], size: 1.6 + (i % 2) * 0.4 })), flowers: Array.from({ length: 24 }, () => ({ at: [rand(-7, 7), 0, rand(1.2, 3.4)] as [number, number, number], size: 1 })) }), []);
  const y = clamp(score * H, 0, 60);
  return (
    <>
      <group position-y={y > 9 ? y : 0}>
        <Light sun={[4, 9, 7]} reach={8} ambient={score >= 26 ? 0.6 : 0.85} power={score >= 26 ? 1.7 : 2.5} />
      </group>
      {score < 12 && (
        <group position-y={-0.5}>
          <Floor />
          <Hills z={-4} wide={34} trees={9} flowers={10} />
          <Plants kind="round" spots={spots.trees} />
          <Plants kind="red" spots={spots.flowers.slice(0, 12)} shadow={false} />
          <Plants kind="white" spots={spots.flowers.slice(12)} shadow={false} />
        </group>
      )}
      {clouds.filter((c) => Math.abs(c.at[1] - y) < 9).map((c) => <Cloud key={c.seed} seed={c.seed} position={c.at} scale={c.size} />)}
      {fans.filter((f) => Math.abs(f.at[1] - y) < 7).map((f) => (
        <group key={f.name} position={f.at}>
          <Cloud seed={f.need} drift={0} position={[0, -0.35, 0]} scale={0.62} />
          <Pet name={f.name} action={score >= f.need ? "dance" : "idle"} fit={0.95} rotation={[0, f.at[0] > 0 ? -0.5 : 0.5, 0]} />
        </group>
      ))}
      {score > 12 && stars.map((s, i) => <mesh key={i} geometry={G.bead} material={toy("#fff3c4", { emissive: "#ffe9a8", emissiveIntensity: 1 })} position={s.at} scale={s.size} />)}
      {score > 20 && <Model name="rocket" fit={2.2} position={[4.4, 24, -4]} rotation={[0.2, 0.4, -0.5]} />}
    </>
  );
}
