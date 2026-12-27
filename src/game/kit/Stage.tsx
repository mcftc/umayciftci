"use client";

import { Environment, Lightformer, PerformanceMonitor } from "@react-three/drei";
import { Canvas, useFrame, useThree, type CanvasProps } from "@react-three/fiber";
import { Suspense, useMemo, useRef, useState, type ReactNode, type RefObject } from "react";
import * as THREE from "three";
import { expose } from "./debug";
import { damp } from "./math";

/** Sky from two colours. Pass new colours and it drifts to them. */
export function Sky({ top, bottom, radius = 90 }: { top: string; bottom: string; radius?: number }) {
  const material = useMemo(
    () =>
      new THREE.ShaderMaterial({
        side: THREE.BackSide,
        depthWrite: false,
        fog: false,
        toneMapped: false,
        uniforms: { top: { value: new THREE.Color(top) }, bottom: { value: new THREE.Color(bottom) } },
        vertexShader: "varying vec3 vDir; void main(){ vDir = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
        fragmentShader: `uniform vec3 top; uniform vec3 bottom; varying vec3 vDir;
          void main(){ float h = smoothstep(-0.12, 0.55, vDir.y); gl_FragColor = vec4(mix(bottom, top, h), 1.0);
          #include <colorspace_fragment>
          }`,
      }),
    // The first colours only; later ones are blended in below.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    []
  );
  const goal = useMemo(() => ({ top: new THREE.Color(top), bottom: new THREE.Color(bottom) }), [top, bottom]);
  const mesh = useRef<THREE.Mesh>(null!);
  useFrame(({ camera }, dt) => {
    const k = 1 - Math.exp(-2.5 * dt);
    material.uniforms.top.value.lerp(goal.top, k);
    material.uniforms.bottom.value.lerp(goal.bottom, k);
    mesh.current.position.copy(camera.position);
  });
  return (
    <mesh ref={mesh} material={material} renderOrder={-10} frustumCulled={false}>
      <sphereGeometry args={[radius, 32, 20]} />
    </mesh>
  );
}

/** A photo studio for toys: one warm sun with shadows, a cool sky, and soft boxes to reflect. */
export function Light({ sun = [5, 9, 6], reach = 9, power = 2.5, colour = "#fff1d6", ambient = 0.75, sky = "#dff1ff", ground = "#ffd9b0" }: { sun?: [number, number, number]; reach?: number; power?: number; colour?: string; ambient?: number; sky?: string; ground?: string }) {
  return (
    <>
      <hemisphereLight args={[sky, ground, ambient]} />
      <directionalLight
        position={sun}
        intensity={power}
        color={colour}
        castShadow
        shadow-mapSize={[1024, 1024]}
        shadow-bias={-0.0004}
        shadow-normalBias={0.03}
        shadow-radius={5}
        shadow-camera-left={-reach}
        shadow-camera-right={reach}
        shadow-camera-top={reach}
        shadow-camera-bottom={-reach}
        shadow-camera-far={40}
      />
      <Environment resolution={64} frames={1} environmentIntensity={0.55}>
        <color attach="background" args={["#a9cfe8"]} />
        <Lightformer form="rect" intensity={3.2} position={[0, 6, 3]} scale={[8, 4, 1]} rotation-x={Math.PI / 2} />
        <Lightformer form="rect" intensity={1.8} position={[-6, 2, 3]} scale={[3, 6, 1]} rotation-y={Math.PI / 2} color="#ffe6cf" />
        <Lightformer form="rect" intensity={1.4} position={[6, 1, 2]} scale={[3, 6, 1]} rotation-y={-Math.PI / 2} color="#cfe8ff" />
      </Environment>
    </>
  );
}

/** Camera that eases to a place and keeps its subject in frame on tall phones as well as wide screens. */
export function Shot({ at, look = [0, 0, 0], width = 6, fov = 38, speed = 3, shake }: { at: [number, number, number]; look?: [number, number, number]; width?: number; fov?: number; speed?: number; shake?: RefObject<number> }) {
  const { camera, size } = useThree();
  const goal = useRef({ look: new THREE.Vector3(...look), pos: new THREE.Vector3(...at), first: true });
  useFrame((_, dt) => {
    const cam = camera as THREE.PerspectiveCamera;
    const g = goal.current;
    const target = new THREE.Vector3(...look);
    const from = new THREE.Vector3(...at).sub(target);
    // Step back until `width` units fit across.
    const need = width / 2 / Math.tan(THREE.MathUtils.degToRad(fov / 2)) / (size.width / size.height);
    const distance = Math.max(from.length(), need);
    const want = target.clone().add(from.setLength(distance));
    const k = g.first ? 1 : 1 - Math.exp(-speed * dt);
    g.first = false;
    g.pos.lerp(want, k);
    g.look.lerp(target, k);
    cam.position.copy(g.pos);
    if (shake?.current) {
      cam.position.x += (Math.random() - 0.5) * shake.current;
      cam.position.y += (Math.random() - 0.5) * shake.current;
      shake.current = shake.current < 0.004 ? 0 : damp(shake.current, 0, 9, dt);
    }
    cam.lookAt(g.look);
    if (cam.fov !== fov) {
      cam.fov = fov;
      cam.updateProjectionMatrix();
    }
  });
  return null;
}

/** A phone held upright: games stack things there instead of lining them up. */
export function useTall() {
  const { size } = useThree();
  return size.width / size.height < 0.8;
}

export function Stage({ children, ...props }: { children: ReactNode } & Partial<CanvasProps>) {
  const [dpr, setDpr] = useState(1.5);
  return (
    <Canvas
      shadows="percentage"
      dpr={[1, dpr]}
      gl={{ antialias: true, powerPreference: "high-performance", toneMapping: THREE.NeutralToneMapping, toneMappingExposure: 1.02 }}
      camera={{ fov: 38, near: 0.1, far: 200, position: [0, 2, 9] }}
      style={{ touchAction: "none" }}
      onCreated={({ gl }) => {
        expose("gl", gl);
      }}
      {...props}
    >
      {/* Slow phones get fewer pixels, never a slower game. */}
      <PerformanceMonitor onIncline={() => setDpr(2)} onDecline={() => setDpr(1)} flipflops={3} onFallback={() => setDpr(1)} />
      <Suspense fallback={null}>{children}</Suspense>
    </Canvas>
  );
}
