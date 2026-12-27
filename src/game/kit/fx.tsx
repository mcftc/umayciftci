"use client";

import { useFrame } from "@react-three/fiber";
import { useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { rand } from "./math";
import { PARTY } from "./palette";

interface Bit {
  p: THREE.Vector3;
  v: THREE.Vector3;
  r: THREE.Euler;
  spin: number;
  life: number;
  size: number;
  weight: number;
  flat: boolean;
}
type Burst = (at: THREE.Vector3 | [number, number, number], options?: { count?: number; colours?: string[]; power?: number; up?: number; size?: number; weight?: number; flat?: boolean }) => void;

let live: Burst | null = null;
/** Throws confetti anywhere in the scene that has a <Confetti/> in it. */
export const burst: Burst = (at, options) => live?.(at, options);

const MAX = 320;

export function Confetti() {
  const mesh = useRef<THREE.InstancedMesh>(null!);
  const bits = useMemo<Bit[]>(() => Array.from({ length: MAX }, () => ({ p: new THREE.Vector3(), v: new THREE.Vector3(), r: new THREE.Euler(), spin: 0, life: 0, size: 0, weight: 1, flat: true })), []);
  const next = useRef(0);

  useEffect(() => {
    const colour = new THREE.Color();
    const mine: Burst = (at, { count = 26, colours = PARTY, power = 4, up = 2.4, size = 0.09, weight = 1, flat = true } = {}) => {
      const [x, y, z] = Array.isArray(at) ? at : at.toArray();
      for (let i = 0; i < count; i++) {
        const n = (next.current = (next.current + 1) % MAX);
        const b = bits[n];
        const a = rand(0, Math.PI * 2);
        const lift = rand(-0.4, 1);
        b.p.set(x, y, z);
        b.v.set(Math.cos(a) * power * rand(0.3, 1), lift * power * 0.7 + up, Math.sin(a) * power * rand(0.3, 1));
        b.r.set(rand(0, 6), rand(0, 6), rand(0, 6));
        b.spin = rand(-9, 9);
        b.life = rand(0.9, 1.7);
        b.size = size * rand(0.6, 1.4);
        b.weight = weight;
        b.flat = flat;
        mesh.current.setColorAt(n, colour.set(colours[i % colours.length]));
      }
      if (mesh.current.instanceColor) mesh.current.instanceColor.needsUpdate = true;
    };
    live = mine;
    return () => {
      if (live === mine) live = null;
    };
  }, [bits]);

  const m = useMemo(() => new THREE.Matrix4(), []);
  const q = useMemo(() => new THREE.Quaternion(), []);
  const s = useMemo(() => new THREE.Vector3(), []);
  useFrame((_, raw) => {
    const dt = Math.min(raw, 0.04);
    bits.forEach((b, i) => {
      if (b.life > 0) {
        b.life -= dt;
        b.v.y -= 7.5 * b.weight * dt;
        // Paper falls slowly and flutters.
        b.v.multiplyScalar(Math.exp(-1.9 * dt));
        b.p.addScaledVector(b.v, dt);
        b.r.x += b.spin * dt;
        b.r.z += b.spin * 0.7 * dt;
      }
      const k = b.life > 0 ? Math.min(1, b.life * 3) * b.size : 0;
      m.compose(b.p, q.setFromEuler(b.r), s.set(k, k, b.flat ? k * 0.16 : k));
      mesh.current.setMatrixAt(i, m);
    });
    mesh.current.instanceMatrix.needsUpdate = true;
  });
  return (
    <instancedMesh ref={mesh} args={[undefined, undefined, MAX]} frustumCulled={false}>
      <sphereGeometry args={[1, 8, 6]} />
      <meshStandardMaterial roughness={0.45} />
    </instancedMesh>
  );
}
