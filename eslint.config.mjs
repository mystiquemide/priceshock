import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";

const eslintConfig = defineConfig([
  ...nextVitals,
  ...nextTs,
  // Override default ignores of eslint-config-next.
  globalIgnores([
    // Default ignores of eslint-config-next:
    ".next/**",
    "out/**",
    "build/**",
    "next-env.d.ts",
    // Netlify CLI build output (gitignored, generated locally)
    ".netlify/**",
  ]),
  {
    rules: {
      // Existing fetch-on-mount effects in the workspace views. Warn until they are refactored.
      "react-hooks/set-state-in-effect": "warn",
    },
  },
]);

export default eslintConfig;
