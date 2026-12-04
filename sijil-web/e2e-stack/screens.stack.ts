import { expect, test } from "@playwright/test";
import { DOCUMENT_READERS, PROFILE_NAMES, PROFILES, sessionFile } from "./profiles";
import { expectSoundScreen, watchProblems } from "./screen";

const SCREENS = [
  "/",
  "/recherche",
  "/recherche/plein-texte",
  "/recherche/completude",
  "/depot",
  "/dossiers/client/15243",
  "/dossiers/client/15243/completude",
  "/catalogue",
  "/catalogue/types/nouveau",
  "/catalogue/types/CIN",
  "/catalogue/types/CIN/brouillon",
  "/catalogue/types/CIN/soumission",
  "/catalogue/types/CIN/versions/1/revue",
  "/catalogue/exigences",
  "/catalogue/exigences/nouveau",
  "/catalogue/dictionnaire",
  "/catalogue/partage",
  "/catalogue/revues",
  "/adresse-inconnue",
];

for (const profile of PROFILE_NAMES) {
  test.describe(`profil ${profile}`, () => {
    test.use({ storageState: sessionFile(profile) });

    test("le menu montre les écrans du profil, et eux seuls", async ({ page }) => {
      await page.goto("/");
      const menu = page.getByRole("navigation", { name: "Navigation principale" });
      await expect(menu.getByRole("link")).toHaveText([...PROFILES[profile]]);
    });

    for (const screen of SCREENS) {
      test(`l'écran ${screen} s'affiche sans erreur`, async ({ page }) => {
        const problems = watchProblems(page);
        await page.goto(screen);
        await expectSoundScreen(page, problems);
      });
    }

    test("un jeu d'exigences publié s'affiche sans erreur", async ({ page }) => {
      const sets = await page.request.get("/api/requirement-sets");
      test.skip(!sets.ok(), "profil sans accès aux jeux d'exigences");
      const [first] = (await sets.json()) as { code: string; version: number }[];
      test.skip(first === undefined, "aucun jeu d'exigences");
      const problems = watchProblems(page);
      await page.goto(
        `/catalogue/exigences/${first?.code ?? ""}/versions/${String(first?.version)}`,
      );
      await expectSoundScreen(page, problems);
    });

    test("le dossier d'un client dit clairement si le profil peut le lire", async ({ page }) => {
      await page.goto("/dossiers/client/15243");
      const pieces = page.getByRole("region", { name: "Pièces du dossier" });
      if (DOCUMENT_READERS.includes(profile)) {
        await expect(pieces.getByRole("alert")).toHaveCount(0);
      } else {
        await expect(pieces.getByRole("alert")).toContainText("Accès refusé");
        await expect(pieces.getByRole("button", { name: "Réessayer" })).toHaveCount(0);
      }
    });
  });
}
