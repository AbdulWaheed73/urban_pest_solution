import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";

const eslintConfig = defineConfig([
  ...nextVitals,
  ...nextTs,
  {
    rules: {
      // Underscore-prefixed parameters are intentionally unused (handler signatures).
      "@typescript-eslint/no-unused-vars": [
        "warn",
        { argsIgnorePattern: "^_", varsIgnorePattern: "^_", caughtErrorsIgnorePattern: "^_" },
      ],
    },
  },
  // Pre-existing public-site components written before eslint-config-next 16.4
  // enabled the React Compiler rules. `getIcon()` returns an existing Lucide
  // component (not a new one) and the localStorage/embla hydration effects are
  // intentional. Downgraded to warnings for these files only; portal code
  // (src/app/(portal), src/components/portal, src/lib/portal) keeps them as errors.
  {
    files: [
      "src/components/shared/**",
      "src/components/shop/**",
      "src/components/ui/carousel.tsx",
      "src/providers/cart-provider.tsx",
      // shadcn-generated hook (matchMedia subscription), not ours to rewrite.
      "src/hooks/use-mobile.ts",
    ],
    rules: {
      "react-hooks/static-components": "warn",
      "react-hooks/set-state-in-effect": "warn",
    },
  },
  // Override default ignores of eslint-config-next.
  globalIgnores([
    // Default ignores of eslint-config-next:
    ".next/**",
    "out/**",
    "build/**",
    "next-env.d.ts",
    // Cloudflare / OpenNext build output and generated files
    ".open-next/**",
    ".wrangler/**",
    "drizzle/**",
    "cloudflare-env.d.ts",
  ]),
]);

export default eslintConfig;
