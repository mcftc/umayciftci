"use client";

import { useMemo } from "react";
import * as THREE from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";

type V3 = [number, number, number];

export interface Part {
  geo: THREE.BufferGeometry;
  mat: THREE.Material;
  at?: V3;
  turn?: V3;
  size?: V3 | number;
}

/** Many little shapes, one draw call per material: a character is dozens of parts but must stay cheap. */
export function Parts({ list, shadow = true }: { list: Part[]; shadow?: boolean }) {
  const merged = useMemo(() => {
    const byMaterial = new Map<THREE.Material, THREE.BufferGeometry[]>();
    const m = new THREE.Matrix4();
    const q = new THREE.Quaternion();
    for (const { geo, mat, at = [0, 0, 0], turn = [0, 0, 0], size = 1 } of list) {
      const g = (geo.index ? geo.toNonIndexed() : geo.clone()) as THREE.BufferGeometry;
      const s = typeof size === "number" ? ([size, size, size] as V3) : size;
      m.compose(new THREE.Vector3(...at), q.setFromEuler(new THREE.Euler(...turn)), new THREE.Vector3(...s));
      g.applyMatrix4(m);
      for (const name of Object.keys(g.attributes)) if (!["position", "normal", "uv"].includes(name)) g.deleteAttribute(name);
      byMaterial.set(mat, [...(byMaterial.get(mat) ?? []), g]);
    }
    return [...byMaterial].map(([mat, geos]) => ({ mat, geo: mergeGeometries(geos)! }));
  }, [list]);
  return merged.map(({ mat, geo }) => <mesh key={mat.uuid} geometry={geo} material={mat} castShadow={shadow} receiveShadow={shadow} />);
}

/* Shared shapes; sizes are given by the part. */
export const G = {
  ball: new THREE.SphereGeometry(1, 32, 24),
  bead: new THREE.SphereGeometry(1, 14, 10),
  dome: new THREE.SphereGeometry(1, 36, 18, 0, Math.PI * 2, 0, Math.PI / 2),
  disc: new THREE.CircleGeometry(1, 28),
  tube: new THREE.CylinderGeometry(1, 1, 1, 28),
  cone: new THREE.ConeGeometry(1, 1, 28),
};
export const capsule = (r: number, l: number) => new THREE.CapsuleGeometry(r, l, 8, 18);
export const ring = (r: number, t: number, arc = Math.PI * 2) => new THREE.TorusGeometry(r, t, 12, 36, arc);
