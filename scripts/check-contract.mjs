// Vérifie que la copie du contrat du BFF (contracts/admin-channel.yaml) est celle du dépôt backend.
// Le backend sijil-kit reste la source du contrat ; ce dépôt en garde une copie pour générer le
// client (npm run api -w sijil-web). Sans dépôt backend voisin, le contrôle est sauté ; avec le
// dépôt mais sans le fichier, il échoue, pour qu'un chemin faux ne passe pas inaperçu.
import { existsSync, readFileSync, copyFileSync } from "node:fs";
import { resolve } from "node:path";

const local = resolve("contracts/admin-channel.yaml");
const backendDir = resolve(process.env.SIJIL_KIT_DIR ?? "../sijil-kit/project");
const backend = resolve(backendDir, "contracts/admin-channel.yaml");

if (!existsSync(backendDir)) {
  console.log(`Dépôt backend introuvable (${backendDir}) : contrôle sauté.`);
  process.exit(0);
}
if (!existsSync(backend)) {
  console.error(`Contrat du backend introuvable dans ${backendDir} : chemin à corriger.`);
  process.exit(1);
}
if (process.argv.includes("--sync")) {
  copyFileSync(backend, local);
  console.log(`contracts/admin-channel.yaml recopié depuis ${backend}.`);
  process.exit(0);
}
if (readFileSync(local, "utf8") !== readFileSync(backend, "utf8")) {
  console.error(
    "contracts/admin-channel.yaml diffère du backend : npm run contract:sync, puis npm run api -w sijil-web.",
  );
  process.exit(1);
}
console.log("Contrat du BFF à jour.");
