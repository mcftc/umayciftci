"use client";

import { useFrame, type ThreeElements } from "@react-three/fiber";
import { useMemo, useRef } from "react";
import * as THREE from "three";
import { seeded } from "./math";
import { G, Parts, type Part } from "./parts";
import { Plants, type PlantKind, type Spot } from "./plants";
import { blob, toy } from "./toy";

const cloudMat = () => toy("#ffffff", { roughness: 0.95, emissive: "#cfe6f7", emissiveIntensity: 0.35 });

export function Cloud({ seed = 1, drift = 0.12, ...props }: { seed?: number; drift?: number } & ThreeElements["group"]) {
  const parts = useMemo<Part[]>(() => {
    const r = seeded(seed);
    const mat = cloudMat();
    return Array.from({ length: 6 }, (_, i) => {
      const s = 0.5 + r() * 0.45 - Math.abs(i - 2.5) * 0.09;
      return { geo: G.ball, mat, at: [(i - 2.5) * 0.52, r() * 0.22, (r() - 0.5) * 0.5], size: [s, s * 0.8, s * 0.85] } satisfies Part;
    });
  }, [seed]);
  const ref = useRef<THREE.Group>(null!);
  useFrame(({ clock }) => {
    ref.current.position.x = Math.sin(clock.elapsedTime * drift + seed) * 0.8;
    ref.current.position.y = Math.sin(clock.elapsedTime * 0.5 + seed * 2) * 0.08;
  });
  return (
    <group {...props}>
      <group ref={ref}>
        <Parts list={parts} shadow={false} />
      </group>
    </group>
  );
}

/** Soft round hills with trees and flowers, the same ones every time. */
export function Hills({ y = 0, z = 0, wide = 30, seed = 3, colours = ["#8fd07f", "#7cc571", "#a5dc8f"], trees = 16, flowers = 26 }: { y?: number; z?: number; wide?: number; seed?: number; colours?: string[]; trees?: number; flowers?: number }) {
  const { hills, spots } = useMemo(() => {
    const r = seeded(seed);
    const hills = Array.from({ length: 7 }, (_, i) => ({
      at: [((i + 0.5) / 7 - 0.5) * wide + (r() - 0.5) * 2, -1.6 - r() * 0.6, -4 - r() * 5 - (i % 2) * 3] as [number, number, number],
      size: [4.2 + r() * 2.6, 2.6 + r() * 1.3, 3.2 + r() * 1.5] as [number, number, number],
      colour: colours[i % colours.length],
    }));
    /** Stands things on whichever hill is highest there. */
    const ground = (x: number, zz: number) => {
      let top = -1.6;
      for (const h of hills) {
        const dx = (x - h.at[0]) / h.size[0];
        const dz = (zz - h.at[2]) / h.size[2];
        const k = 1 - dx * dx - dz * dz;
        if (k > 0) top = Math.max(top, h.at[1] + h.size[1] * Math.sqrt(k));
      }
      return top;
    };
    const place = (n: number, size: number, front: number, depth: number): Spot[] =>
      Array.from({ length: n }, () => {
        const x = (r() - 0.5) * wide * 0.95;
        const zz = front - r() * depth;
        return { at: [x, ground(x, zz) - 0.03, zz], turn: r() * 6, size: size * (0.75 + r() * 0.5) } satisfies Spot;
      }).filter((s) => s.at[1] > -0.9);
    const spots: [PlantKind, Spot[], boolean][] = [
      ["oak", place(trees, 1.5, -4, 6), true],
      ["round", place(trees, 1.4, -3.4, 6), true],
      ["blossom", place(Math.ceil(trees / 2), 1.35, -3.2, 4), true],
      ["bush", place(trees, 1.1, -2.4, 4), true],
      ["red", place(flowers, 1.25, -1.6, 3), false],
      ["yellow", place(flowers, 1.2, -1.6, 3), false],
      ["white", place(flowers, 1.1, -1.6, 3), false],
      ["grass", place(flowers * 2, 1.5, -1.4, 4), false],
    ];
    return { hills, spots };
  }, [seed, wide, colours, trees, flowers]);
  return (
    <group position={[0, y, z]}>
      {hills.map((h, i) => (
        <mesh key={i} position={h.at} scale={h.size} geometry={G.ball} material={toy(h.colour, { roughness: 0.95 })} receiveShadow />
      ))}
      {spots.map(([kind, list, shadow]) => (
        <Plants key={kind} kind={kind} spots={list} shadow={shadow} />
      ))}
    </group>
  );
}

export function Floor({ colour = "#8fd07f", size = 40, y = 0 }: { colour?: string; size?: number; y?: number }) {
  return (
    <mesh rotation-x={-Math.PI / 2} position-y={y} receiveShadow material={toy(colour, { roughness: 0.95 })}>
      <circleGeometry args={[size, 48]} />
    </mesh>
  );
}

const plane = new THREE.PlaneGeometry(1, 1);
/** Cheap round shadow under something that moves. */
export function Shade({ size = 1, ...props }: { size?: number } & ThreeElements["mesh"]) {
  const material = useMemo(() => new THREE.MeshBasicMaterial({ map: blob(), transparent: true, depthWrite: false }), []);
  return <mesh geometry={plane} material={material} rotation-x={-Math.PI / 2} position-y={0.012} scale={size} {...props} />;
}

/** A sun with a face, because every child draws one. */
export function Sun({ asleep = false, ...props }: { asleep?: boolean } & ThreeElements["group"]) {
  const rays = useRef<THREE.Group>(null!);
  const list = useMemo<Part[]>(() => {
    const gold = toy("#ffd23f", { emissive: "#ffb300", emissiveIntensity: 0.55 });
    return Array.from({ length: 12 }, (_, i) => {
      const a = (i / 12) * Math.PI * 2;
      return { geo: G.cone, mat: gold, at: [Math.cos(a) * 1.35, Math.sin(a) * 1.35, 0], turn: [0, 0, a - Math.PI / 2], size: [0.16, 0.42 + (i % 2) * 0.16, 0.12] } satisfies Part;
    });
  }, []);
  const face = useMemo<Part[]>(() => {
    const gold = toy("#ffdc5c", { emissive: "#ffb300", emissiveIntensity: 0.5 });
    const dark = toy("#7a4a10");
    const blush = toy("#ff9f5a");
    const eye = asleep ? ([0.13, 0.02, 0.05] as [number, number, number]) : ([0.085, 0.12, 0.05] as [number, number, number]);
    return [
      { geo: G.ball, mat: gold, size: [1, 1, 0.55] },
      { geo: G.bead, mat: dark, at: [-0.33, 0.12, 0.52], size: eye },
      { geo: G.bead, mat: dark, at: [0.33, 0.12, 0.52], size: eye },
      { geo: G.ball, mat: blush, at: [-0.55, -0.14, 0.42], size: [0.14, 0.1, 0.05] },
      { geo: G.ball, mat: blush, at: [0.55, -0.14, 0.42], size: [0.14, 0.1, 0.05] },
      { geo: G.dome, mat: dark, at: [0, -0.12, 0.52], turn: [Math.PI, 0, 0], size: [0.2, asleep ? 0.05 : 0.17, 0.05] },
    ];
  }, [asleep]);
  useFrame((_, dt) => void (rays.current.rotation.z += dt * 0.25));
  return (
    <group {...props}>
      <group ref={rays}>
        <Parts list={list} shadow={false} />
      </group>
      <Parts list={face} shadow={false} />
    </group>
  );
}
