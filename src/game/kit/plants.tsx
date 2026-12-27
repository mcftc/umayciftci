"use client";

import { useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { addRim } from "./toy";

export interface Spot {
  at: [number, number, number];
  turn?: number;
  size?: number;
}
type Blob3 = { kind?: "ball" | "stem" | "cone"; at: [number, number, number]; size: [number, number, number]; colour: string };

const ball = new THREE.IcosahedronGeometry(1, 2);
const stem = new THREE.CylinderGeometry(0.75, 1, 1, 12);
const cone = new THREE.ConeGeometry(1, 1, 24, 1);

/** Paints the parts into one coloured mesh, darker underneath as if light came through the leaves. */
function sculpt(parts: Blob3[]) {
  const geos = parts.map(({ kind = "ball", at, size, colour }) => {
    const shape = { ball, stem, cone }[kind];
    const g = shape.index ? shape.toNonIndexed() : shape.clone();
    if (kind === "ball") {
      // An icosphere has flat faces; a sphere's normal is its own direction.
      g.setAttribute("normal", g.getAttribute("position").clone());
    }
    const p = g.getAttribute("position");
    const base = new THREE.Color(colour);
    const c = new Float32Array(p.count * 3);
    const out = new THREE.Color();
    for (let i = 0; i < p.count; i++) {
      const h = kind === "ball" ? p.getY(i) * 0.5 + 0.5 : p.getY(i) + 0.5;
      out.copy(base).multiplyScalar(0.8 + h * 0.28);
      c.set([out.r, out.g, out.b], i * 3);
    }
    g.setAttribute("color", new THREE.BufferAttribute(c, 3));
    g.applyMatrix4(new THREE.Matrix4().compose(new THREE.Vector3(...at), new THREE.Quaternion(), new THREE.Vector3(...size)));
    g.deleteAttribute("uv");
    return g;
  });
  return mergeGeometries(geos)!;
}

const petals = (colour: string): Blob3[] => [
  { kind: "stem", at: [0, 0.14, 0], size: [0.018, 0.28, 0.018], colour: "#4da04f" },
  { at: [0.05, 0.1, 0], size: [0.06, 0.018, 0.03], colour: "#5fb75c" },
  ...Array.from({ length: 6 }, (_, i): Blob3 => {
    const a = (i / 6) * Math.PI * 2;
    return { at: [Math.cos(a) * 0.065, 0.3 + Math.sin(a) * 0.065, 0], size: [0.045, 0.045, 0.026], colour };
  }),
  { at: [0, 0.3, 0.012], size: [0.036, 0.036, 0.03], colour: colour === "#ffd23f" ? "#ff9d2e" : "#ffd23f" },
];

const KINDS = {
  oak: () =>
    sculpt([
      { kind: "stem", at: [0, 0.3, 0], size: [0.1, 0.62, 0.1], colour: "#a8693d" },
      { at: [0, 0.92, 0], size: [0.46, 0.42, 0.44], colour: "#5fb865" },
      { at: [-0.3, 0.76, 0.08], size: [0.3, 0.27, 0.3], colour: "#57ae5e" },
      { at: [0.3, 0.78, 0.04], size: [0.32, 0.28, 0.3], colour: "#69c26c" },
      { at: [0.08, 1.2, 0.02], size: [0.3, 0.28, 0.3], colour: "#74cb74" },
      { at: [-0.14, 1.02, 0.28], size: [0.2, 0.18, 0.16], colour: "#7bd07a" },
    ]),
  round: () =>
    sculpt([
      { kind: "stem", at: [0, 0.32, 0], size: [0.075, 0.66, 0.075], colour: "#b9774a" },
      { at: [0, 0.98, 0], size: [0.4, 0.5, 0.4], colour: "#8ccf5e" },
      { at: [0.12, 1.12, 0.2], size: [0.2, 0.22, 0.2], colour: "#9ada6d" },
    ]),
  pine: () =>
    sculpt([
      { kind: "stem", at: [0, 0.16, 0], size: [0.09, 0.34, 0.09], colour: "#96603a" },
      { kind: "cone", at: [0, 0.56, 0], size: [0.46, 0.62, 0.46], colour: "#3f9a6c" },
      { kind: "cone", at: [0, 0.92, 0], size: [0.36, 0.54, 0.36], colour: "#48a877" },
      { kind: "cone", at: [0, 1.24, 0], size: [0.25, 0.46, 0.25], colour: "#55b683" },
    ]),
  blossom: () =>
    sculpt([
      { kind: "stem", at: [0, 0.3, 0], size: [0.085, 0.62, 0.085], colour: "#8f5b45" },
      { at: [0, 0.94, 0], size: [0.42, 0.38, 0.4], colour: "#ffb3c7" },
      { at: [-0.28, 0.8, 0.06], size: [0.27, 0.24, 0.26], colour: "#ff9fb8" },
      { at: [0.29, 0.83, 0], size: [0.28, 0.25, 0.27], colour: "#ffc4d3" },
      { at: [0.03, 1.2, 0.04], size: [0.25, 0.22, 0.24], colour: "#ffd3de" },
    ]),
  palm: () =>
    sculpt([
      ...Array.from({ length: 6 }, (_, i): Blob3 => ({ at: [Math.sin(i * 0.42) * 0.16, 0.12 + i * 0.22, 0], size: [0.1 - i * 0.006, 0.14, 0.1 - i * 0.006], colour: i % 2 ? "#b9824e" : "#a87342" })),
      ...Array.from({ length: 7 }, (_, i): Blob3[] => {
        const a = (i / 7) * Math.PI * 2;
        return [0.18, 0.4, 0.6].map((d, k) => ({ at: [0.14 + Math.cos(a) * d, 1.44 - k * k * 0.06, Math.sin(a) * d], size: [0.15 - k * 0.025, 0.05, 0.15 - k * 0.025], colour: k % 2 ? "#4fae5c" : "#5fbf68" }));
      }).flat(),
      { at: [0.06, 1.36, 0.1], size: [0.075, 0.075, 0.075], colour: "#8a5a32" },
      { at: [0.22, 1.35, 0.08], size: [0.07, 0.07, 0.07], colour: "#8a5a32" },
    ]),
  bush: () =>
    sculpt([
      { at: [0, 0.22, 0], size: [0.34, 0.28, 0.28], colour: "#5fb865" },
      { at: [-0.28, 0.16, 0.05], size: [0.22, 0.2, 0.2], colour: "#53a95a" },
      { at: [0.28, 0.17, 0.03], size: [0.24, 0.21, 0.21], colour: "#6fc56f" },
      { at: [0.05, 0.32, 0.12], size: [0.18, 0.15, 0.15], colour: "#7bd07a" },
    ]),
  red: () => sculpt(petals("#f0474b")),
  yellow: () => sculpt(petals("#ffd23f")),
  pink: () => sculpt(petals("#ff8fb0")),
  white: () => sculpt(petals("#ffffff")),
  grass: () => sculpt([-0.09, -0.03, 0.04, 0.1].map((x, i): Blob3 => ({ kind: "cone", at: [x, 0.07 + (i % 2) * 0.025, (i % 3) * 0.03], size: [0.025, 0.15 + (i % 2) * 0.06, 0.02], colour: "#62b85f" }))),
  mushroom: () =>
    sculpt([
      { kind: "stem", at: [0, 0.09, 0], size: [0.05, 0.18, 0.05], colour: "#fff1dc" },
      { at: [0, 0.19, 0], size: [0.14, 0.09, 0.14], colour: "#e8413f" },
      { at: [0.05, 0.255, 0.05], size: [0.026, 0.018, 0.026], colour: "#ffffff" },
      { at: [-0.06, 0.24, 0.04], size: [0.022, 0.018, 0.022], colour: "#ffffff" },
      { at: [0.0, 0.265, -0.05], size: [0.024, 0.016, 0.024], colour: "#ffffff" },
    ]),
  rock: () =>
    sculpt([
      { at: [0, 0.08, 0], size: [0.18, 0.12, 0.14], colour: "#b9bfd0" },
      { at: [0.13, 0.05, 0.05], size: [0.1, 0.075, 0.09], colour: "#a6adc2" },
    ]),
} satisfies Record<string, () => THREE.BufferGeometry>;
export type PlantKind = keyof typeof KINDS;

const made = new Map<PlantKind, THREE.BufferGeometry>();
let leaf: THREE.MeshStandardMaterial | undefined;

/** Soft home-made plants, all copies in one draw call. */
export function Plants({ kind, spots, shadow = true }: { kind: PlantKind; spots: Spot[]; shadow?: boolean }) {
  const ref = useRef<THREE.InstancedMesh>(null!);
  const geometry = useMemo(() => {
    if (!made.has(kind)) made.set(kind, KINDS[kind]());
    return made.get(kind)!;
  }, [kind]);
  leaf ??= addRim(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.82, envMapIntensity: 0.8 }));
  useEffect(() => {
    if (!ref.current) return;
    const m = new THREE.Matrix4();
    const q = new THREE.Quaternion();
    spots.forEach(({ at, turn = 0, size = 1 }, i) => ref.current.setMatrixAt(i, m.compose(new THREE.Vector3(...at), q.setFromEuler(new THREE.Euler(0, turn, 0)), new THREE.Vector3(size, size, size))));
    ref.current.instanceMatrix.needsUpdate = true;
    ref.current.computeBoundingSphere();
  }, [spots]);
  if (!spots.length) return null;
  return <instancedMesh key={spots.length} ref={ref} args={[geometry, leaf, spots.length]} castShadow={shadow} receiveShadow />;
}
