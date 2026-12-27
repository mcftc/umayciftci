"use client";

import { useFrame, useThree } from "@react-three/fiber";
import { useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { bell, initAudio, pentatonic, sfx } from "@/game/kit/audio";
import { rand } from "@/game/kit/math";
import { G, Parts, type Part } from "@/game/kit/parts";
import { addRim, gingham, toy } from "@/game/kit/toy";
import { find } from "./surprises";

/** Her favourite place: a ball pit with her own name standing in it. */
const RADIUS = 0.27;
const PIT = { x: 4.15, z: 1.75 };
const FAT = 0.27;
type Seg = [number, number, number, number];
/** Letters as fat strokes; the same strokes are what the balls bounce off. */
const LETTERS: { x: number; colour: string; strokes: Seg[] }[] = [
  { x: -2.75, colour: "#e5383b", strokes: [[-0.48, 1.9, -0.48, 0.75], [-0.48, 0.75, -0.3, 0.36], [-0.3, 0.36, 0, 0.22], [0, 0.22, 0.3, 0.36], [0.3, 0.36, 0.48, 0.75], [0.48, 0.75, 0.48, 1.9]] },
  { x: -0.92, colour: "#ffb91f", strokes: [[-0.6, 0.25, -0.52, 1.9], [-0.52, 1.9, 0, 0.95], [0, 0.95, 0.52, 1.9], [0.52, 1.9, 0.6, 0.25]] },
  { x: 0.92, colour: "#1f9a88", strokes: [[-0.58, 0.25, 0, 1.92], [0, 1.92, 0.58, 0.25], [-0.32, 0.85, 0.32, 0.85]] },
  { x: 2.72, colour: "#3a86ff", strokes: [[-0.52, 1.9, 0, 1.08], [0.52, 1.9, 0, 1.08], [0, 1.08, 0, 0.25]] },
];
const COLOURS = ["#e5383b", "#ffc93c", "#3a86ff", "#4fb35a", "#ff9fb2", "#ffffff", "#ff8a3d", "#6fd3e8"];

export function BallPit({ few = false }: { few?: boolean }) {
  const count = few ? 85 : 130;
  const mesh = useRef<THREE.InstancedMesh>(null!);
  const letters = useRef<(THREE.Group | null)[]>([]);
  const hop = useRef(LETTERS.map(() => 0));
  const { camera, pointer, size } = useThree();
  const material = useMemo(() => addRim(new THREE.MeshStandardMaterial({ roughness: 0.34, envMapIntensity: 1 })), []);
  const balls = useMemo(() => {
    const p = new Float32Array(count * 3);
    const v = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) p.set([rand(-3.4, 3.4), rand(0.4, 1.4) + (i % 14) * 0.32, rand(-1.1, 1.3)], i * 3);
    return { p, v };
  }, [count]);
  const segments = useMemo(() => LETTERS.flatMap((l) => l.strokes.map(([x1, y1, x2, y2]) => ({ ax: l.x + x1, ay: y1, bx: l.x + x2, by: y2 }))), []);
  const finger = useRef({ point: new THREE.Vector3(0, -9, 0), last: new THREE.Vector3(0, -9, 0), ray: new THREE.Raycaster(), plane: new THREE.Plane(new THREE.Vector3(0, 0, 1), -0.45), moved: 0 });
  const ref = useRef<THREE.Group>(null!);

  useEffect(() => {
    const c = new THREE.Color();
    for (let i = 0; i < count; i++) mesh.current.setColorAt(i, c.set(COLOURS[i % COLOURS.length]));
    mesh.current.instanceColor!.needsUpdate = true;
  }, [count]);
  useEffect(() => {
    const f = finger.current;
    const moved = () => void (f.moved = performance.now());
    window.addEventListener("pointermove", moved, { passive: true });
    window.addEventListener("pointerdown", moved, { passive: true });
    return () => {
      window.removeEventListener("pointermove", moved);
      window.removeEventListener("pointerdown", moved);
    };
  }, []);

  const m = useMemo(() => new THREE.Matrix4(), []);
  useFrame((_, raw) => {
    const dt = Math.min(raw, 0.033);
    const { p, v } = balls;
    const f = finger.current;
    // The finger (or the mouse) is a ball of its own that pushes the others.
    f.ray.setFromCamera(pointer, camera);
    const hit = f.ray.ray.intersectPlane(f.plane, f.point);
    if (hit) ref.current.worldToLocal(f.point);
    const active = hit && performance.now() - f.moved < 900 && size.width > 0;
    const push = active ? 0.62 : 0;
    const fx = f.point.x;
    const fy = f.point.y;
    const fvx = active ? THREE.MathUtils.clamp((fx - f.last.x) / dt, -9, 9) : 0;
    const fvy = active ? THREE.MathUtils.clamp((fy - f.last.y) / dt, -9, 9) : 0;
    f.last.copy(f.point);

    for (let i = 0; i < count; i++) {
      const k = i * 3;
      v[k + 1] -= 13 * dt;
      p[k] += v[k] * dt;
      p[k + 1] += v[k + 1] * dt;
      p[k + 2] += v[k + 2] * dt;
    }
    for (let pass = 0; pass < 2; pass++) {
      for (let i = 0; i < count; i++) {
        const a = i * 3;
        for (let j = i + 1; j < count; j++) {
          const b = j * 3;
          const dx = p[b] - p[a];
          if (dx > RADIUS * 2 || dx < -RADIUS * 2) continue;
          const dy = p[b + 1] - p[a + 1];
          const dz = p[b + 2] - p[a + 2];
          const d2 = dx * dx + dy * dy + dz * dz;
          if (d2 >= RADIUS * RADIUS * 4 || d2 < 1e-6) continue;
          const d = Math.sqrt(d2);
          const o = (RADIUS * 2 - d) / d / 2;
          p[a] -= dx * o;
          p[a + 1] -= dy * o;
          p[a + 2] -= dz * o;
          p[b] += dx * o;
          p[b + 1] += dy * o;
          p[b + 2] += dz * o;
          const rel = ((v[b] - v[a]) * dx + (v[b + 1] - v[a + 1]) * dy + (v[b + 2] - v[a + 2]) * dz) / d2;
          if (rel < 0) {
            const e = rel * 0.62;
            v[a] += dx * e;
            v[a + 1] += dy * e;
            v[a + 2] += dz * e;
            v[b] -= dx * e;
            v[b + 1] -= dy * e;
            v[b + 2] -= dz * e;
          }
        }
        // Floor
        if (p[a + 1] < RADIUS) {
          p[a + 1] = RADIUS;
          if (v[a + 1] < 0) v[a + 1] *= -0.35;
          v[a] *= 0.96;
          v[a + 2] *= 0.96;
        }
        // The soft oval wall
        const ex = p[a] / (PIT.x - RADIUS);
        const ez = p[a + 2] / (PIT.z - RADIUS);
        const e2 = ex * ex + ez * ez;
        if (e2 > 1) {
          const e = Math.sqrt(e2);
          p[a] /= e;
          p[a + 2] /= e;
          v[a] *= 0.6;
          v[a + 2] *= 0.6;
        }
        for (const s of segments) {
          const lx = s.bx - s.ax;
          const ly = s.by - s.ay;
          const u = Math.min(1, Math.max(0, ((p[a] - s.ax) * lx + (p[a + 1] - s.ay) * ly) / (lx * lx + ly * ly)));
          const dx = p[a] - (s.ax + lx * u);
          const dy = p[a + 1] - (s.ay + ly * u);
          const dz = p[a + 2];
          const d = Math.hypot(dx, dy, dz);
          const reach = RADIUS + FAT;
          if (d < reach && d > 1e-4) {
            const o = (reach - d) / d;
            p[a] += dx * o;
            p[a + 1] += dy * o;
            p[a + 2] += dz * o;
            const out = (v[a] * dx + v[a + 1] * dy + v[a + 2] * dz) / (d * d);
            if (out < 0) {
              v[a] -= dx * out * 1.35;
              v[a + 1] -= dy * out * 1.35;
              v[a + 2] -= dz * out * 1.35;
            }
          }
        }
        if (push) {
          const dx = p[a] - fx;
          const dy = p[a + 1] - fy;
          const dz = p[a + 2] - 0.45;
          const d = Math.hypot(dx, dy, dz);
          if (d < push + RADIUS && d > 1e-4) {
            const o = (push + RADIUS - d) / d;
            p[a] += dx * o * 0.6;
            p[a + 1] += dy * o * 0.6;
            p[a + 2] += dz * o * 0.4;
            v[a] += fvx * 0.22;
            v[a + 1] += Math.abs(fvy) * 0.16 + Math.abs(fvx) * 0.1 + 0.25;
          }
        }
      }
    }
    for (let i = 0; i < count; i++) {
      const k = i * 3;
      v[k] *= 0.995;
      v[k + 2] *= 0.995;
      m.makeScale(RADIUS, RADIUS, RADIUS).setPosition(p[k], p[k + 1], p[k + 2]);
      mesh.current.setMatrixAt(i, m);
    }
    mesh.current.instanceMatrix.needsUpdate = true;
    letters.current.forEach((g, i) => {
      if (!g) return;
      hop.current[i] = Math.max(0, hop.current[i] - dt * 1.5);
      const k = hop.current[i];
      g.position.y = Math.sin(Math.min(1, k) * Math.PI) * 0.55;
      g.rotation.z = Math.sin(k * 14) * k * 0.16;
      g.scale.set(1 + Math.sin(k * 16) * k * 0.08, 1 - Math.sin(k * 16) * k * 0.08, 1);
    });
  });

  const shapes = useMemo(
    () =>
      LETTERS.map((l) =>
        l.strokes.map(([x1, y1, x2, y2]): Part => {
          const length = Math.hypot(x2 - x1, y2 - y1);
          return { geo: new THREE.CapsuleGeometry(FAT, length, 10, 24), mat: toy(l.colour, { roughness: 0.28 }), at: [(x1 + x2) / 2, (y1 + y2) / 2, 0], turn: [0, 0, Math.atan2(y2 - y1, x2 - x1) - Math.PI / 2] };
        })
      ),
    []
  );
  const pool = useMemo<Part[]>(() => {
    const red = toy("#e5383b", { roughness: 0.4 });
    const cream = toy("#fff6e5", { roughness: 0.4 });
    const cloth = toy("#ffffff", { roughness: 0.8, map: gingham() });
    const beads = 34;
    return [
      ...Array.from({ length: beads }, (_, i): Part => {
        const a = (i / beads) * Math.PI * 2;
        return { geo: G.ball, mat: i % 2 ? red : cream, at: [Math.cos(a) * (PIT.x + 0.16), 0.36, Math.sin(a) * (PIT.z + 0.16)], size: [0.5, 0.37, 0.42] };
      }),
      { geo: G.tube, mat: cloth, at: [0, 0.01, 0], size: [PIT.x, 0.04, PIT.z] },
    ];
  }, []);

  return (
    <group ref={ref}>
      <Parts list={pool} />
      <instancedMesh ref={mesh} args={[G.ball, material, count]} castShadow receiveShadow frustumCulled={false} />
      {shapes.map((parts, i) => (
        <group
          key={i}
          position-x={LETTERS[i].x}
          onClick={(e) => {
            e.stopPropagation();
            initAudio();
            hop.current[i] = 1;
            sfx.boing(i * 3);
            bell(pentatonic(i, 72), 0.05, 0.18);
            find("letters");
            // The balls next to it jump too.
            for (let b = 0; b < count; b++) if (Math.abs(balls.p[b * 3] - LETTERS[i].x) < 1) balls.v[b * 3 + 1] += rand(2.5, 6);
          }}
        >
          <group ref={(g) => void (letters.current[i] = g)}>
            <Parts list={parts} />
          </group>
        </group>
      ))}
    </group>
  );
}
