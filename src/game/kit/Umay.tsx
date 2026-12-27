"use client";

import { useFrame, type ThreeElements } from "@react-three/fiber";
import { useMemo, useRef, type RefObject } from "react";
import * as THREE from "three";
import { TEETH } from "@/lib/umay";
import { damp } from "./math";
import { capsule, G, Parts, ring, type Part } from "./parts";
import { C } from "./palette";
import { gingham, knit, toy } from "./toy";

export type Pose = "idle" | "walk" | "run" | "wave" | "cheer" | "sit" | "sleep" | "jump" | "fall" | "reach";

/** What a game may change every frame without re-rendering. */
export interface UmayControls {
  pose: Pose;
  /** 1 is a normal toddle. */
  speed: number;
  /** Where the head looks, in radians. */
  look: { x: number; y: number };
  happy: number;
}
export const umayControls = (pose: Pose = "idle"): UmayControls => ({ pose, speed: 1, look: { x: 0, y: 0 }, happy: 0 });

const TOOTH_X = [-0.0115, 0.0115, -0.0325, 0.0325];

/**
 * Umay as a toy, one unit tall: the red knitted hat with its huge gingham bow, the lace collar, jeans
 * and mustard boots of the family's favourite picture, big blue eyes, and exactly the teeth she has (`TEETH`).
 */
function useParts() {
  return useMemo(() => {
    const skin = toy(C.skin, { roughness: 0.62 });
    const blush = toy("#ffab98", { roughness: 0.9 });
    const hair = toy(C.hair, { roughness: 0.7 });
    const red = toy("#e23338", { roughness: 0.78 });
    const lace = toy("#fffaf0", { roughness: 0.85 });
    const denim = toy(C.denim, { roughness: 0.85 });
    const boot = toy(C.mustard, { roughness: 0.6 });
    const sole = toy("#8a5a1c", { roughness: 0.8 });
    const hat = toy("#ffffff", { roughness: 0.92, map: knit() });
    const brim = toy("#cf2a30", { roughness: 0.9 });
    const bow = toy("#ffffff", { roughness: 0.8, map: gingham() });
    const white = toy("#ffffff", { roughness: 0.2 });
    const iris = toy("#3f8fe0", { roughness: 0.12 });
    const dark = toy("#1a1a2e", { roughness: 0.1 });
    const shine = toy("#ffffff", { emissive: "#ffffff", emissiveIntensity: 0.9 });
    const mouth = toy("#8c2333", { roughness: 0.5 });

    const scallops: Part[] = Array.from({ length: 13 }, (_, i) => {
      const a = (i / 13) * Math.PI * 2;
      return { geo: G.bead, mat: lace, at: [Math.sin(a) * 0.155, 0.225 + Math.cos(a) * -0.012, Math.cos(a) * 0.145], size: [0.047, 0.018, 0.047] };
    });
    const torso: Part[] = [
      { geo: G.ball, mat: red, at: [0, 0.1, 0], size: [0.185, 0.19, 0.165] },
      { geo: G.ball, mat: denim, at: [0, -0.035, 0], size: [0.172, 0.115, 0.158] },
      { geo: ring(0.168, 0.02), mat: red, at: [0, 0.005, 0], turn: [Math.PI / 2, 0, 0], size: [1, 0.92, 1] },
      ...scallops,
      { geo: G.ball, mat: lace, at: [0, 0.232, 0], size: [0.135, 0.022, 0.125] },
      { geo: G.bead, mat: lace, at: [-0.028, 0.155, 0.158], turn: [0, 0, 0.5], size: [0.027, 0.014, 0.01] },
      { geo: G.bead, mat: lace, at: [0.028, 0.155, 0.158], turn: [0, 0, -0.5], size: [0.027, 0.014, 0.01] },
      { geo: G.bead, mat: lace, at: [0, 0.153, 0.163], size: 0.01 },
    ];
    const arm: Part[] = [
      { geo: capsule(0.052, 0.1), mat: red, at: [0, -0.075, 0] },
      { geo: ring(0.045, 0.012), mat: red, at: [0, -0.138, 0], turn: [Math.PI / 2, 0, 0] },
      { geo: G.ball, mat: skin, at: [0, -0.172, 0], size: [0.044, 0.048, 0.04] },
      { geo: G.bead, mat: skin, at: [0, -0.165, 0.038], size: 0.018 },
    ];
    const leg: Part[] = [
      { geo: capsule(0.066, 0.075), mat: denim, at: [0, -0.06, 0] },
      { geo: ring(0.066, 0.014), mat: toy("#6f8fc4", { roughness: 0.85 }), at: [0, -0.115, 0], turn: [Math.PI / 2, 0, 0] },
      { geo: G.ball, mat: boot, at: [0, -0.165, 0.028], size: [0.072, 0.056, 0.105] },
      { geo: G.ball, mat: sole, at: [0, -0.198, 0.028], size: [0.074, 0.02, 0.107] },
    ];
    // Thin locks combed to one side.
    const fringe: Part[] = [-0.2, -0.15, -0.095, -0.035, 0.03, 0.095, 0.155, 0.205].map((x, i) => ({
      geo: G.bead,
      mat: hair,
      at: [x, 0.098 - Math.abs(x) * 0.12, 0.243 - x * x * 1.75],
      turn: [0.42, x * 1.3, 0.5 + x * 0.6 + (i % 2) * 0.12],
      size: [0.034, 0.066, 0.013],
    }));
    const head: Part[] = [
      { geo: G.ball, mat: skin, size: [0.27, 0.245, 0.252] },
      // Round baby cheeks, low and wide.
      { geo: G.ball, mat: skin, at: [-0.1, -0.07, 0.062], size: [0.165, 0.138, 0.168] },
      { geo: G.ball, mat: skin, at: [0.1, -0.07, 0.062], size: [0.165, 0.138, 0.168] },
      { geo: G.ball, mat: skin, at: [-0.27, -0.045, -0.01], size: [0.034, 0.052, 0.042] },
      { geo: G.ball, mat: skin, at: [0.27, -0.045, -0.01], size: [0.034, 0.052, 0.042] },
      { geo: G.ball, mat: skin, at: [0, -0.062, 0.25], size: [0.021, 0.016, 0.018] },
      { geo: G.ball, mat: hair, at: [0, 0.025, -0.035], size: [0.272, 0.24, 0.242] },
      { geo: G.bead, mat: hair, at: [-0.25, -0.005, 0.045], size: [0.026, 0.08, 0.038] },
      { geo: G.bead, mat: hair, at: [0.25, -0.005, 0.045], size: [0.026, 0.08, 0.038] },
      { geo: G.ball, mat: blush, at: [-0.165, -0.105, 0.196], turn: [0.15, -0.55, 0], size: [0.042, 0.028, 0.016] },
      { geo: G.ball, mat: blush, at: [0.165, -0.105, 0.196], turn: [0.15, 0.55, 0], size: [0.042, 0.028, 0.016] },
      { geo: capsule(0.006, 0.034), mat: hair, at: [-0.112, 0.066, 0.232], turn: [0, -0.4, 1.78] },
      { geo: capsule(0.006, 0.034), mat: hair, at: [0.112, 0.066, 0.232], turn: [0, 0.4, -1.78] },
      ...fringe,
      { geo: G.dome, mat: hat, at: [0, 0.095, -0.035], turn: [-0.2, 0, 0], size: [0.287, 0.235, 0.278] },
      { geo: ring(0.28, 0.024), mat: brim, at: [0, 0.1, -0.034], turn: [Math.PI / 2 - 0.2, 0, 0], size: [1.01, 0.97, 1.25] },
    ];
    const bowParts: Part[] = [
      { geo: G.ball, mat: bow, at: [-0.135, 0.015, 0], turn: [0, 0.2, 0.28], size: [0.14, 0.098, 0.055] },
      { geo: G.ball, mat: bow, at: [0.135, 0.015, 0], turn: [0, -0.2, -0.28], size: [0.14, 0.098, 0.055] },
      { geo: G.ball, mat: bow, at: [-0.075, -0.07, 0.006], turn: [0, 0, -0.6], size: [0.04, 0.082, 0.024] },
      { geo: G.ball, mat: bow, at: [0.075, -0.07, 0.006], turn: [0, 0, 0.6], size: [0.04, 0.082, 0.024] },
      { geo: G.ball, mat: brim, at: [0, 0, 0.022], size: [0.046, 0.052, 0.046] },
    ];
    const eye: Part[] = [
      { geo: G.ball, mat: dark, at: [0, 0.002, 0], size: [0.056, 0.069, 0.03] },
      { geo: G.ball, mat: white, at: [0, -0.003, 0.006], size: [0.051, 0.062, 0.028] },
      { geo: G.ball, mat: iris, at: [0, -0.004, 0.014], size: [0.043, 0.053, 0.025] },
      { geo: G.ball, mat: dark, at: [0, -0.002, 0.022], size: [0.026, 0.034, 0.02] },
      { geo: G.bead, mat: shine, at: [0.017, 0.022, 0.036], size: [0.013, 0.015, 0.008] },
      { geo: G.bead, mat: shine, at: [-0.014, -0.022, 0.036], size: [0.007, 0.007, 0.005] },
      // Three lashes on the outer side; the other eye is mirrored.
      ...[0.5, 0.85, 1.2].map((a): Part => ({ geo: capsule(0.0035, 0.018), mat: dark, at: [Math.sin(a) * 0.063, Math.cos(a) * 0.074, 0.004], turn: [0, 0, -a] })),
    ];
    // A wide open "D": flat on top, round below.
    const smile: Part[] = [
      { geo: G.dome, mat: mouth, turn: [Math.PI, 0, 0], size: [0.052, 0.05, 0.02] },
      { geo: G.ball, mat: toy("#ff8b93"), at: [0, -0.036, 0.008], size: [0.026, 0.012, 0.01] },
      // The teeth the whole family counts, in the order they come: the two in the middle, then their neighbours.
      // The lower row follows the round lip.
      ...TOOTH_X.slice(0, TEETH.top).map((x): Part => ({ geo: G.bead, mat: white, at: [x, -0.005, 0.016], size: [0.0105, 0.0095, 0.006] })),
      ...TOOTH_X.slice(0, TEETH.bottom).map((x): Part => ({ geo: G.bead, mat: white, at: [x * 0.9, -0.042 + 8 * x * x, 0.012], size: [0.0085, 0.0065, 0.006] })),
    ];
    return { torso, arm, leg, head, bowParts, eye, smile };
  }, []);
}

export function Umay({ controls, pose = "idle", ...props }: { controls?: RefObject<UmayControls>; pose?: Pose } & ThreeElements["group"]) {
  const parts = useParts();
  const own = useRef<UmayControls>(umayControls(pose));
  const body = useRef<THREE.Group>(null!);
  const head = useRef<THREE.Group>(null!);
  const bow = useRef<THREE.Group>(null!);
  const mouth = useRef<THREE.Group>(null!);
  const armL = useRef<THREE.Group>(null!);
  const armR = useRef<THREE.Group>(null!);
  const legL = useRef<THREE.Group>(null!);
  const legR = useRef<THREE.Group>(null!);
  const eyes = useRef<THREE.Group>(null!);
  const life = useRef({ t: Math.random() * 10, blink: 2, stride: 0 });

  useFrame((_, raw) => {
    const dt = Math.min(raw, 0.05);
    const c = controls?.current ?? own.current;
    if (!controls) c.pose = pose;
    const l = life.current;
    l.t += dt;
    const t = l.t;
    const p = c.pose;
    const moving = p === "walk" || p === "run";
    l.stride += dt * (p === "run" ? 13 : 8) * c.speed * (moving ? 1 : 0);
    const s = Math.sin(l.stride);
    const swing = p === "run" ? 0.95 : 0.55;

    // Joint targets for each pose; damping blends between them.
    let y = 0.24;
    let tiltX = 0;
    let tiltZ = 0;
    let aL = [0, 0.22];
    let aR = [0, -0.22];
    let lL = 0;
    let lR = 0;
    let headX = c.look.x;
    let headZ = 0;
    let smile = 0.55 + c.happy * 0.5;
    let shut = false;
    if (moving) {
      // A toddler's waddle: side to side, arms out for balance.
      y += Math.abs(Math.cos(l.stride)) * (p === "run" ? 0.05 : 0.025);
      tiltZ = s * (p === "run" ? 0.1 : 0.16);
      tiltX = p === "run" ? 0.16 : 0.04;
      lL = s * swing;
      lR = -s * swing;
      aL = [-s * swing * 0.7, 0.75];
      aR = [s * swing * 0.7, -0.75];
      headZ = -tiltZ * 0.6;
      smile = 0.9;
    } else if (p === "idle") {
      y += Math.sin(t * 2.1) * 0.006;
      tiltZ = Math.sin(t * 0.9) * 0.03;
      headZ = Math.sin(t * 0.7) * 0.06;
      aL = [Math.sin(t * 1.3) * 0.08, 0.26];
      aR = [Math.sin(t * 1.3 + 1) * 0.08, -0.26];
    } else if (p === "wave") {
      aR = [-0.2, -2.55 + Math.sin(t * 9) * 0.35];
      headZ = 0.12;
      smile = 1.15;
      y += Math.sin(t * 4.5) * 0.008;
    } else if (p === "cheer") {
      const hop = Math.abs(Math.sin(t * 7));
      y += hop * 0.12;
      aL = [0, 2.6 + Math.sin(t * 14) * 0.2];
      aR = [0, -2.6 - Math.sin(t * 14) * 0.2];
      lL = hop * 0.3;
      lR = -hop * 0.2;
      smile = 1.35;
    } else if (p === "jump") {
      aL = [0, 2.1];
      aR = [0, -2.1];
      lL = -0.7;
      lR = 0.5;
      smile = 1.35;
    } else if (p === "reach") {
      aL = [-1.7, 0.1];
      aR = [-1.7, -0.1];
      headX -= 0.15;
      smile = 1;
    } else if (p === "sit" || p === "fall") {
      y = 0.125;
      lL = lR = -1.45;
      aL = [-0.5, 0.5];
      aR = [-0.5, -0.5];
      if (p === "fall") {
        tiltX = -0.12;
        smile = 1.3;
      }
      tiltZ = Math.sin(t * 1.4) * 0.03;
    } else if (p === "sleep") {
      y = 0.125 + Math.sin(t * 1.2) * 0.006;
      lL = lR = -1.45;
      aL = [-0.7, -0.25];
      aR = [-0.7, 0.25];
      headX = 0.32 + Math.sin(t * 1.2) * 0.02;
      headZ = 0.22;
      smile = 0.12;
      shut = true;
    }

    const k = 12;
    const b = body.current;
    b.position.y = damp(b.position.y, y, k, dt);
    b.rotation.x = damp(b.rotation.x, tiltX, k, dt);
    b.rotation.z = damp(b.rotation.z, tiltZ, k, dt);
    for (const [ref, [x, z]] of [[armL, aL], [armR, aR]] as const) {
      ref.current.rotation.x = damp(ref.current.rotation.x, x, k, dt);
      ref.current.rotation.z = damp(ref.current.rotation.z, -z, k, dt);
    }
    legL.current.rotation.x = damp(legL.current.rotation.x, lL, k, dt);
    legR.current.rotation.x = damp(legR.current.rotation.x, lR, k, dt);
    head.current.rotation.x = damp(head.current.rotation.x, headX, 8, dt);
    head.current.rotation.y = damp(head.current.rotation.y, c.look.y, 8, dt);
    head.current.rotation.z = damp(head.current.rotation.z, headZ, 8, dt);
    bow.current.rotation.z = Math.sin(t * 3 + l.stride) * (moving ? 0.09 : 0.025);
    mouth.current.scale.y = damp(mouth.current.scale.y, smile, 10, dt);
    c.happy = damp(c.happy, 0, 0.8, dt);

    l.blink -= dt;
    if (l.blink < -0.13) l.blink = 1.6 + Math.random() * 3.2;
    const open = shut ? 0.08 : l.blink < 0 ? 0.1 : 1;
    eyes.current.scale.y = damp(eyes.current.scale.y, open, 32, dt);
  });

  return (
    <group {...props}>
      <group ref={body} position={[0, 0.24, 0]}>
        <Parts list={parts.torso} />
        <group ref={armL} position={[-0.165, 0.185, 0]} rotation={[0, 0, -0.22]}>
          <group scale={[-1, 1, 1]}>
            <Parts list={parts.arm} />
          </group>
        </group>
        <group ref={armR} position={[0.165, 0.185, 0]}>
          <Parts list={parts.arm} />
        </group>
        <group ref={legL} position={[-0.085, -0.045, 0]}>
          <Parts list={parts.leg} />
        </group>
        <group ref={legR} position={[0.085, -0.045, 0]}>
          <Parts list={parts.leg} />
        </group>
        <group ref={head} position={[0, 0.27, 0]}>
          <group position={[0, 0.175, 0.012]}>
            <Parts list={parts.head} />
            <group ref={bow} position={[0, 0.272, 0.15]} rotation={[-0.5, 0, 0]}>
              <Parts list={parts.bowParts} />
            </group>
            <group ref={eyes} position={[0, -0.012, 0.224]}>
              <group position={[-0.102, 0, 0]} rotation={[-0.04, -0.36, 0]} scale={[-1, 1, 1]}>
                <Parts list={parts.eye} shadow={false} />
              </group>
              <group position={[0.102, 0, 0]} rotation={[-0.04, 0.36, 0]}>
                <Parts list={parts.eye} shadow={false} />
              </group>
            </group>
            <group ref={mouth} position={[0, -0.09, 0.226]} rotation={[0.24, 0, 0]}>
              <Parts list={parts.smile} shadow={false} />
            </group>
          </group>
        </group>
      </group>
    </group>
  );
}
