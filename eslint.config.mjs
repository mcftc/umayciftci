import coreWebVitals from "eslint-config-next/core-web-vitals";
import typescript from "eslint-config-next/typescript";

export default [
  { ignores: [".next/**", "node_modules/**", "public/**", "next-env.d.ts", "test-results/**"] },
  ...coreWebVitals,
  ...typescript,
  {
    // A game loop writes to three.js objects and refs every frame; the compiler rules that treat them
    // as immutable React values do not apply there.
    files: ["src/game/**", "src/components/world/**"],
    rules: { "react-hooks/immutability": "off", "react-hooks/refs": "off", "react-hooks/purity": "off", "react-hooks/globals": "off" },
  },
];
