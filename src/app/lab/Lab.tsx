"use client";
import { ContactShadows } from "@react-three/drei";
import { Light, Shot, Sky, Stage } from "@/game/kit/Stage";
import { Umay, type Pose } from "@/game/kit/Umay";
import { Pet } from "@/game/kit/Model";
const poses: Pose[] = ["idle", "wave", "walk", "cheer", "sit", "sleep"];
export default function Lab() {
  return (
    <div style={{ position: "fixed", inset: 0 }}>
      <Stage>
        <Sky top="#6fc3f2" bottom="#fdf3dc" />
        <Light reach={5} />
        <Shot at={[0, 1.2, 5.2]} look={[0, 0.5, 0]} width={5} fov={30} />
        {poses.map((p, i) => <Umay key={p} pose={p} position={[(i - 2.5) * 0.85, 0, i % 2 ? -0.3 : 0]} />)}
        <Umay pose="wave" position={[0, 0, 2.6]} scale={0.95} rotation={[0, 0.3, 0]} />
        <Pet name="cat" action="walk" fit={0.5} position={[-1.2, 0, 0.9]} />
        <Pet name="dog" action="dance" fit={0.5} position={[1.2, 0, 0.9]} />
        <mesh rotation-x={-Math.PI / 2} receiveShadow><circleGeometry args={[6, 48]} /><meshStandardMaterial color="#8fce7e" roughness={0.9} /></mesh>
        <ContactShadows position={[0, 0.005, 0]} scale={8} blur={2} opacity={0.35} far={1} frames={1} />
      </Stage>
    </div>
  );
}
