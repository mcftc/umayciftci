import { Andika, Gluten } from "next/font/google";

/** Doughy and round, with every Turkish letter. */
const gluten = Gluten({ subsets: ["latin", "latin-ext"], variable: "--font-gluten", display: "swap" });
/** Drawn by SIL for people who are learning to read. */
const andika = Andika({ subsets: ["latin", "latin-ext"], weight: ["400", "700"], variable: "--font-andika", display: "swap" });

export const fonts = `${gluten.variable} ${andika.variable}`;
