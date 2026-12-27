"use client";

import { useAnimations, useGLTF } from "@react-three/drei";
import { type ThreeElements } from "@react-three/fiber";
import { useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { addRim } from "./toy";

const url = (name: string) => `/models/${name}.glb`;
export const preload = (...names: string[]) => names.forEach((n) => useGLTF.preload(url(n), false));

const dressed = new WeakMap<THREE.Material, THREE.Material>();
/** Every kit comes with its own material settings; here they all become the same toy plastic. */
function dress(material: THREE.Material): THREE.Material {
  let out = dressed.get(material);
  if (!out) {
    const from = material as THREE.MeshStandardMaterial;
    out = addRim(
      new THREE.MeshStandardMaterial({
        color: from.color,
        map: from.map ?? null,
        roughness: 0.62,
        metalness: 0,
        envMapIntensity: 0.9,
        vertexColors: from.vertexColors,
        side: from.side,
        transparent: from.transparent,
        opacity: from.opacity,
        alphaTest: from.alphaTest,
      })
    );
    dressed.set(material, out);
  }
  return out;
}

function useModel(name: string) {
  const { scene, animations } = useGLTF(url(name), false);
  const object = useMemo(() => {
    const copy = scene.clone(true);
    copy.traverse((o) => {
      if (o instanceof THREE.Mesh) {
        o.material = Array.isArray(o.material) ? o.material.map(dress) : dress(o.material);
        o.castShadow = o.receiveShadow = true;
      }
    });
    return copy;
  }, [scene]);
  return { object, animations };
}

/** A model from public/models, standing on its own feet. `fit` scales its largest side to that many units. */
export function Model({ name, fit, ...props }: { name: string; fit?: number } & ThreeElements["group"]) {
  const { object } = useModel(name);
  const scale = useFit(object, fit);
  return (
    <group {...props}>
      <primitive object={object} scale={scale} />
    </group>
  );
}

function useFit(object: THREE.Object3D, fit?: number) {
  return useMemo(() => {
    if (!fit) return 1;
    const size = new THREE.Box3().setFromObject(object).getSize(new THREE.Vector3());
    return fit / Math.max(size.x, size.y, size.z);
  }, [object, fit]);
}

export type PetAction = "static" | "idle" | "walk" | "run" | "eat" | "dance" | "gesture-positive" | "gesture-negative";

/** One of the cube pets, alive. */
export function Pet({ name, action = "idle", fit = 1, speed = 1, ...props }: { name: string; action?: PetAction; fit?: number; speed?: number } & ThreeElements["group"]) {
  const { object, animations } = useModel(name);
  const scale = useFit(object, fit);
  const root = useRef<THREE.Group>(null!);
  const { actions } = useAnimations(animations, root);
  useEffect(() => {
    const next = actions[action];
    if (!next) return;
    next.reset().fadeIn(0.18).play();
    // Pets of a group must not move in step.
    next.time = Math.random() * next.getClip().duration;
    next.timeScale = speed;
    return () => void next.fadeOut(0.18);
  }, [actions, action, speed]);
  return (
    <group {...props}>
      <group ref={root} scale={scale}>
        <primitive object={object} />
      </group>
    </group>
  );
}

/** One mesh drawn many times: grass, trees, flowers. */
export function Scatter({ name, spots, shadow = true }: { name: string; spots: { at: [number, number, number]; turn?: number; size?: number }[]; shadow?: boolean }) {
  const { object } = useModel(name);
  const meshes = useMemo(() => {
    object.updateMatrixWorld(true);
    const out: { geometry: THREE.BufferGeometry; material: THREE.Material | THREE.Material[]; local: THREE.Matrix4 }[] = [];
    object.traverse((o) => {
      if (o instanceof THREE.Mesh) out.push({ geometry: o.geometry, material: o.material, local: o.matrixWorld.clone() });
    });
    return out;
  }, [object]);
  return meshes.map((mesh, i) => <ScatterMesh key={i} {...mesh} spots={spots} shadow={shadow} />);
}

function ScatterMesh({ geometry, material, local, spots, shadow }: { geometry: THREE.BufferGeometry; material: THREE.Material | THREE.Material[]; local: THREE.Matrix4; spots: Parameters<typeof Scatter>[0]["spots"]; shadow: boolean }) {
  const ref = useRef<THREE.InstancedMesh>(null!);
  useEffect(() => {
    const m = new THREE.Matrix4();
    const q = new THREE.Quaternion();
    spots.forEach(({ at, turn = 0, size = 1 }, i) => {
      m.compose(new THREE.Vector3(...at), q.setFromEuler(new THREE.Euler(0, turn, 0)), new THREE.Vector3(size, size, size)).multiply(local);
      ref.current.setMatrixAt(i, m);
    });
    ref.current.instanceMatrix.needsUpdate = true;
    ref.current.computeBoundingSphere();
  }, [spots, local]);
  return <instancedMesh ref={ref} args={[geometry, material, spots.length]} castShadow={shadow} receiveShadow />;
}
