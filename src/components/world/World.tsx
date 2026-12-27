"use client";

import { useFrame, useThree, type ThreeEvent } from "@react-three/fiber";
import { useTexture } from "@react-three/drei";
import { useMemo, useRef, useState, type ReactNode, type RefObject } from "react";
import * as THREE from "three";
import { initAudio, sfx } from "@/game/kit/audio";
import { burst, Confetti } from "@/game/kit/fx";
import { LINES, type Line } from "@/game/kit/lines";
import { clamp, damp, lerp, rand, seeded, smooth } from "@/game/kit/math";
import { Model, Pet, type PetAction } from "@/game/kit/Model";
import { capsule, G, Parts, type Part } from "@/game/kit/parts";
import { Plants, type PlantKind, type Spot } from "@/game/kit/plants";
import { Cloud, Shade, Sun } from "@/game/kit/scenery";
import { Light, Stage, useTall } from "@/game/kit/Stage";
import { painted, toy } from "@/game/kit/toy";
import { Teddy } from "@/game/kit/Teddy";
import { Umay, umayControls } from "@/game/kit/Umay";
import { sayLine } from "@/game/kit/voice";
import type { Locale } from "@/i18n/routing";
import { BallPit } from "./BallPit";
import { day } from "./scroll";
import { find, SURPRISES, useFound, type Surprise } from "./surprises";

/** The six stops of the day along one long toy island. */
const STOPS: [number, number, number][] = [[0, 0, 0], [16, 0, -5], [32, 0, 0], [48, 0, -5], [64, 0, 0], [80, 0, -4]];
/** On a wide screen the text card takes one side: +1 left, −1 right, 0 none. */
const CARD: number[] = [0, 0, 1, -1, 1, -1];
const HOURS = [
  { top: "#63bff2", bottom: "#ffe9cf", sun: "#ffe2b8", power: 2.3, ambient: 0.8 },
  { top: "#3fa6ec", bottom: "#dff4ff", sun: "#fff4dc", power: 2.6, ambient: 0.9 },
  { top: "#4aaeee", bottom: "#eaf9ff", sun: "#fff4dc", power: 2.6, ambient: 0.9 },
  { top: "#5aaae4", bottom: "#ffedc6", sun: "#ffe6b5", power: 2.4, ambient: 0.85 },
  { top: "#ef7f5c", bottom: "#ffdba6", sun: "#ffb884", power: 2.2, ambient: 0.75 },
  { top: "#121846", bottom: "#4d4ba0", sun: "#93a4ff", power: 0.75, ambient: 0.5 },
].map((h) => ({ ...h, top: new THREE.Color(h.top), bottom: new THREE.Color(h.bottom), sun: new THREE.Color(h.sun) }));

export default function World({ locale, photos }: { locale: Locale; photos: string[] }) {
  return (
    <Stage style={{ touchAction: "pan-y" }} camera={{ fov: 36, near: 0.1, far: 160, position: [0, 3, 14] }}>
      <DaySky />
      <DayLight />
      <Travel />
      <IslandGround />
      <Touch.Provider locale={locale}>
        {[<MorningScene key="0" />, <PlaytimeScene key="1" />, <GrowingScene key="2" />, <AlbumScene key="3" photos={photos} />, <FriendsScene key="4" />, <NightScene key="5" />].map((scene, i) => (
          <Stop key={i} index={i}>
            {scene}
          </Stop>
        ))}
        <Walker />
      </Touch.Provider>
      <Confetti />
    </Stage>
  );
}

/* ── the light of the day ─────────────────────────────────────────────── */

function mix(pick: (h: (typeof HOURS)[number]) => THREE.Color, out: THREE.Color) {
  const i = clamp(Math.floor(day.at), 0, HOURS.length - 2);
  return out.copy(pick(HOURS[i])).lerp(pick(HOURS[i + 1]), day.at - i);
}
const mixNumber = (pick: (h: (typeof HOURS)[number]) => number) => {
  const i = clamp(Math.floor(day.at), 0, HOURS.length - 2);
  return lerp(pick(HOURS[i]), pick(HOURS[i + 1]), day.at - i);
};

function DaySky() {
  const mesh = useRef<THREE.Mesh>(null!);
  const material = useMemo(
    () =>
      new THREE.ShaderMaterial({
        side: THREE.BackSide,
        depthWrite: false,
        toneMapped: false,
        uniforms: { top: { value: new THREE.Color() }, bottom: { value: new THREE.Color() }, night: { value: 0 }, time: { value: 0 } },
        vertexShader: "varying vec3 d; void main(){ d = normalize(position); gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }",
        fragmentShader: `uniform vec3 top; uniform vec3 bottom; uniform float night; uniform float time; varying vec3 d;
          float hash(vec2 p){ return fract(sin(dot(p, vec2(127.1,311.7)))*43758.5453); }
          void main(){
            vec3 c = mix(bottom, top, smoothstep(-.06, .5, d.y));
            vec2 g = vec2(atan(d.x, -d.z)*22., d.y*26.);
            vec2 id = floor(g); vec2 f = fract(g) - .5;
            float h = hash(id);
            float s = smoothstep(.12, .0, length(f - (vec2(hash(id+3.), hash(id+7.)) - .5)*.6)) * step(.78, h) * smoothstep(.02, .2, d.y);
            c += s * night * (.6 + .4*sin(time*2. + h*40.));
            gl_FragColor = vec4(c, 1.);
            #include <colorspace_fragment>
          }`,
      }),
    []
  );
  useFrame(({ camera, clock }) => {
    mix((h) => h.top, material.uniforms.top.value);
    mix((h) => h.bottom, material.uniforms.bottom.value);
    material.uniforms.night.value = clamp(day.at - 4.2, 0, 0.8) / 0.8;
    material.uniforms.time.value = clock.elapsedTime;
    mesh.current.position.copy(camera.position);
  });
  return (
    <mesh ref={mesh} material={material} renderOrder={-10} frustumCulled={false}>
      <sphereGeometry args={[110, 32, 20]} />
    </mesh>
  );
}

function DayLight() {
  const group = useRef<THREE.Group>(null!);
  useFrame(({ camera, scene }) => {
    // The soft studio light goes out with the sun, or the grass would glow at night.
    scene.environmentIntensity = lerp(0.55, 0.12, clamp(day.at - 4, 0, 1));
    group.current.position.x = camera.position.x;
    group.current.traverse((o) => {
      if (o instanceof THREE.DirectionalLight) {
        mix((h) => h.sun, o.color);
        o.intensity = mixNumber((h) => h.power);
        o.target.position.set(camera.position.x, 0, -1);
        o.target.updateMatrixWorld();
      } else if (o instanceof THREE.HemisphereLight) o.intensity = mixNumber((h) => h.ambient);
    });
  });
  return (
    <group ref={group}>
      <Light sun={[5, 10, 8]} reach={11} />
    </group>
  );
}

/** The camera walks beside the island, slower than the finger scrolls. */
function Travel() {
  const { camera } = useThree();
  const tall = useTall();
  const s = useRef({ at: day.at, first: true });
  const look = useMemo(() => new THREE.Vector3(), []);
  useFrame(({ pointer, size }, raw) => {
    const dt = Math.min(raw, 0.05);
    const v = s.current;
    v.at = v.first ? day.at : damp(v.at, day.at, 4.5, dt);
    v.first = false;
    day.speed = day.at - v.at;
    const i = clamp(Math.floor(v.at), 0, STOPS.length - 2);
    const k = smooth(clamp(v.at - i, 0, 1));
    const x = lerp(STOPS[i][0], STOPS[i + 1][0], k);
    const z = lerp(STOPS[i][2], STOPS[i + 1][2], k);
    const side = tall ? 0 : lerp(CARD[i], CARD[i + 1], k);
    const aspect = size.width / size.height;
    const hero = clamp(1 - v.at, 0, 1);
    // Upright: subject in the upper half, card below. Wide: subject beside the card.
    const distance = tall ? Math.max(13.5, 5.1 / Math.tan(THREE.MathUtils.degToRad(18)) / aspect / 1.55) : 12.5;
    const shift = side * -Math.min(3.4, aspect * 1.9);
    const fall = tall ? lerp(-1.6, 3.5, hero) : lerp(1.85, 2.75, hero);
    camera.position.set(x + shift + (tall ? 0 : pointer.x * 0.35), (tall ? 4.4 : 3.5) + Math.sin(k * Math.PI) * 1.2, z + distance + Math.sin(k * Math.PI) * 2.5);
    look.set(x + shift, fall, z);
    camera.lookAt(look);
  });
  return null;
}

/* ── the island ───────────────────────────────────────────────────────── */

function pathAt(at: number, out = new THREE.Vector3()) {
  const i = clamp(Math.floor(at), 0, STOPS.length - 2);
  const k = clamp(at - i, 0, 1);
  return out.set(lerp(STOPS[i][0], STOPS[i + 1][0], k), 0, lerp(STOPS[i][2], STOPS[i + 1][2], smooth(k)) + 3.6 + Math.sin(k * Math.PI) * 1.1);
}

function IslandGround() {
  const { land, stones, plants } = useMemo(() => {
    const r = seeded(17);
    const greens = ["#8fd07f", "#9bd88a", "#84c776"].map((c) => toy(c, { roughness: 0.95 }));
    const sand = toy("#f3dba6", { roughness: 0.95 });
    const land: Part[] = [];
    for (let i = 0; i <= 26; i++) {
      const at = -0.6 + (i / 26) * 6.2;
      const c = clamp(at, 0, 5);
      const k = Math.floor(clamp(c, 0, 4.999));
      const x = lerp(STOPS[k][0], STOPS[k + 1]?.[0] ?? STOPS[k][0], c - k) + (at - c) * 14;
      const z = lerp(STOPS[k][2], STOPS[k + 1]?.[2] ?? STOPS[k][2], smooth(c - k));
      land.push({ geo: G.ball, mat: greens[i % 3], at: [x, -1.02, z - 1.2 + (r() - 0.5)], size: [6 + r() * 1.5, 1, 7 + r()] });
      land.push({ geo: G.ball, mat: sand, at: [x, -1.42, z - 1], size: [7.2 + r(), 1.05, 8.6 + r()] });
      // Hills behind
      land.push({ geo: G.ball, mat: greens[(i + 1) % 3], at: [x + (r() - 0.5) * 3, -1.4 - r() * 0.5, z - 9.5 - r() * 3], size: [5 + r() * 2, 2.6 + r() * 1.8, 3.4] });
    }
    const pale = toy("#fff3d6", { roughness: 0.9 });
    const stones: Part[] = Array.from({ length: 118 }, (_, i) => {
      const p = pathAt((i / 117) * 5);
      return { geo: G.ball, mat: pale, at: [p.x, -0.02, p.z + (i % 2 ? 0.16 : -0.16)], size: [0.36, 0.07, 0.25] };
    });
    const plants: [PlantKind, Spot[]][] = [];
    const grow = (kind: PlantKind, n: number, size: number, near: number, far: number) =>
      plants.push([
        kind,
        Array.from({ length: n }, () => {
          const at = r() * 5.3 - 0.15;
          const p = pathAt(clamp(at, 0, 5));
          return { at: [p.x + (r() - 0.5) * 6 + (at < 0 ? at * 16 : at > 5 ? (at - 5) * 16 : 0), -0.05, p.z - 3.6 - near - r() * (far - near)] as [number, number, number], turn: r() * 6, size: size * (0.8 + r() * 0.5) };
        }),
      ]);
    grow("oak", 20, 1.9, 4, 7);
    grow("round", 20, 1.7, 3.6, 7);
    grow("blossom", 12, 1.7, 3.8, 6.5);
    grow("pine", 10, 1.8, 5, 7.5);
    grow("bush", 26, 1.2, 3, 6);
    grow("mushroom", 14, 1.7, 2.6, 4.5);
    for (const kind of ["red", "yellow", "white", "pink"] as const) grow(kind, 26, 1.25, -5.4, 4);
    grow("grass", 70, 1.5, -5.6, 4.5);
    grow("rock", 16, 1.4, -5.6, 4);
    return { land, stones, plants };
  }, []);
  const water = useMemo(
    () =>
      new THREE.ShaderMaterial({
        uniforms: { time: { value: 0 }, night: { value: 0 } },
        vertexShader: "varying vec3 w; void main(){ vec4 p = modelMatrix*vec4(position,1.); w = p.xyz; gl_Position = projectionMatrix*viewMatrix*p; }",
        fragmentShader: `uniform float time; uniform float night; varying vec3 w;
          void main(){
            float r = sin(w.x*.9 + time*.8)*sin(w.z*1.3 - time*.6) + sin((w.x+w.z)*2.1 + time)*.4;
            vec3 dayC = mix(vec3(.30,.74,.90), vec3(.52,.88,.96), smoothstep(-.4, 1.2, r));
            vec3 nightC = mix(vec3(.10,.14,.38), vec3(.20,.26,.58), smoothstep(-.4, 1.2, r));
            gl_FragColor = vec4(mix(dayC, nightC, night), 1.);
            #include <colorspace_fragment>
          }`,
      }),
    []
  );
  useFrame(({ clock }) => {
    water.uniforms.time.value = clock.elapsedTime;
    water.uniforms.night.value = clamp((day.at - 4) / 0.9, 0, 1);
  });
  return (
    <>
      <mesh rotation-x={-Math.PI / 2} position={[40, -1, -10]} material={water}>
        <planeGeometry args={[260, 120]} />
      </mesh>
      <Parts list={land} />
      <Parts list={stones} />
      {plants.map(([kind, spots]) => (
        <Plants key={kind} kind={kind} spots={spots.filter((s) => clear(s.at))} shadow={!["red", "yellow", "white", "pink", "grass"].includes(kind)} />
      ))}
    </>
  );
}
/** Keeps plants out of the scenes themselves. */
const clear = ([x, , z]: [number, number, number]) => STOPS.every((s) => Math.abs(x - s[0]) > 5.2 || z < s[2] - 3.4 || z > s[2] + 2.6) && Math.abs(z - nearestPathZ(x)) > 0.7;
function nearestPathZ(x: number) {
  return pathAt(clamp(x / 16, 0, 5)).z;
}

/* ── things that answer a touch ───────────────────────────────────────── */

const Touch = (() => {
  let locale: Locale = "tr";
  /** One world on a page, so the language can simply be kept here. */
  function Provider({ locale: l, children }: { locale: Locale; children: ReactNode }) {
    locale = l;
    return children;
  }
  const say = (line: Line, queue = false) => void sayLine(locale, line, LINES[line][locale], { queue });
  return { Provider, say };
})();

function Touchable({ surprise, onTouch, children, ...props }: { surprise?: Surprise; onTouch?: (e: ThreeEvent<MouseEvent>) => void; children: ReactNode } & React.ComponentProps<"group">) {
  const ref = useRef<THREE.Group>(null!);
  const k = useRef(0);
  useFrame((_, dt) => {
    k.current = Math.max(0, k.current - dt * 1.6);
    const s = Math.sin(k.current * 15) * k.current * 0.14;
    ref.current.scale.set(1 + s, 1 - s, 1 + s);
  });
  return (
    <group {...props}>
      <group
        ref={ref}
        onClick={(e) => {
          e.stopPropagation();
          initAudio();
          k.current = 1;
          onTouch?.(e);
          if (surprise && find(surprise)) {
            window.setTimeout(() => sfx.sparkle(), 250);
            burst(e.point, { count: 34, power: 4 });
          }
        }}
        onPointerOver={() => void (document.body.style.cursor = "pointer")}
        onPointerOut={() => void (document.body.style.cursor = "")}
      >
        {children}
      </group>
    </group>
  );
}

function Friend({ pet, line, surprise, fit = 1, action = "idle", ...props }: { pet: string; line: Line; surprise?: Surprise; fit?: number; action?: PetAction } & React.ComponentProps<"group">) {
  const [happy, setHappy] = useState(false);
  return (
    <Touchable
      {...props}
      surprise={surprise}
      onTouch={() => {
        sfx.boing(4);
        Touch.say(line);
        setHappy(true);
        window.setTimeout(() => setHappy(false), 1800);
      }}
    >
      <Pet name={pet} action={happy ? "dance" : action} fit={fit} />
      <Shade size={fit * 1.2} />
    </Touchable>
  );
}

/** Draws a stop only while it can be seen; its moving parts stop with it. */
function Stop({ index, children }: { index: number; children: ReactNode }) {
  const [near, setNear] = useState(index < 2);
  useFrame(() => {
    const now = Math.abs(day.at - day.speed - index) < 1.35;
    if (now !== near) setNear(now);
  });
  return near ? <group position={STOPS[index]}>{children}</group> : null;
}

/* ── the stops ────────────────────────────────────────────────────────── */

function MorningScene() {
  const tall = useTall();
  const balloon = useRef<THREE.Group>(null!);
  const up = useRef(0);
  useFrame(({ clock }, dt) => {
    up.current = damp(up.current, 0, 0.6, dt);
    balloon.current.position.y = (tall ? 4.5 : 6) + Math.sin(clock.elapsedTime * 0.6) * 0.25 + up.current * 5;
    balloon.current.rotation.y = clock.elapsedTime * 0.2 + up.current * 6;
  });
  return (
    <>
      <group scale={tall ? 0.82 : 1}>
        <BallPit few={tall} />
      </group>
      <Touchable
        surprise="sun"
        position={tall ? [2.75, 10.4, -7] : [6.6, 6.2, -7]}
        onTouch={() => {
          sfx.cheer();
          Touch.say("wow");
        }}
      >
        <Sun scale={tall ? 0.85 : 1.25}  />
      </Touchable>
      <group ref={balloon} position={tall ? [-2.5, 4.5, -5] : [1, 6, -6]} scale={tall ? 0.72 : 1}>
        <Touchable
          surprise="balloon"
          onTouch={() => {
            up.current = 1;
            sfx.whoosh();
            sfx.ding(5);
          }}
        >
          <Model name="hot-air-balloon" fit={2.7} />
        </Touchable>
      </group>
      <Touchable
        surprise="cloud"
        position={tall ? [0.3, 11.6, -10] : [3.7, 7.6, -9]}
        onTouch={(e) => {
          sfx.splash();
          for (let i = 0; i < 4; i++) window.setTimeout(() => burst([e.point.x + rand(-0.8, 0.8), e.point.y - 0.6, e.point.z], { count: 16, colours: ["#6fc6f2", "#bfe9ff"], power: 0.8, up: -1, size: 0.08, weight: 1.6, flat: false }), i * 180);
        }}
      >
        <Cloud seed={6} scale={1.25} />
      </Touchable>
      <Cloud seed={2} position={[-4, 7.6, -11]} scale={1.1} />
      <Cloud seed={11} position={[9, 8.4, -12]} scale={1.4} />
      <Friend pet="chick" line="chick" fit={0.7} position={tall ? [-1.9, 0, 3] : [-4.9, 0, 2.2]} rotation={[0, 0.4, 0]} />
      <Friend pet="bunny" line="bunny" fit={0.95} position={tall ? [1.9, 0, 2.8] : [-5.6, 0, 1]} rotation={[0, 0.5, 0]} />
    </>
  );
}

function PlaytimeScene() {
  const engine = useRef<THREE.Group>(null!);
  const v = useRef({ a: 0, rush: 0, fly: -1 });
  const rocket = useRef<THREE.Group>(null!);
  const track = useMemo<Part[]>(() => {
    const rail = toy("#8a93ad", { roughness: 0.4, metalness: 0.3 });
    const wood = toy("#b9774a", { roughness: 0.85 });
    return [
      { geo: new THREE.TorusGeometry(3.35, 0.035, 8, 96), mat: rail, at: [0, 0.09, 0], turn: [Math.PI / 2, 0, 0] },
      { geo: new THREE.TorusGeometry(2.95, 0.035, 8, 96), mat: rail, at: [0, 0.09, 0], turn: [Math.PI / 2, 0, 0] },
      ...Array.from({ length: 44 }, (_, i): Part => {
        const a = (i / 44) * Math.PI * 2;
        return { geo: new THREE.BoxGeometry(0.62, 0.05, 0.14), mat: wood, at: [Math.cos(a) * 3.15, 0.045, Math.sin(a) * 3.15], turn: [0, -a, 0] };
      }),
    ];
  }, []);
  const blocks = useMemo<Part[]>(() => {
    const box = new THREE.BoxGeometry(1, 1, 1);
    return [
      ["#e5383b", -0.62, 0.55, 0, 0.1],
      ["#3a86ff", 0.6, 0.55, 0.1, -0.15],
      ["#ffc93c", 0.02, 1.62, 0.02, 0.25],
    ].map(([c, x, y, z, t]) => ({ geo: box, mat: toy(c as string, { roughness: 0.45 }), at: [x as number, y as number, z as number], turn: [0, t as number, 0], size: 1.06 }));
  }, []);
  useFrame((_, dt) => {
    const s = v.current;
    s.rush = damp(s.rush, 0, 0.8, dt);
    s.a += dt * (0.42 + s.rush * 2.4);
    engine.current.children.forEach((c, i) => {
      const a = s.a - i * 0.42;
      c.position.set(Math.cos(a) * 3.15, 0.1, Math.sin(a) * 3.15);
      c.rotation.y = -a + Math.PI;
    });
    if (s.fly >= 0) {
      s.fly += dt;
      rocket.current.position.y = s.fly * s.fly * 3.4;
      if (Math.random() < 0.6) burst([STOPS[1][0] + 5.2, rocket.current.position.y + 0.2, STOPS[1][2] - 1.6], { count: 3, colours: ["#ff8a3d", "#ffd23f", "#ffffff"], power: 1, up: -2, size: 0.12, flat: false });
      if (s.fly > 2.6) s.fly = -2;
    } else if (s.fly < -1) {
      rocket.current.position.y = damp(rocket.current.position.y, 0, 2, dt);
      if (rocket.current.position.y < 0.02) s.fly = -1;
    }
  });
  return (
    <>
      <Parts list={track} />
      <Parts list={blocks} />
      <Friend pet="panda" line="panda" fit={0.95} position={[0.02, 2.15, 0.02]} />
      <Touchable
        surprise="train"
        onTouch={() => {
          v.current.rush = 1;
          sfx.whoosh();
          [0, 160, 420].forEach((ms) => window.setTimeout(() => sfx.ding(ms ? 2 : 0), ms));
        }}
      >
        <group ref={engine}>
          <group>
            <Model name="train" fit={1.25} />
          </group>
          {(["monkey", "elephant", "chick"] as const).map((pet, i) => (
            <group key={pet}>
              <Wagon colour={["#e5383b", "#ffc93c", "#1f9a88"][i]} />
              <Pet name={pet} action="dance" fit={0.62} position={[0, 0.36, 0]} />
            </group>
          ))}
        </group>
      </Touchable>
      <group ref={rocket} position={[5.2, 0, -1.6]}>
        <Touchable
          surprise="rocket"
          onTouch={() => {
            if (v.current.fly === -1) v.current.fly = 0;
            sfx.whoosh();
            sfx.crash();
          }}
        >
          <Model name="rocket" fit={2.4} />
        </Touchable>
      </group>
      <Cloud seed={14} position={[-5, 7, -10]} scale={1.3} />
      <Cloud seed={15} position={[5, 8, -11]} scale={1.1} />
    </>
  );
}

function Wagon({ colour }: { colour: string }) {
  const parts = useMemo<Part[]>(() => {
    const box = new THREE.BoxGeometry(1, 1, 1);
    const dark = toy("#3b3f58", { roughness: 0.5 });
    return [
      { geo: box, mat: toy(colour, { roughness: 0.45 }), at: [0, 0.28, 0], size: [0.52, 0.26, 0.84] },
      ...[[-0.27, 0.24], [0.27, 0.24], [-0.27, -0.24], [0.27, -0.24]].map(([x, z]): Part => ({ geo: G.tube, mat: dark, at: [x, 0.12, z], turn: [0, 0, Math.PI / 2], size: [0.12, 0.07, 0.12] })),
    ];
  }, [colour]);
  return <Parts list={parts} />;
}

function GrowingScene() {
  const ruler = useMemo(
    () =>
      painted(512, (ctx, s) => {
        ctx.fillStyle = "#ffe08a";
        ctx.fillRect(0, 0, s, s);
        ctx.fillStyle = "#1f2f56";
        ctx.font = `800 58px ${getComputedStyle(document.documentElement).getPropertyValue("--font-gluten") || "sans-serif"}`;
        ctx.textAlign = "left";
        for (let i = 0; i <= 24; i++) {
          const y = s - (i / 24) * s;
          const long = i % 4 === 0;
          ctx.fillRect(0, y - (long ? 5 : 3), long ? 170 : 90, long ? 10 : 6);
          if (long && i && i < 24) ctx.fillText(String(i * 5), 200, y + 20);
        }
      }),
    []
  );
  const post = useMemo<Part[]>(() => {
    const box = new THREE.BoxGeometry(1, 1, 1);
    return [
      { geo: box, mat: toy("#ffffff", { map: ruler, roughness: 0.6 }), at: [0, 1.35, 0], size: [1.2, 2.7, 0.18] },
      { geo: capsule(0.1, 2.7), mat: toy("#e5383b"), at: [-0.65, 1.35, 0] },
      { geo: capsule(0.1, 2.7), mat: toy("#e5383b"), at: [0.65, 1.35, 0] },
      { geo: G.ball, mat: toy("#e5383b"), at: [0, 2.82, 0], size: [0.85, 0.24, 0.22] },
      { geo: box, mat: toy("#c98d55"), at: [0, 0.08, 0.1], size: [2.2, 0.18, 1] },
    ];
  }, [ruler]);
  return (
    <>
      <group position={[-1.5, 0, -0.8]}>
        <Parts list={post} />
      </group>
      <Friend pet="giraffe" line="giraffe" surprise="giraffe" fit={3} position={[1.7, 0, -0.9]} rotation={[0, -0.25, 0]} />
      <Friend pet="koala" line="koala" fit={0.95} position={[3.4, 0, 0.9]} rotation={[0, -0.5, 0]} />
      <Friend pet="fox" line="fox" fit={0.95} position={[-3.7, 0, 0.3]} rotation={[0, 0.5, 0]} />
      <Cloud seed={21} position={[3, 7, -10]} scale={1.2} />
      <Cloud seed={22} position={[-5, 8, -11]} scale={1.3} />
    </>
  );
}

const cube = new THREE.BoxGeometry(1, 1, 1);
/** Three giant toy blocks with her pictures on every side; a touch rolls one over. */
function AlbumScene({ photos }: { photos: string[] }) {
  return (
    <>
      <Blocks photos={photos} />
      <AppleTree />
      <Friend pet="parrot" line="parrot" fit={0.9} position={[0.75, 4.05, -0.6]} rotation={[0, -0.3, 0]} />
      <Cloud seed={31} position={[-3, 7.4, -10]} scale={1.4} />
      <Cloud seed={32} position={[6, 8, -11]} scale={1.1} />
    </>
  );
}

function Blocks({ photos }: { photos: string[] }) {
  const textures = useTexture(photos);
  const faces = useMemo(
    () =>
      textures.map((t) => {
        // Fill the square face from the middle-top of the picture, where the face is.
        const map = t.clone();
        map.colorSpace = THREE.SRGBColorSpace;
        map.anisotropy = 4;
        return new THREE.MeshStandardMaterial({ map, roughness: 0.55 });
      }),
    [textures]
  );
  const edge = useMemo(() => ["#e5383b", "#ffc93c", "#1f9a88"].map((c) => toy(c, { roughness: 0.4 })), []);
  const spots: [number, number, number, number, number][] = [
    [-1.55, 1.12, 0, 2.2, 0.16],
    [1.2, 0.98, 0.2, 1.92, -0.2],
    [-0.35, 2.98, -0.3, 1.62, 0.08],
  ];
  return spots.map(([x, y, z, size, turn], i) => (
    <PhotoBlock key={i} at={[x, y, z]} size={size} turn={turn} edge={edge[i]} faces={faces.length ? Array.from({ length: 4 }, (_, n) => faces[(i * 3 + n) % faces.length]) : []} />
  ));
}

function PhotoBlock({ at, size, turn, edge, faces }: { at: [number, number, number]; size: number; turn: number; edge: THREE.Material; faces: THREE.Material[] }) {
  const ref = useRef<THREE.Group>(null!);
  const goal = useRef(0);
  const plate = useMemo(() => new THREE.PlaneGeometry(0.86, 0.86), []);
  useFrame((_, dt) => {
    ref.current.rotation.y = damp(ref.current.rotation.y, turn + goal.current * (Math.PI / 2), 6, dt);
    const away = Math.abs(ref.current.rotation.y - (turn + goal.current * (Math.PI / 2)));
    ref.current.position.y = at[1] + Math.min(0.5, away * 0.35);
  });
  return (
    <group
      ref={ref}
      position={at}
      scale={size}
      onClick={(e) => {
        e.stopPropagation();
        initAudio();
        goal.current--;
        sfx.boing(2);
        sfx.whoosh();
      }}
      onPointerOver={() => void (document.body.style.cursor = "pointer")}
      onPointerOut={() => void (document.body.style.cursor = "")}
    >
      <mesh geometry={cube} material={edge} castShadow receiveShadow />
      {faces.map((f, i) => (
        <mesh key={i} geometry={plate} material={f} rotation-y={(i * Math.PI) / 2} position={[Math.sin((i * Math.PI) / 2) * 0.505, 0, Math.cos((i * Math.PI) / 2) * 0.505]} />
      ))}
    </group>
  );
}

const TREE: Spot[] = [{ at: [0, 0, 0], size: 3 }];
function AppleTree() {
  const apples = useRef<THREE.Group>(null!);
  const fall = useRef<number[]>([0, 0, 0, 0, 0]);
  const seats = useMemo<[number, number, number][]>(() => [[-0.9, 2.5, 0.9], [0.2, 3, 1.1], [0.9, 2.4, 0.9], [-0.3, 2.1, 1.25], [0.6, 3.5, 0.7]], []);
  useFrame((_, dt) => {
    apples.current.children.forEach((a, i) => {
      if (fall.current[i] > 0) {
        fall.current[i] += dt;
        const t = fall.current[i];
        const y = seats[i][1] - 6 * t * t;
        a.position.y = Math.max(0.05, y);
        if (t > 4) fall.current[i] = 0;
      } else a.position.y = damp(a.position.y, seats[i][1], 3, dt);
    });
  });
  return (
    <Touchable
      surprise="tree"
      position={[4.3, 0, -1.4]}
      onTouch={() => {
        sfx.boing(-5);
        fall.current = fall.current.map((_, i) => 0.001 - i * 0.0001);
        [350, 480, 600].forEach((ms) => window.setTimeout(() => sfx.thud(0.4), ms));
      }}
    >
      <Plants kind="oak" spots={TREE} />
      <group ref={apples}>
        {seats.map((s, i) => (
          <group key={i} position={s}>
            <Model name="apple" fit={0.36} />
          </group>
        ))}
      </group>
    </Touchable>
  );
}

function FriendsScene() {
  return (
    <>
      <Model name="house" fit={3.7} position={[-0.4, 0, -2.2]} rotation={[0, 0.25, 0]} />
      <Friend pet="cat" line="cat" surprise="cat" fit={1.25} action="eat" position={[-1.9, 0, 1]} rotation={[0, 0.5, 0]} />
      <Friend pet="dog" line="dog" surprise="dog" fit={1.35} action="idle" position={[1.5, 0, 0.9]} rotation={[0, -0.4, 0]} />
      <Friend pet="tiger" line="tiger" fit={0.85} position={[-3.5, 0, -0.4]} rotation={[0, 0.7, 0]} />
      <Model name="bowl" fit={0.62} position={[-1.1, 0, 1.75]} />
      <Model name="fish" fit={0.5} position={[-1.1, 0.16, 1.75]} rotation={[0, 0.6, 0]} />
      <Model name="bowl" fit={0.62} position={[0.75, 0, 1.8]} />
      <Model name="bone" fit={0.46} position={[0.75, 0.2, 1.8]} rotation={[0, 0.5, 0]} />
      <Cloud seed={41} position={[4, 7, -10]} scale={1.3} />
      <Cloud seed={42} position={[-5, 6.4, -11]} scale={1.1} />
    </>
  );
}

function NightScene() {
  const tall = useTall();
  const lamp = useMemo<Part[]>(() => {
    const glow = toy("#fff0b8", { emissive: "#ffd978", emissiveIntensity: 1.2 });
    const wood = toy("#c98d55");
    return [
      { geo: capsule(0.07, 2.3), mat: wood, at: [0, 1.2, 0] },
      { geo: G.tube, mat: wood, at: [0, 0.05, 0], size: [0.45, 0.1, 0.45] },
      { geo: G.dome, mat: glow, at: [0, 2.35, 0], size: [0.7, 0.62, 0.7] },
    ];
  }, []);
  const bed = useMemo<Part[]>(() => {
    const wood = toy("#d79a5f", { roughness: 0.7 });
    const sheet = toy("#ffffff", { roughness: 0.9 });
    const quilt = toy("#e5383b", { roughness: 0.9 });
    const dots = toy("#ffd9da", { roughness: 0.9 });
    const box = new THREE.BoxGeometry(1, 1, 1);
    return [
      { geo: box, mat: wood, at: [0, 0.42, 0], size: [2.3, 0.4, 3.3] },
      { geo: capsule(0.16, 2.1), mat: wood, at: [0, 1.5, -1.66], turn: [0, 0, Math.PI / 2] },
      { geo: box, mat: wood, at: [0, 0.95, -1.66], size: [2.2, 1.1, 0.16] },
      { geo: G.ball, mat: sheet, at: [0, 0.92, -1.05], size: [0.85, 0.24, 0.5] },
      { geo: box, mat: sheet, at: [0, 0.68, 0], size: [2.16, 0.24, 3.14] },
      { geo: G.ball, mat: quilt, at: [0, 0.82, 0.72], size: [1.22, 0.36, 1.35] },
      ...Array.from({ length: 12 }, (_, i): Part => ({ geo: G.ball, mat: dots, at: [((i % 4) - 1.5) * 0.45, 1.13 - Math.abs((i % 4) - 1.5) * 0.05, 0.2 + Math.floor(i / 4) * 0.5], size: [0.09, 0.035, 0.09] })),
    ];
  }, []);
  return (
    <>
      <group rotation-y={0.35}>
        <Parts list={bed} />
        <Umay pose="sleep" position={[0, 0.86, -0.72]} scale={1.15} />
        <Teddy scale={0.8} position={[0.72, 0.9, -0.62]} rotation={[-0.15, -0.3, 0]} />
      </group>
      <group position={[-2.5, 0, -0.9]}>
        <Parts list={lamp} />
        <pointLight position={[0, 2.1, 0.6]} color="#ffcf7a" intensity={16} distance={9} decay={1.8} />
      </group>
      <Friend pet="polar" line="polar" fit={1} position={[2.8, 0, 0.7]} rotation={[0, -0.5, 0]} action="static" />
      <Touchable
        surprise="moon"
        position={tall ? [1.9, 5.6, -9] : [-0.4, 5.6, -9]}
        onTouch={() => {
          sfx.ding(7);
          Touch.say("goodNight");
        }}
      >
        <Moon />
      </Touchable>
    </>
  );
}

function Moon() {
  const parts = useMemo<Part[]>(() => {
    const gold = toy("#fff0bd", { emissive: "#ffe39a", emissiveIntensity: 0.85 });
    const pit = toy("#f4dc97", { emissive: "#e8c868", emissiveIntensity: 0.6 });
    const dark = toy("#8a6a2a");
    return [
      { geo: G.ball, mat: gold, size: 1.15 },
      { geo: G.ball, mat: pit, at: [-0.55, 0.55, 0.78], size: [0.2, 0.2, 0.1] },
      { geo: G.ball, mat: pit, at: [0.68, 0.32, 0.8], size: [0.14, 0.14, 0.08] },
      { geo: capsule(0.035, 0.2), mat: dark, at: [-0.33, 0.06, 1.1], turn: [0, 0, Math.PI / 2] },
      { geo: capsule(0.035, 0.2), mat: dark, at: [0.33, 0.06, 1.1], turn: [0, 0, Math.PI / 2] },
      { geo: G.dome, mat: dark, at: [0, -0.26, 1.08], turn: [Math.PI, 0, 0], size: [0.15, 0.08, 0.04] },
    ];
  }, []);
  return <Parts list={parts} shadow={false} />;
}

/* ── Umay walks along ─────────────────────────────────────────────────── */

const WIDE_SPOTS: [number, number][] = [[5.1, 1.9], [-4.7, 2.7], [-1.5, 0.35], [2.9, 1.5], [-0.2, 2.9], [-1, 2.6]];
const TALL_SPOTS: [number, number][] = [[0, 2.75], [0, 2.4], [-1.5, 0.35], [-0.2, 2.2], [-0.2, 2.9], [0, 2.6]];

function Walker() {
  const tall = useTall();
  const ref = useRef<THREE.Group>(null!);
  const controls: RefObject<ReturnType<typeof umayControls>> = useRef(umayControls("wave"));
  const v = useRef({ x: 5, z: 2, turn: 0, busy: 0, first: true });
  useFrame((_, raw) => {
    const dt = Math.min(raw, 0.05);
    const s = v.current;
    const spots = tall ? TALL_SPOTS : WIDE_SPOTS;
    const i = clamp(Math.floor(day.at), 0, STOPS.length - 2);
    const k = day.at - i;
    const from = [STOPS[i][0] + spots[i][0], STOPS[i][2] + spots[i][1]];
    const to = [STOPS[i + 1][0] + spots[i + 1][0], STOPS[i + 1][2] + spots[i + 1][1]];
    const gx = lerp(from[0], to[0], k);
    const gz = lerp(from[1], to[1], k) + Math.sin(k * Math.PI) * 1.4;
    if (s.first) Object.assign(s, { x: gx, z: gz, first: false });
    const before = s.x;
    s.x = damp(s.x, gx, 3.2, dt);
    s.z = damp(s.z, gz, 3.2, dt);
    const pace = Math.abs(s.x - before) / Math.max(dt, 1e-3);
    s.busy = Math.max(0, s.busy - dt);
    const c = controls.current!;
    if (pace > 0.25) {
      c.pose = pace > 4 ? "run" : "walk";
      c.speed = clamp(pace / 2.2, 0.7, 1.8);
      s.turn = Math.sign(s.x - before) * 1.35;
    } else {
      s.turn = 0;
      if (s.busy === 0) c.pose = day.at < 0.3 ? "wave" : "idle";
    }
    ref.current.position.set(s.x, 0, s.z);
    ref.current.rotation.y = damp(ref.current.rotation.y, s.turn, 7, dt);
    // At night she is in bed, not on the path.
    ref.current.visible = day.at < 4.72;
  });
  return (
    <group ref={ref}>
      <Touchable
        surprise="umay"
        onTouch={() => {
          controls.current!.pose = "cheer";
          controls.current!.happy = 1.5;
          v.current.busy = 2;
          sfx.cheer();
          Touch.say(Math.random() < 0.5 ? "hello" : "hoppa");
        }}
      >
        <Umay controls={controls} scale={tall ? 1.35 : 1.6} />
        <Shade size={1.7} />
      </Touchable>
    </group>
  );
}

/** How many of the twelve surprises have been found. */
export function useSurprises() {
  return { found: useFound().length, all: SURPRISES.length };
}
