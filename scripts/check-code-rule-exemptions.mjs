import { existsSync, readFileSync } from "node:fs";

const EXEMPTIONS = "eslint-rules/exemptions-adr-0046.json";
const MAX_PRODUCTION_LINES = 300;

const stillNeeded = {
  length: (source) => source.split("\n").length > MAX_PRODUCTION_LINES,
  comments: (source) => source.includes("//") || source.includes("/*"),
};

function staleEntries(exemptions) {
  return Object.entries(stillNeeded).flatMap(([rule, isStillNeeded]) =>
    exemptions[rule].flatMap((file) => {
      if (!existsSync(file)) return [`${file} n'existe plus`];
      if (!isStillNeeded(readFileSync(file, "utf8"))) {
        return [`${file} respecte maintenant la règle (${rule})`];
      }
      return [];
    }),
  );
}

const stale = staleEntries(JSON.parse(readFileSync(EXEMPTIONS, "utf8")));
for (const line of stale) console.error(`Dérogation à retirer de ${EXEMPTIONS} : ${line}`);
process.exit(stale.length === 0 ? 0 : 1);
