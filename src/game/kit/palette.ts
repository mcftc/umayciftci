/** The colours of Umay's own things: her hat, her onesie, the armchair, the ball pit. CSS has the same in globals.css. */
export const C = {
  ink: "#1f2f56",
  sky: "#9ad7f5",
  red: "#e5383b",
  sun: "#ffc93c",
  teal: "#1f8a7a",
  lace: "#fff6e5",
  pink: "#ff9fb2",
  grass: "#86cf7a",
  orange: "#ff8a3d",
  purple: "#8f6fe0",
  blue: "#3a86ff",
  skin: "#ffd2b8",
  hair: "#4a2f22",
  denim: "#3f5f9c",
  mustard: "#d99a2b",
  wood: "#c98d55",
} as const;

export type ColourKey = "red" | "sun" | "blue" | "grass" | "orange" | "purple" | "pink";

/** The colours the games teach, in the order children usually learn them. `id` is also the voice line. */
export const LEARN: { id: string; key: ColourKey; hex: string }[] = [
  { id: "red", key: "red", hex: C.red },
  { id: "yellow", key: "sun", hex: C.sun },
  { id: "blue", key: "blue", hex: C.blue },
  { id: "green", key: "grass", hex: "#4fb35a" },
  { id: "orange", key: "orange", hex: C.orange },
  { id: "purple", key: "purple", hex: C.purple },
  { id: "pink", key: "pink", hex: "#ff7fa3" },
];

export const PARTY = LEARN.map((c) => c.hex);
