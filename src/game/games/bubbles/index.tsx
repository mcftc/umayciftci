"use client";

import { useFrame, useThree } from "@react-three/fiber";
import { Camera, Hash, Palette, PartyPopper, Wind } from "lucide-react";
import { useCallback, useEffect, useMemo, useRef, useState, type RefObject } from "react";
import { useTranslations } from "next-intl";
import * as THREE from "three";
import { bell, pentatonic, sfx } from "../../kit/audio";
import { burst, Confetti } from "../../kit/fx";
import type { Line } from "../../kit/lines";
import { clamp, damp, pick, rand, shuffle } from "../../kit/math";
import { Model, Pet, preload } from "../../kit/Model";
import { LEARN } from "../../kit/palette";
import { useSession } from "../../kit/session";
import { Light, Shot, Sky, Stage } from "../../kit/Stage";
import { glyph } from "../../kit/toy";
import { Chips } from "../../kit/ui";
import { Umay, umayControls } from "../../kit/Umay";
import { Bathroom, WATER } from "./Bathroom";
import { openBreath, type Breath } from "./breath";
import { filmOf, filmTime } from "./film";
import { openHands, type Hands } from "./hands";

type Mode = "free" | "colours" | "numbers" | "hands";

const POOL = 26;
/** Bubbles that drift by on their own; blowing adds more. */
const DRIFTING = 9;
/** Friends who arrive inside bubbles and join the bath; when the tub is full, the party starts. */
const FRIENDS = ["penguin", "cat", "elephant", "bunny", "monkey", "chick", "dog", "crab"] as const;
/** Small treasures that fall into the water. */
const TREASURES = ["star", "strawberry", "banana", "lollypop", "apple", "cupcake"] as const;
const PER_COLOUR = 4;
const COLOUR_ROUNDS = 5;
const LAST_NUMBER = 10;
const MOUTH: [number, number, number] = [0.62, -1.05, 1.6];
preload(...FRIENDS, ...TREASURES, "duck", "boat");

const SPHERE = new THREE.SphereGeometry(1, 36, 26);
const HIT = new THREE.SphereGeometry(1.25, 10, 8);
const unseen = new THREE.MeshBasicMaterial({ visible: false });

interface Bubble {
  on: boolean;
  /** Position across the screen from −1 to 1, whatever its shape. */
  x: number;
  y: number;
  z: number;
  r: number;
  grow: number;
  rise: number;
  phase: number;
  shake: number;
  colour: number | null;
  number: number;
  inside: string | null;
  friend: boolean;
}
const empty = (): Bubble => ({ on: false, x: 0, y: 0, z: 0, r: 0.7, grow: 0, rise: 1, phase: 0, shake: 0, colour: null, number: 0, inside: null, friend: false });

export default function Bubbles() {
  const t = useTranslations("bubbles");
  const { say, finish } = useSession();
  const [mode, setMode] = useState<Mode>("free");
  const [friends, setFriends] = useState<string[]>([]);
  const [target, setTarget] = useState(0);
  const [nextNumber, setNextNumber] = useState(1);
  const [hands, setHands] = useState<Hands | null>(null);
  const [camera, setCamera] = useState<"off" | "opening" | "refused">("off");
  const breath = useRef<Breath | null>(null);
  const holding = useRef(false);
  const [listening, setListening] = useState(false);
  const count = useRef(0);
  const popped = useRef(0);
  const order = useMemo(() => shuffle([0, 1, 2, 3, 4, 5, 6]).slice(0, COLOUR_ROUNDS), []);
  const umay = useRef(umayControls("sit"));
  const done = useRef(false);

  const cheer = useCallback(() => void (umay.current.happy = 1.2), []);
  const end = useCallback(() => {
    if (done.current) return;
    done.current = true;
    cheer();
    void say("super", { queue: true });
    for (let i = 0; i < 6; i++) window.setTimeout(() => (burst([rand(-4, 4), rand(0, 3), 1], { count: 40, power: 6 }), sfx.sparkle()), i * 350);
    window.setTimeout(() => finish(), 3200);
  }, [cheer, finish, say]);

  const switchMode = (next: Mode) => {
    popped.current = 0;
    done.current = false;
    setTarget(0);
    setNextNumber(1);
    setMode(next);
    if (next !== "hands") {
      setHands(null);
      setCamera("off");
    }
    if (next === "free") void say("popIntro");
    if (next === "colours") void say(askFor(order[0]));
    if (next === "numbers") void say("popNumbers");
    if (next === "hands" && !hands) {
      setCamera("opening");
      openHands().then(
        (h) => {
          setHands(h);
          setCamera("off");
          void say("popHands");
        },
        () => {
          setCamera("refused");
          setMode("free");
        }
      );
    }
  };
  // Neither camera nor microphone outlives its use.
  useEffect(() => () => hands?.stop(), [hands]);
  useEffect(() => () => breath.current?.stop(), []);

  const blow = () => {
    holding.current = true;
    if (breath.current || listening) return;
    setListening(true);
    openBreath().then(
      (b) => {
        breath.current = b;
        void say("popBlow");
      },
      // Without a microphone, holding the button still blows.
      () => {}
    );
  };

  const touch = useCallback(
    (b: Bubble, at: THREE.Vector3): boolean => {
      if (done.current) return false;
      const colour = b.colour === null ? null : LEARN[b.colour];
      if (mode === "numbers" && b.number && b.number !== nextNumber) {
        sfx.boing(4);
        return false;
      }
      if (mode === "colours" && colour && b.colour !== order[target]) {
        // Not wrong, just another colour: it says its own name.
        sfx.boing(2);
        void say(colour.id as Line);
        return false;
      }
      count.current++;
      sfx.pop(count.current % 8);
      burst(at, { colours: [colour?.hex ?? "#bfe9ff", "#ffffff", "#ffd6ec"], count: Math.round(10 + b.r * 14), power: 3 + b.r * 2, size: 0.05, weight: 0.7, flat: false });
      if (b.friend) {
        const name = b.inside!;
        setFriends((list) => {
          if (list.includes(name)) return list;
          const more = [...list, name];
          if (more.length === FRIENDS.length) window.setTimeout(end, 2200);
          return more;
        });
        void say(name as Line);
        cheer();
      } else if (mode === "numbers" && b.number) {
        void say(`n${b.number}` as Line);
        cheer();
        if (b.number === LAST_NUMBER) window.setTimeout(end, 700);
        setNextNumber(b.number + 1);
      } else if (mode === "colours" && colour) {
        popped.current++;
        bell(pentatonic(popped.current, 72), 0.05, 0.14);
        if (popped.current === PER_COLOUR) {
          popped.current = 0;
          cheer();
          void say("bravo");
          if (target + 1 === COLOUR_ROUNDS) window.setTimeout(end, 900);
          else {
            setTarget(target + 1);
            void say(askFor(order[target + 1]), { queue: true });
          }
        } else void say(colour.id as Line);
      }
      return true;
    },
    [mode, nextNumber, target, order, say, cheer, end]
  );

  const wanted = LEARN[order[target]];
  return (
    <>
      <div className="absolute inset-0">
        <Stage>
          <Sky top="#bfeaf2" bottom="#e8fbff" />
          <Light sun={[4, 9, 7]} reach={9} power={2.1} ambient={1} />
          <Shot at={[0, 0.2, 13]} look={[0, -0.1, 0]} width={7.8} fov={40} />
          {hands ? <Mirror video={hands.video} /> : <Bathroom />}
          <Field key={mode} mode={mode} target={mode === "colours" ? order[target] : -1} friends={friends} touch={touch} hands={hands} blowing={() => Math.max(holding.current ? 0.75 : 0, breath.current?.read() ?? 0)} umay={umay} />
          <Umay controls={umay} position={[0, WATER + 0.12, 0.62]} scale={2.05} />
          <Bathers friends={friends} />
          <Confetti />
        </Stage>
      </div>
      <div className="pointer-events-none absolute inset-x-0 top-20 z-10 flex justify-center px-20 sm:top-5" aria-live="polite">
        {mode === "colours" && (
          <span className="pop-in rounded-full bg-white px-6 pb-2 pt-3 font-display text-2xl font-extrabold" key={wanted.id}>
            <span className="mr-3 inline-block size-6 rounded-full align-[-3px]" style={{ background: wanted.hex }} />
            {t(`colour.${wanted.id}`)}
          </span>
        )}
        {mode === "numbers" && nextNumber <= LAST_NUMBER && (
          <span className="pop-in rounded-full bg-white px-8 pb-1 pt-4 font-display text-5xl font-extrabold leading-none" key={nextNumber}>
            {nextNumber}
          </span>
        )}
        {camera !== "off" && <span className="rounded-2xl bg-white px-5 py-3 text-center font-bold">{t(camera === "opening" ? "opening" : "refused")}</span>}
        {hands && <span className="rounded-full bg-white/85 px-4 py-2 text-sm">{t("private")}</span>}
      </div>
      <div className="pointer-events-none absolute inset-x-0 bottom-0 z-10 flex flex-col items-center gap-3 p-3 pb-[max(.75rem,env(safe-area-inset-bottom))]">
        <button
          type="button"
          aria-label={t("blowHint")}
          onPointerDown={blow}
          onPointerUp={() => (holding.current = false)}
          onPointerLeave={() => (holding.current = false)}
          onPointerCancel={() => (holding.current = false)}
          onContextMenu={(e) => e.preventDefault()}
          className="btn-toy pointer-events-auto self-end px-6 py-4 text-2xl sm:absolute sm:bottom-5 sm:right-5 sm:px-8 sm:py-6 sm:text-3xl"
          style={{ "--c": "#e5383b" } as React.CSSProperties}
        >
          <Wind className="size-8" /> {t("blow")}
        </button>
        <Chips
          label={t("mode")}
          value={mode}
          onPick={switchMode}
          options={[
            { id: "free", label: t("free"), icon: <PartyPopper className="size-5" /> },
            { id: "colours", label: t("colours"), icon: <Palette className="size-5" /> },
            { id: "numbers", label: t("numbers"), icon: <Hash className="size-5" /> },
            { id: "hands", label: t("hands"), icon: <Camera className="size-5" /> },
          ]}
        />
      </div>
    </>
  );
}

const askFor = (colour: number): Line => {
  const id = LEARN[colour].id;
  return `pop${id[0].toUpperCase()}${id.slice(1)}` as Line;
};

/** The camera picture as the back wall, so bubbles float in the child's own room. */
function Mirror({ video }: { video: HTMLVideoElement }) {
  const { viewport, camera } = useThree();
  const texture = useMemo(() => {
    const v = new THREE.VideoTexture(video);
    v.colorSpace = THREE.SRGBColorSpace;
    return v;
  }, [video]);
  const mesh = useRef<THREE.Mesh>(null!);
  useFrame(() => {
    const { width, height } = viewport.getCurrentViewport(camera, [0, 0, -4]);
    const aspect = (video.videoWidth || 4) / (video.videoHeight || 3);
    const cover = Math.max(width / aspect, height);
    mesh.current.scale.set(-cover * aspect, cover, 1);
  });
  return (
    <mesh ref={mesh} position={[0, 0, -4]}>
      <planeGeometry />
      <meshBasicMaterial map={texture} toneMapped={false} side={THREE.DoubleSide} />
    </mesh>
  );
}

const SEATS: [number, number][] = [[-1.05, 0.35], [1.1, 0.3], [-2.0, -0.25], [2.05, -0.3], [-0.75, -0.75], [0.75, -0.75], [-2.8, 0.2], [2.85, 0.15]];
/** Friends sit in the foam round Umay. */
function Bathers({ friends }: { friends: string[] }) {
  return friends.map((name, i) => <Bather key={name} name={name} seat={SEATS[i]} />);
}
function Bather({ name, seat }: { name: string; seat: [number, number] }) {
  const ref = useRef<THREE.Group>(null!);
  const t = useRef(0);
  const wet = useRef(false);
  useFrame(({ clock }, dt) => {
    t.current += dt;
    const k = Math.min(1, t.current / 0.8);
    const bob = Math.sin(clock.elapsedTime * 1.6 + seat[0] * 3) * 0.05;
    const dip = k < 1 ? 0 : -Math.exp(-(t.current - 0.8) * 4) * Math.cos((t.current - 0.8) * 9) * 0.45;
    ref.current.position.set(seat[0], WATER + 0.26 + (1 - k * k) * 4.5 + bob + dip, seat[1]);
    ref.current.rotation.y = (1 - k) * 5 - seat[0] * 0.12;
    if (k === 1 && !wet.current) {
      wet.current = true;
      sfx.splash();
      burst([seat[0], WATER + 0.4, seat[1]], { count: 26, colours: ["#ffffff", "#dff3ff"], power: 3, size: 0.1, flat: false, weight: 1.3 });
    }
  });
  return (
    <group ref={ref} position={[seat[0], 3, seat[1]]}>
      <Pet name={name} action="dance" fit={1.15} />
    </group>
  );
}

const project = new THREE.Vector3();
const facing = new THREE.Quaternion();

function Field({ mode, target, friends, touch, hands, blowing, umay }: { mode: Mode; target: number; friends: string[]; touch: (b: Bubble, at: THREE.Vector3) => boolean; hands: Hands | null; blowing: () => number; umay: RefObject<ReturnType<typeof umayControls>> }) {
  const { viewport, camera } = useThree();
  const groups = useRef<(THREE.Group | null)[]>([]);
  const giant = useRef<THREE.Mesh>(null!);
  const [, redraw] = useState(0);
  const now = useRef({ friends, target });
  useEffect(() => void (now.current = { friends, target }), [friends, target]);
  const pool = useRef<Bubble[]>(null!);
  const state = useRef({ breath: 0, big: 0, next: 0, sinceFriend: 0, drops: [] as { name: string; x: number; y: number; v: number; id: number }[], id: 0 });

  if (!pool.current) {
    pool.current = Array.from({ length: POOL }, empty);
    const numbers = shuffle(Array.from({ length: LAST_NUMBER }, (_, i) => i + 1));
    for (let i = 0; i < (mode === "numbers" ? LAST_NUMBER : DRIFTING); i++) {
      const lanes = mode === "numbers" ? 5 : DRIFTING;
      launch({ x: (((i % lanes) + 0.5) / lanes - 0.5) * 2, y: mode === "numbers" ? (i < 5 ? 2.9 : 0.75) + (i % 2 ? 0.5 : -0.3) : rand(-1, 4), number: mode === "numbers" ? numbers[i] : 0, grow: 0 });
    }
  }

  function launch(from: Partial<Bubble>) {
    const free = pool.current.find((b) => !b.on);
    if (!free) return;
    const { friends: here, target: wanted } = now.current;
    const s = state.current;
    s.sinceFriend++;
    Object.assign(free, empty(), {
      on: true,
      x: rand(-1, 1),
      y: WATER + 0.4,
      z: rand(-0.6, 1.2),
      r: mode === "numbers" ? 0.74 : rand(0.5, 0.86),
      rise: mode === "numbers" ? 0 : rand(0.45, 0.95),
      phase: rand(0, 6),
      colour: mode === "free" || mode === "hands" ? (Math.random() < 0.55 ? Math.floor(Math.random() * LEARN.length) : null) : Math.floor(Math.random() * LEARN.length),
    } satisfies Partial<Bubble>);
    if (wanted >= 0 && Math.random() < 0.45) free.colour = wanted;
    // Little ones from the wand are empty; the ones that drift by may carry somebody.
    if (from.r === undefined && (mode === "free" || mode === "hands")) {
      const waiting = FRIENDS.filter((f) => !here.includes(f) && !pool.current.some((o) => o.on && o.inside === f));
      if (s.sinceFriend >= 5 && waiting.length) {
        Object.assign(free, { inside: pick(waiting), friend: true, colour: null, r: 0.98, rise: 0.5 });
        s.sinceFriend = 0;
      } else if (Math.random() < 0.3) Object.assign(free, { inside: pick(TREASURES), colour: null });
    }
    Object.assign(free, from);
  }

  const hit = (i: number) => {
    const b = pool.current[i];
    const g = groups.current[i];
    if (!b?.on || !g || b.grow < 0.5) return;
    if (!touch(b, g.position)) {
      b.shake = 1;
      return;
    }
    b.on = false;
    if (b.inside && !b.friend) state.current.drops.push({ name: b.inside, x: g.position.x, y: g.position.y, v: 1.5, id: state.current.id++ });
    // A giant falls apart into little ones.
    if (b.r > 1.25) for (let n = 0; n < 6; n++) launch({ x: b.x + rand(-0.25, 0.25), y: b.y + rand(-0.8, 0.8), r: rand(0.35, 0.55), rise: rand(0.7, 1.3) });
    redraw((n) => n + 1);
  };

  useFrame(({ clock }, raw) => {
    const dt = Math.min(raw, 0.05);
    const time = clock.elapsedTime;
    filmTime.value = time;
    const s = state.current;
    const view = viewport.getCurrentViewport(camera, [0, 0, 0]);
    const wide = Math.min(view.width, 14) / 2 - 0.75;
    const spots = hands?.read() ?? [];
    let changed = false;

    // Blowing: a bubble swells on the wand, and goes when the breath stops or it cannot hold.
    s.breath = damp(s.breath, blowing(), 14, dt);
    umay.current!.look.x = damp(umay.current!.look.x, s.breath > 0.1 ? -0.18 : 0, 6, dt);
    if (s.breath > 0.12 && mode !== "numbers") {
      s.big = Math.min(1.75, s.big + dt * (0.55 + s.breath * 1.1));
      s.next -= dt * s.breath;
      if (s.next < 0) {
        s.next = 0.16;
        launch({ x: MOUTH[0] / wide + rand(-0.1, 0.1), y: MOUTH[1] + 0.4, z: 1.4, r: rand(0.24, 0.42), rise: rand(1.1, 2) });
        changed = true;
      }
    }
    if (s.big > 0.35 && (s.breath < 0.06 || s.big >= 1.75)) {
      launch({ x: MOUTH[0] / wide, y: MOUTH[1] + s.big, z: 0.9, r: s.big, grow: 1, rise: 0.75, colour: null, inside: null, friend: false });
      sfx.whoosh();
      s.big = 0;
      changed = true;
    } else if (s.breath < 0.06) s.big = Math.max(0, s.big - dt);
    giant.current.visible = s.big > 0.05;
    giant.current.position.set(MOUTH[0], MOUTH[1] + s.big * 0.9, MOUTH[2]);
    giant.current.scale.setScalar(s.big * (1 + Math.sin(time * 21) * 0.02));

    let floating = 0;
    pool.current.forEach((b, i) => {
      const g = groups.current[i];
      if (!g) return;
      g.visible = b.on;
      if (!b.on) return;
      floating++;
      b.grow = Math.min(1, b.grow + dt * 2.2);
      b.y += b.rise * dt;
      b.shake = Math.max(0, b.shake - dt * 1.8);
      if (b.y > view.height / 2 + b.r + 0.3) {
        b.on = false;
        changed = true;
        return;
      }
      const x = clamp(b.x * wide + Math.sin(time * 0.7 + b.phase) * 0.35, -wide, wide) + Math.sin(time * 28) * b.shake * 0.12;
      g.position.set(x, b.y + Math.sin(time * 1.1 + b.phase) * 0.12, b.z);
      const wob = Math.sin(time * 2.6 + b.phase) * 0.035 + Math.sin(time * 24) * b.shake * 0.08;
      const size = b.r * (1 - Math.pow(1 - b.grow, 3));
      g.scale.set(size * (1 + wob), size * (1 - wob), size);
      const seat = g.children[2];
      if (seat) seat.quaternion.copy(facing.copy(camera.quaternion));
      if (spots.length) {
        project.copy(g.position).project(camera);
        const sx = (project.x + 1) / 2;
        const sy = (1 - project.y) / 2;
        const ratio = view.width / view.height;
        if (spots.some((h) => Math.hypot((h.x - sx) * ratio, h.y - sy) < 0.05 + b.r * 0.06)) hit(i);
      }
    });
    if (mode !== "numbers" && floating < DRIFTING && Math.random() < dt * 2.2) {
      launch({});
      changed = true;
    }
    if (changed) redraw((n) => n + 1);
  });

  return (
    <>
      {pool.current.map((b, i) => (
        <group key={i} ref={(g) => void (groups.current[i] = g)} visible={false}>
          <mesh
            geometry={HIT}
            material={unseen}
            onPointerDown={(e) => {
              if (!b.on) return;
              e.stopPropagation();
              hit(i);
            }}
          />
          <mesh geometry={SPHERE} material={filmOf(b.colour)} renderOrder={2} />
          <group>
            {b.on && b.number > 0 && (
              <mesh geometry={PLATE} renderOrder={5}>
                <meshBasicMaterial map={glyph(String(b.number), "#1f2f56")} transparent toneMapped={false} depthWrite={false} depthTest={false} />
              </mesh>
            )}
            {b.on && b.inside && (b.friend ? <Pet name={b.inside} action="gesture-positive" fit={1.05} position={[0, -0.5, 0]} /> : <Model name={b.inside} fit={0.85} position={[0, -0.4, 0]} rotation={[0, 0.5, 0]} />)}
          </group>
        </group>
      ))}
      <mesh ref={giant} geometry={SPHERE} material={filmOf(null)} renderOrder={3} visible={false} />
      <Drops list={state.current.drops} />
    </>
  );
}

const PLATE = new THREE.PlaneGeometry(1.35, 1.35);

/** Treasures fall, splash and are gone under the foam. */
function Drops({ list }: { list: { name: string; x: number; y: number; v: number; id: number }[] }) {
  const refs = useRef(new Map<number, THREE.Group>());
  useFrame((_, dt) => {
    for (const d of [...list]) {
      d.v -= 9 * dt;
      d.y += d.v * dt;
      refs.current.get(d.id)?.position.set(d.x, d.y, 0.6);
      refs.current.get(d.id)?.rotation.set(0, d.y * 2, d.y);
      if (d.y < WATER) {
        list.splice(list.indexOf(d), 1);
        const g = refs.current.get(d.id);
        if (g) g.visible = false;
        sfx.splash();
        burst([d.x, WATER + 0.35, 0.6], { count: 16, colours: ["#ffffff", "#dff3ff"], power: 2.4, size: 0.09, flat: false, weight: 1.3 });
      }
    }
  });
  return list.map((d) => (
    <group key={d.id} ref={(g) => void (g ? refs.current.set(d.id, g) : refs.current.delete(d.id))} position={[d.x, d.y, 0.6]}>
      <Model name={d.name} fit={0.6} />
    </group>
  ));
}
