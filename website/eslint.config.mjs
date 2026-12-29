import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";

// Errors are things that are almost always bugs. The rules below are downgraded to warnings: they are real
// findings, but too numerous to fix at once. `npm run lint` allows no MORE warnings than it does today (a ratchet):
// lower --max-warnings in package.json whenever you clean some up.
const warn = ["@typescript-eslint/no-explicit-any", "@typescript-eslint/no-unused-vars", "@typescript-eslint/no-unused-expressions",
  "react-hooks/set-state-in-effect", "react-hooks/refs", "react-hooks/immutability", "react-hooks/purity", "react-hooks/static-components",
  "react/display-name", "@next/next/no-img-element", "@next/next/no-html-link-for-pages", "@next/next/no-location-assign-relative-destination"];

export default defineConfig([
  ...nextVitals,
  ...nextTs,
  { rules: Object.fromEntries(warn.map((r) => [r, "warn"])) },
  globalIgnores([".next/**", "out/**", "build/**", "next-env.d.ts", ".open-next/**", "scripts/**", "tests/**"]),
]);
