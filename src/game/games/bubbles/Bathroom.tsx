"use client";

import { useFrame } from "@react-three/fiber";
import { useMemo, useRef } from "react";
import * as THREE from "three";
import { rand, seeded } from "../../kit/math";
import { Model } from "../../kit/Model";
import { capsule, G, Parts, type Part } from "../../kit/parts";
import { painted, toy } from "../../kit/toy";

/** Glossy little tiles with a few painted flowers. */
function tiles() {
  return painted(
    512,
    (ctx, s) => {
      const n = 8;
      const c = s / n;
      ctx.fillStyle = "#d9f1ee";
      ctx.fillRect(0, 0, s, s);
      const r = seeded(5);
      for (let y = 0; y < n; y++)
        for (let x = 0; x < n; x++) {
          const v = r();
          ctx.fillStyle = v < 0.1 ? "#b5e6df" : v < 0.17 ? "#ffe3e6" : "#f7fffd";
          ctx.beginPath();
          ctx.roundRect(x * c + 3, y * c + 3, c - 6, c - 6, 9);
          ctx.fill();
          const g = ctx.createLinearGradient(x * c, y * c, x * c + c, y * c + c);
          g.addColorStop(0, "rgba(255,255,255,.75)");
          g.addColorStop(0.4, "rgba(255,255,255,0)");
          ctx.fillStyle = g;
          ctx.fill();
        }
    },
    [3.4, 2.1]
  );
}

export const WATER = -2.72;

export function Bathroom() {
  const wall = useMemo(() => toy("#ffffff", { map: tiles(), roughness: 0.22 }), []);
  const parts = useMemo<Part[]>(() => {
    const white = toy("#ffffff", { roughness: 0.18 });
    const rim = toy("#fff6e5", { roughness: 0.2 });
    const gold = toy("#ffc93c", { roughness: 0.25, metalness: 0.35 });
    const teal = toy("#1f8a7a", { roughness: 0.6 });
    const wood = toy("#c98d55", { roughness: 0.75 });
    const box = new THREE.BoxGeometry(1, 1, 1);
    return [
      // The tub: a deep round bowl with a fat rim, on golden paws.
      { geo: new THREE.SphereGeometry(1, 48, 24, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2), mat: white, at: [0, -2.5, 0], size: [3.7, 2.05, 1.6] },
      { geo: new THREE.TorusGeometry(1, 0.052, 14, 64), mat: rim, at: [0, -2.5, 0], turn: [Math.PI / 2, 0, 0], size: [3.72, 1.62, 2.6] },
      ...[-2.1, 2.1].flatMap((x): Part[] => [
        { geo: G.ball, mat: gold, at: [x, -4.35, 0.95], size: [0.3, 0.32, 0.3] },
        { geo: G.ball, mat: gold, at: [x, -4.55, 1.15], size: [0.34, 0.14, 0.3] },
      ]),
      // Tap
      { geo: capsule(0.12, 1.5), mat: gold, at: [3.05, -1.6, -1.2] },
      { geo: capsule(0.12, 0.65), mat: gold, at: [2.75, -0.8, -1.05], turn: [0, 0.3, Math.PI / 2] },
      { geo: capsule(0.12, 0.22), mat: gold, at: [2.4, -0.96, -0.95] },
      { geo: G.ball, mat: toy("#e5383b", { roughness: 0.3 }), at: [3.05, -0.55, -1.2], size: 0.2 },
      // Shelf with bottles
      { geo: box, mat: wood, at: [-4.4, 1.3, -3.3], size: [2.6, 0.14, 0.7] },
      { geo: capsule(0.2, 0.42), mat: toy("#ff7fa3", { roughness: 0.3 }), at: [-5.2, 1.78, -3.3] },
      { geo: capsule(0.17, 0.62), mat: toy("#8f6fe0", { roughness: 0.3 }), at: [-4.65, 1.85, -3.3] },
      { geo: capsule(0.23, 0.26), mat: toy("#ffc93c", { roughness: 0.3 }), at: [-3.95, 1.72, -3.3] },
      { geo: G.tube, mat: white, at: [-3.95, 2.12, -3.3], size: [0.09, 0.14, 0.09] },
      // Skirting
      { geo: box, mat: teal, at: [0, -3.9, -3.75], size: [26, 0.7, 0.25] },
    ];
  }, []);
  const duck = useRef<THREE.Group>(null!);
  const boat = useRef<THREE.Group>(null!);
  useFrame(({ clock }) => {
    const t = clock.elapsedTime;
    duck.current.position.set(-1.75 + Math.sin(t * 0.4) * 0.2, WATER + 0.34 + Math.sin(t * 1.7) * 0.05, 0.75);
    duck.current.rotation.set(0, 0.5 + Math.sin(t * 0.5) * 0.3, Math.sin(t * 1.4) * 0.08);
    boat.current.position.set(1.8 + Math.sin(t * 0.33 + 2) * 0.2, WATER + 0.3 + Math.sin(t * 1.5 + 1) * 0.05, 0.6);
    boat.current.rotation.set(0, -0.7 + Math.sin(t * 0.4) * 0.2, Math.sin(t * 1.2 + 1) * 0.07);
  });
  return (
    <>
      <mesh position={[0, 1.6, -3.9]} material={wall} receiveShadow>
        <planeGeometry args={[27, 16]} />
      </mesh>
      <mesh position={[0, -4.7, 0]} rotation-x={-Math.PI / 2} material={toy("#7cc9c0", { roughness: 0.5 })} receiveShadow>
        <planeGeometry args={[30, 14]} />
      </mesh>
      <Window />
      <Parts list={parts} />
      <group ref={duck}>
        <Model name="duck" fit={0.85} position={[0, -0.18, 0]} />
      </group>
      <group ref={boat}>
        <Model name="boat" fit={1.25} position={[0, -0.26, 0]} rotation={[0, 0.9, 0]} />
      </group>
      <Foam />
    </>
  );
}

function Window() {
  const parts = useMemo<Part[]>(() => {
    const frame = toy("#ffffff", { roughness: 0.4 });
    const sky = toy("#a8def9", { emissive: "#8fd3f7", emissiveIntensity: 0.55, roughness: 1 });
    const cloud = toy("#ffffff", { emissive: "#ffffff", emissiveIntensity: 0.5 });
    const box = new THREE.BoxGeometry(1, 1, 1);
    return [
      { geo: G.tube, mat: sky, at: [0, 0, 0], turn: [Math.PI / 2, 0, 0], size: [1.15, 0.05, 1.15] },
      { geo: new THREE.TorusGeometry(1.18, 0.13, 14, 56), mat: frame, at: [0, 0, 0.06] },
      { geo: box, mat: frame, at: [0, 0, 0.07], size: [0.1, 2.3, 0.1] },
      { geo: box, mat: frame, at: [0, 0, 0.07], size: [2.3, 0.1, 0.1] },
      { geo: G.ball, mat: cloud, at: [-0.45, 0.35, 0.03], size: [0.3, 0.17, 0.03] },
      { geo: G.ball, mat: cloud, at: [-0.2, 0.42, 0.03], size: [0.22, 0.18, 0.03] },
      { geo: G.ball, mat: cloud, at: [0.5, -0.3, 0.03], size: [0.34, 0.17, 0.03] },
    ];
  }, []);
  return (
    <group position={[4.1, 2.4, -3.8]}>
      <Parts list={parts} shadow={false} />
    </group>
  );
}

const FOAM = 190;
/** Foam that breathes: a heap of white balls over the water. */
function Foam() {
  const ref = useRef<THREE.InstancedMesh>(null!);
  const puffs = useMemo(
    () =>
      Array.from({ length: FOAM }, () => {
        const a = rand(0, Math.PI * 2);
        const d = Math.sqrt(Math.random());
        const x = Math.cos(a) * d * 3.4;
        const z = Math.sin(a) * d * 1.42;
        // Higher at the ends, lower in the middle where Umay sits.
        const pile = 0.16 + Math.abs(x) * 0.09 + rand(0, 0.12);
        return { x, z, y: WATER + pile * rand(0.5, 1), s: rand(0.18, 0.42), p: rand(0, 6) };
      }),
    []
  );
  const m = useMemo(() => new THREE.Matrix4(), []);
  useFrame(({ clock }) => {
    const t = clock.elapsedTime;
    puffs.forEach((f, i) => {
      const s = f.s * (1 + Math.sin(t * 1.3 + f.p) * 0.05);
      m.makeScale(s, s * 0.86, s).setPosition(f.x, f.y + Math.sin(t * 0.9 + f.p) * 0.025, f.z);
      ref.current.setMatrixAt(i, m);
    });
    ref.current.instanceMatrix.needsUpdate = true;
  });
  return <instancedMesh ref={ref} args={[G.bead, toy("#ffffff", { roughness: 0.7, emissive: "#dff3ff", emissiveIntensity: 0.22 }), FOAM]} receiveShadow frustumCulled={false} />;
}
