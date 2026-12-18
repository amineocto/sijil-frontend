import { readFileSync } from "node:fs";
import noComments from "./no-comments.mjs";

const MAX_PRODUCTION_LINES = 500;
const MAX_TEST_LINES = 500;
const CODE = ["src/**/*.{ts,tsx}", "e2e/**/*.ts"];
const TESTS = [
  "src/**/*.test.{ts,tsx}",
  "src/test/**",
  "src/mocks/**",
  "src/test-setup.ts",
  "e2e/**",
];

const exemptions = JSON.parse(
  readFileSync(new URL("./exemptions-adr-0046.json", import.meta.url), "utf8"),
);

function exemptedIn(workspace, files) {
  const prefix = `${workspace}/`;
  return files.filter((file) => file.startsWith(prefix)).map((file) => file.slice(prefix.length));
}

function exemption(files, rule) {
  return files.length === 0 ? [] : [{ files, rules: { [rule]: "off" } }];
}

export function codeRules(workspace) {
  return [
    {
      files: CODE,
      plugins: { sijil: { rules: { "no-comments": noComments } } },
      rules: {
        "sijil/no-comments": "error",
        "max-lines": ["error", MAX_PRODUCTION_LINES],
        "no-restricted-syntax": [
          "error",
          {
            selector: "TSAsExpression > TSAsExpression.expression > TSUnknownKeyword",
            message:
              "Pas de « as unknown as » : le type vient du contrat généré (AUD-20261128-F33).",
          },
        ],
      },
    },
    {
      files: TESTS,
      rules: { "max-lines": ["error", MAX_TEST_LINES], "no-restricted-syntax": "off" },
    },
    ...exemption(exemptedIn(workspace, exemptions.comments), "sijil/no-comments"),
    ...exemption(exemptedIn(workspace, exemptions.length), "max-lines"),
  ];
}
