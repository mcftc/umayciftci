"use client";

import type { ThreeElements } from "@react-three/fiber";
import { useMemo } from "react";
import { capsule, G, Parts, type Part } from "./parts";
import { toy } from "./toy";

/** Umay's sleeping bear: cream, half asleep, with a blue checked bib. One unit tall. */
export function Teddy(props: ThreeElements["group"]) {
  const parts = useMemo<Part[]>(() => {
    const fur = toy("#fff1d6", { roughness: 0.95 });
    const inner = toy("#ffd9c8", { roughness: 0.95 });
    const dark = toy("#8a6b52", { roughness: 0.6 });
    const bib = toy("#9cc3ea", { roughness: 0.9 });
    const both = (f: (s: 1 | -1) => Part[]) => [...f(-1), ...f(1)];
    return [
      { geo: G.ball, mat: fur, at: [0, 0.3, 0], size: [0.25, 0.28, 0.21] },
      { geo: G.ball, mat: fur, at: [0, 0.72, 0.02], size: [0.27, 0.24, 0.23] },
      { geo: G.ball, mat: inner, at: [0, 0.66, 0.2], size: [0.11, 0.08, 0.06] },
      { geo: G.bead, mat: dark, at: [0, 0.7, 0.25], size: [0.035, 0.025, 0.02] },
      { geo: G.ball, mat: bib, at: [0, 0.46, 0.13], size: [0.2, 0.09, 0.12] },
      ...both((s) => [
        { geo: G.ball, mat: fur, at: [s * 0.2, 0.93, 0], size: [0.09, 0.09, 0.05] },
        { geo: G.ball, mat: inner, at: [s * 0.2, 0.93, 0.03], size: [0.055, 0.055, 0.03] },
        { geo: capsule(0.012, 0.055), mat: dark, at: [s * 0.105, 0.745, 0.225], turn: [0, 0, Math.PI / 2 + s * 0.25] },
        { geo: capsule(0.075, 0.16), mat: fur, at: [s * 0.25, 0.36, 0.06], turn: [0, 0, s * 0.7] },
        { geo: G.ball, mat: fur, at: [s * 0.14, 0.09, 0.13], size: [0.1, 0.1, 0.16] },
        { geo: G.ball, mat: inner, at: [s * 0.14, 0.09, 0.27], size: [0.06, 0.06, 0.025] },
      ]),
    ];
  }, []);
  return (
    <group {...props}>
      <Parts list={parts} />
    </group>
  );
}
