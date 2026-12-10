import js from "@eslint/js";
import jsxA11y from "eslint-plugin-jsx-a11y";
import reactHooks from "eslint-plugin-react-hooks";
import globals from "globals";
import tseslint from "typescript-eslint";
import { readdirSync } from "node:fs";
import { codeRules } from "../eslint-rules/code-rules.mjs";

const FEATURES = readdirSync(new URL("./src/features", import.meta.url), { withFileTypes: true })
  .filter((entry) => entry.isDirectory())
  .map((entry) => entry.name);

const ALLOWED_BETWEEN_FEATURES = {
  folder: ["document/DocumentPage"],
};

function featureBoundaries(feature) {
  const allowed = ALLOWED_BETWEEN_FEATURES[feature] ?? [];
  return {
    files: [`src/features/${feature}/**/*.{ts,tsx}`],
    rules: {
      "no-restricted-imports": [
        "error",
        {
          patterns: [
            {
              regex: `^@/features/(?!${feature}/)(?!(${allowed.join("|") || "$^"})$)`,
              message:
                "Une fonctionnalité n'importe pas une autre fonctionnalité : remontez le code commun dans src/shared.",
            },
          ],
        },
      ],
    },
  };
}

export default tseslint.config(
  {
    ignores: [
      "dist",
      "coverage",
      "test-results",
      "playwright-report",
      "src/api/schema.d.ts",
      "public/mockServiceWorker.js",
    ],
  },
  js.configs.recommended,
  ...tseslint.configs.strictTypeChecked,
  {
    languageOptions: {
      globals: { ...globals.browser },
      parserOptions: {
        projectService: true,
        tsconfigRootDir: import.meta.dirname,
      },
    },
    plugins: { "react-hooks": reactHooks },
    rules: {
      ...reactHooks.configs.recommended.rules,
    },
  },
  jsxA11y.flatConfigs.strict,
  ...codeRules("sijil-web"),
  ...FEATURES.map(featureBoundaries),
  {
    files: [
      "e2e/**/*.ts",
      "e2e-stack/**/*.ts",
      "playwright.config.ts",
      "playwright.stack.config.ts",
    ],
    languageOptions: { globals: { ...globals.node } },
  },
  {
    files: ["scripts/**/*.mjs"],
    languageOptions: { globals: { ...globals.node } },
  },
  {
    files: ["eslint.config.js", "scripts/**/*.mjs"],
    ...tseslint.configs.disableTypeChecked,
  },
);
