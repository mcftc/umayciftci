"use client";

import { useFrame } from "@react-three/fiber";
import { useCallback, useEffect, useMemo, useRef, useState, type RefObject } from "react";
import { useTranslations } from "next-intl";
import * as THREE from "three";
import { bell, marimba, sfx } from "../../kit/audio";
import { burst, Confetti } from "../../kit/fx";
import type { Line } from "../../kit/lines";
import { damp, rand } from "../../kit/math";
import { Model, Pet, preload } from "../../kit/Model";
import { LEARN } from "../../kit/palette";
import { capsule, G, Parts, type Part } from "../../kit/parts";
import { Shade } from "../../kit/scenery";
import { useSession } from "../../kit/session";
import { Light, Shot, Sky, Stage, useTall } from "../../kit/Stage";
import { toy } from "../../kit/toy";
import { BigButton } from "../../kit/ui";
import { Umay, umayControls } from "../../kit/Umay";
import { beat, startBand, stopBand } from "./loop";

interface Player {
  pet: string;
  at: [number, number, number];
  gear: "drum" | "hands" | "shaker" | "bass" | "guitar" | "marimba" | "bells" | "mic";
  light: string;
}
/** On an upright phone: three steps, wide enough for a finger each. */
const TALL: Record<string, [number, number, number]> = {
  panda: [-1.35, 1.9, -1.4], elephant: [0, 1.9, -1.55], monkey: [1.35, 1.9, -1.4],
  chick: [-1.35, 0.9, -0.2], fox: [0, 0.9, -0.2], parrot: [1.35, 0.9, -0.2],
  cat: [-1.2, 0.3, 1.15], bunny: [1.2, 0.3, 1.15],
};

const PLAYERS: Player[] = [
  { pet: "panda", at: [-2.55, 0.9, -1.3], gear: "bass", light: "#8f6fe0" },
  { pet: "elephant", at: [-0.88, 0.9, -1.55], gear: "drum", light: "#3a86ff" },
  { pet: "fox", at: [0.88, 0.9, -1.55], gear: "marimba", light: "#ff8a3d" },
  { pet: "monkey", at: [2.55, 0.9, -1.3], gear: "guitar", light: "#ffc93c" },
  { pet: "chick", at: [-2.75, 0.3, 0.45], gear: "shaker", light: "#ffc93c" },
  { pet: "cat", at: [-1.05, 0.3, 0.55], gear: "mic", light: "#ff7fa3" },
  { pet: "bunny", at: [1.05, 0.3, 0.55], gear: "hands", light: "#4fb35a" },
  { pet: "parrot", at: [2.75, 0.3, 0.45], gear: "bells", light: "#e5383b" },
];
/** Eight keys, C to C, in the colours of the games. */
const KEYS = [0, 2, 4, 5, 7, 9, 11, 12].map((n, i) => ({ midi: 72 + n, colour: [...LEARN.map((c) => c.hex), "#1f8a7a"][i] }));
preload(...PLAYERS.map((p) => p.pet), "guitar");

export default function Band() {
  const t = useTranslations("band");
  const { say, finish } = useSession();
  const [awake, setAwake] = useState<Set<string>>(() => new Set());
  const playing = useRef(awake);
  useEffect(() => void (playing.current = awake), [awake]);
  const umay = useRef(umayControls("idle"));
  const partied = useRef(false);

  useEffect(() => {
    startBand(() => playing.current);
    return stopBand;
  }, []);

  const toggle = useCallback(
    (p: Player) => {
      const next = new Set(playing.current);
      if (next.has(p.pet)) {
        next.delete(p.pet);
        sfx.whoosh();
      } else {
        next.add(p.pet);
        sfx.pop(next.size);
        burst([p.at[0], p.at[1] + 1, p.at[2] + 0.3], { count: 16, colours: [p.light, "#ffffff"], power: 3 });
        void say(p.pet as Line);
      }
      setAwake(next);
      umay.current.pose = next.size === 0 ? "idle" : next.size >= 5 ? "cheer" : "wave";
      if (next.size === PLAYERS.length && !partied.current) {
        partied.current = true;
        void say("bandAll", { queue: true });
        for (let i = 0; i < 8; i++) window.setTimeout(() => burst([rand(-3, 3), 3.4, rand(-1, 1)], { count: 34, power: 4 }), 600 + i * 460);
      }
    },
    [say]
  );

  return (
    <>
      <div className="absolute inset-0">
        <Stage>
          <Sky top="#2b2e6b" bottom="#8a63c9" />
          <Light sun={[2, 9, 7]} reach={7} power={1.7} ambient={0.75} sky="#cdbcff" ground="#ffb38a" />
          <Show awake={awake} toggle={toggle} umay={umay} />
          <Confetti />
        </Stage>
      </div>
      <div className="pointer-events-none absolute inset-x-0 bottom-0 z-10 flex flex-col items-center gap-3 p-3 pb-[max(.75rem,env(safe-area-inset-bottom))]">
        {awake.size > 0 && (
          <BigButton colour="#1f8a7a" className="pointer-events-auto px-5 py-3 text-lg" onClick={() => finish()}>
            {t("bow")}
          </BigButton>
        )}
        <div className="pointer-events-auto flex w-full max-w-3xl touch-none items-end gap-1.5 rounded-3xl bg-white/25 p-2" role="group" aria-label={t("keys")}>
          {KEYS.map((k, i) => (
            <Key key={k.midi} midi={k.midi} colour={k.colour} n={i + 1} />
          ))}
        </div>
      </div>
    </>
  );
}

function Show({ awake, toggle, umay }: { awake: Set<string>; toggle: (p: Player) => void; umay: RefObject<ReturnType<typeof umayControls>> }) {
  const tall = useTall();
  const players = useMemo(() => PLAYERS.map((p) => (tall ? { ...p, at: TALL[p.pet] } : p)), [tall]);
  return (
    <>
      <Shot at={[0, tall ? 4.6 : 3.5, tall ? 10 : 9.4]} look={[0, tall ? 0.95 : 1, -0.2]} width={tall ? 4.3 : 7.6} fov={36} />
      <Theatre key={String(tall)} awake={awake} players={players} tall={tall} />
      {players.map((p) => (
        <Musician key={p.pet} player={p} on={awake.has(p.pet)} onTouch={() => toggle(p)} />
      ))}
      <Umay controls={umay} position={[0, tall ? 0.3 : 0.02, tall ? 1.4 : 1.75]} scale={0.95} />
    </>
  );
}

function Key({ midi, colour, n }: { midi: number; colour: string; n: number }) {
  const play = () => {
    marimba(midi, 0, 0.4);
    bell(midi, 0, 0.05);
  };
  return (
    <button
      type="button"
      aria-label={String(n)}
      onPointerDown={(e) => {
        // Sliding a finger along the keys plays them all.
        (e.target as HTMLElement).releasePointerCapture(e.pointerId);
        play();
      }}
      onPointerEnter={(e) => e.buttons > 0 && play()}
      onKeyDown={(e) => (e.key === "Enter" || e.key === " ") && play()}
      className="flex-1 rounded-2xl shadow-[inset_0_-.5rem_0_rgba(0,0,0,.15),inset_0_.25rem_0_rgba(255,255,255,.4)] transition-transform active:translate-y-1.5"
      style={{ background: colour, height: `clamp(4rem, ${13 - n * 0.45}vh, 7.5rem)` }}
    />
  );
}

/** The stage: steps, a red gingham curtain and lamps that follow the band. */
function Theatre({ awake, players, tall }: { awake: Set<string>; players: Player[]; tall: boolean }) {
  const parts = useMemo<Part[]>(() => {
    const wood = toy("#d79a5f", { roughness: 0.7 });
    const edge = toy("#b87a42", { roughness: 0.7 });
    const curtain = toy("#d92d33", { roughness: 0.85 });
    const dark = toy("#b32329", { roughness: 0.85 });
    const gold = toy("#ffc93c", { roughness: 0.35 });
    const box = new THREE.BoxGeometry(1, 1, 1);
    return [
      ...(tall ? [[0.3, 1.9, 0.9], [0.9, 0.45, -0.2], [1.9, -0.75, -1.5]] : [[0.3, 1.25, 0.4], [0.9, -0.45, -1.4]]).flatMap(([top, front, middle]): Part[] => [
        { geo: box, mat: wood, at: [0, top / 2, middle], size: [7.6, top, (front - middle) * 2] },
        { geo: box, mat: edge, at: [0, top - 0.05, front + 0.01], size: [7.7, 0.1, 0.06] },
      ]),
      ...Array.from({ length: 26 }, (_, i): Part => ({ geo: capsule(0.2, 3.9), mat: i % 2 ? curtain : dark, at: [(i - 12.5) * 0.33, 2.6, -2.75 + (i % 2) * 0.06] })),
      ...[-1, 1].flatMap((side) => Array.from({ length: 6 }, (_, i): Part => ({ geo: capsule(0.19, 4.2), mat: i % 2 ? dark : curtain, at: [side * (4.05 + i * 0.28), 2.4, -1.2 + i * 0.2] }))),
      ...Array.from({ length: 15 }, (_, i): Part => ({ geo: G.ball, mat: curtain, at: [(i - 7) * 0.62, 4.55 - Math.abs(Math.sin(i * 1.57)) * 0.1, -2.1], size: [0.36, 0.42, 0.2] })),
      ...Array.from({ length: 15 }, (_, i): Part => ({ geo: G.bead, mat: gold, at: [(i - 7) * 0.62, 4.1, -1.95], size: 0.07 })),
    ];
  }, [tall]);
  return (
    <>
      <mesh rotation-x={-Math.PI / 2} receiveShadow material={toy("#6a4fb0", { roughness: 0.95 })} position-y={-0.02}>
        <circleGeometry args={[24, 48]} />
      </mesh>
      <Parts list={parts} />
      {players.map((p) => (
        <Beam key={p.pet} at={p.at} colour={p.light} on={awake.has(p.pet)} />
      ))}
    </>
  );
}

const beamShape = new THREE.CylinderGeometry(0.14, 0.85, 4.4, 28, 1, true);
/** A lamp's cone of light: only glow, no real light, so eight cost nothing. */
function Beam({ at, colour, on }: { at: [number, number, number]; colour: string; on: boolean }) {
  const material = useMemo(
    () =>
      new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        side: THREE.DoubleSide,
        blending: THREE.AdditiveBlending,
        uniforms: { colour: { value: new THREE.Color(colour) }, power: { value: 0 } },
        vertexShader: "varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.); }",
        fragmentShader: "uniform vec3 colour; uniform float power; varying vec2 vUv; void main(){ gl_FragColor = vec4(colour, pow(vUv.y, 1.4) * .5 * power); }",
      }),
    [colour]
  );
  useFrame((_, dt) => {
    const pulse = 0.75 + 0.25 * Math.pow(1 - (beat() % 1), 2);
    material.uniforms.power.value = damp(material.uniforms.power.value, on ? pulse : 0, on ? 14 : 5, dt);
  });
  return <mesh geometry={beamShape} material={material} position={[at[0], at[1] + 2.15, at[2]]} />;
}

const unseen = new THREE.MeshBasicMaterial({ visible: false });
const hit = new THREE.SphereGeometry(0.78, 10, 8);

function Musician({ player, on, onTouch }: { player: Player; on: boolean; onTouch: () => void }) {
  const body = useRef<THREE.Group>(null!);
  const gear = useRef<THREE.Group>(null!);
  useFrame(({ clock }, dt) => {
    const b = beat();
    const g = body.current;
    if (on) {
      const bounce = Math.abs(Math.sin(b * Math.PI));
      g.position.y = bounce * 0.16;
      g.rotation.z = Math.sin(b * Math.PI) * 0.12;
      g.scale.set(1.04 - bounce * 0.06, 0.95 + bounce * 0.09, 1.04 - bounce * 0.06);
      gear.current.rotation.z = Math.sin(b * Math.PI * 2) * 0.12;
    } else {
      // Asleep: slow breathing, head down.
      const breath = Math.sin(clock.elapsedTime * 1.6 + player.at[0]);
      g.position.y = damp(g.position.y, 0, 8, dt);
      g.rotation.z = damp(g.rotation.z, 0, 8, dt);
      g.scale.set(1.03, 0.9 + breath * 0.02, 1.03);
      gear.current.rotation.z = damp(gear.current.rotation.z, 0, 8, dt);
    }
  });
  return (
    <group position={player.at}>
      <mesh
        geometry={hit}
        material={unseen}
        position={[0, 0.5, 0.1]}
        onPointerDown={(e) => {
          e.stopPropagation();
          onTouch();
        }}
      />
      <Shade size={1.3} />
      <group ref={body}>
        <Pet name={player.pet} action={on ? "dance" : "static"} fit={0.98} />
        {!on && <Zzz />}
      </group>
      <group ref={gear} position={[0, 0, 0.45]}>
        <Gear kind={player.gear} />
      </group>
    </group>
  );
}

function Zzz() {
  const ref = useRef<THREE.Group>(null!);
  useFrame(({ clock }) => {
    ref.current.children.forEach((c, i) => {
      const k = (clock.elapsedTime * 0.35 + i / 3) % 1;
      c.position.set(0.32 + k * 0.28, 0.85 + k * 0.6, 0.2);
      c.scale.setScalar(Math.sin(k * Math.PI) * 0.075);
    });
  });
  return (
    <group ref={ref}>
      {[0, 1, 2].map((i) => (
        <mesh key={i} geometry={G.bead} material={toy("#ffffff", { emissive: "#dcd2ff", emissiveIntensity: 0.6 })} />
      ))}
    </group>
  );
}

function Gear({ kind }: { kind: Player["gear"] }) {
  const parts = useMemo<Part[]>(() => {
    const white = toy("#fff6e5");
    const red = toy("#e5383b");
    const gold = toy("#ffc93c", { roughness: 0.3 });
    const steel = toy("#aab4cf", { roughness: 0.25, metalness: 0.4 });
    if (kind === "drum")
      return [
        { geo: G.tube, mat: red, at: [0, 0.22, 0.12], turn: [0.35, 0, 0], size: [0.36, 0.34, 0.36] },
        { geo: G.tube, mat: white, at: [0, 0.385, 0.18], turn: [0.35, 0, 0], size: [0.34, 0.02, 0.34] },
        { geo: new THREE.TorusGeometry(0.36, 0.03, 8, 32), mat: gold, at: [0, 0.375, 0.175], turn: [Math.PI / 2 + 0.35, 0, 0] },
      ];
    if (kind === "marimba")
      return KEYS.slice(0, 7).map((k, i): Part => ({ geo: new THREE.BoxGeometry(0.1, 0.05, 0.42 - i * 0.03), mat: toy(k.colour, { roughness: 0.4 }), at: [(i - 3) * 0.13, 0.3, 0.12], turn: [0.45, 0, 0] }));
    if (kind === "shaker")
      return [-0.42, 0.42].flatMap((x): Part[] => [
        { geo: G.ball, mat: x < 0 ? red : toy("#3a86ff"), at: [x, 0.5, 0], size: 0.12 },
        { geo: capsule(0.025, 0.18), mat: white, at: [x, 0.33, 0] },
      ]);
    if (kind === "bells")
      return [-0.24, 0, 0.24].flatMap((x, i): Part[] => [
        { geo: G.dome, mat: gold, at: [x, 0.34, 0.1], size: [0.12 - i * 0.012, 0.15, 0.12 - i * 0.012] },
        { geo: G.bead, mat: red, at: [x, 0.5, 0.1], size: 0.03 },
      ]);
    if (kind === "mic")
      return [
        { geo: capsule(0.018, 0.55), mat: steel, at: [0.18, 0.3, 0.14] },
        { geo: G.ball, mat: toy("#3b3f58", { roughness: 0.4 }), at: [0.18, 0.64, 0.14], size: 0.085 },
        { geo: G.tube, mat: steel, at: [0.18, 0.02, 0.14], size: [0.13, 0.03, 0.13] },
      ];
    if (kind === "bass")
      return [
        { geo: G.ball, mat: toy("#8f6fe0", { roughness: 0.35 }), at: [0.1, 0.28, 0.1], size: [0.28, 0.32, 0.09] },
        { geo: capsule(0.03, 0.62), mat: toy("#6b4527"), at: [-0.16, 0.66, 0.12], turn: [0, 0, 0.6] },
        { geo: G.tube, mat: white, at: [0.1, 0.28, 0.19], turn: [Math.PI / 2, 0, 0], size: [0.08, 0.01, 0.08] },
      ];
    if (kind === "hands")
      return [-0.4, 0.4].map((x): Part => ({ geo: G.tube, mat: gold, at: [x, 0.44, 0.05], turn: [0, 0, Math.PI / 2], size: [0.17, 0.03, 0.17] }));
    return [];
  }, [kind]);
  if (kind === "guitar") return <Model name="guitar" fit={0.95} position={[0.1, 0.22, 0.12]} rotation={[0, 0, 0.7]} />;
  return <Parts list={parts} />;
}
