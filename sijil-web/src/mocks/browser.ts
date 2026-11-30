import { setupWorker } from "msw/browser";
import { DATA_OFFICE, DOMAIN_ADMIN, REVIEWER, SESSION } from "@/mocks/catalogue-data";
import { READER } from "@/mocks/data";
import { SijilStub } from "@/mocks/handlers";

/**
 * Bouchon du BFF dans le navigateur, en développement seulement (`npm run dev`). L'état survit à un
 * rechargement (stockage de session de l'onglet) ; `?demo=lecteur`, `?demo=reviseur` ou
 * `?demo=contributeur`, `?demo=admin-domaine` ou `?demo=data-office` change d'utilisateur de
 * démonstration.
 */
const STORAGE_KEY = "sijil-web-demo";
const stub = new SijilStub();

restore();
const demo = new URLSearchParams(globalThis.location.search).get("demo");
if (demo === "reader") stub.session = READER;
if (demo === "reviewer") stub.session = REVIEWER;
if (demo === "contributor") stub.session = SESSION;
if (demo === "domain-admin") stub.session = DOMAIN_ADMIN;
if (demo === "data-office") stub.session = DATA_OFFICE;
save();

export const worker = setupWorker(...stub.handlers());
worker.events.on("response:mocked", save);

function restore() {
  try {
    const saved = globalThis.sessionStorage.getItem(STORAGE_KEY);
    if (saved) Object.assign(stub, JSON.parse(saved) as Partial<SijilStub>);
  } catch {
    // Stockage indisponible : état initial.
  }
}

function save() {
  try {
    const { session, documents, revisions, pending, deleted, types } = stub;
    globalThis.sessionStorage.setItem(
      STORAGE_KEY,
      JSON.stringify({ session, documents, revisions, pending, deleted, types }),
    );
  } catch {
    // Stockage indisponible : l'état reste en mémoire.
  }
}
