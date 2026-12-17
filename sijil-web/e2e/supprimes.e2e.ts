import { expect, test } from "@playwright/test";
import { seriousViolations } from "./axe";

test("un contributeur supprime un document, puis le restaure au clavier depuis les supprimés du dossier", async ({
  page,
}) => {
  await page.goto("/documents/2f1c2a54-7c1e-4a3b-9d55-0b2f5e9b1a11");
  await page.getByRole("button", { name: "Supprimer" }).click();
  await page.getByRole("textbox", { name: /Motif de la suppression/ }).fill("Doublon");
  await page.getByRole("button", { name: "Confirmer la suppression" }).click();
  await expect(page.getByText("Document supprimé")).toBeVisible();

  await page.getByRole("navigation", { name: "Fil d'Ariane" }).getByRole("link").first().click();
  await page.getByRole("link", { name: "Supprimés" }).click();
  const row = page
    .getByRole("table", { name: "Documents supprimés" })
    .getByRole("row")
    .filter({ hasText: "AB12345" });
  await expect(row).toContainText("Supprimé");
  expect(await seriousViolations(page)).toEqual([]);

  await row.getByRole("button", { name: "Restaurer" }).press("Enter");
  const reason = page.getByRole("textbox", { name: /Motif de la restauration/ });
  await expect(reason).toBeFocused();
  await page.keyboard.type("Suppression par erreur");
  await page.getByRole("button", { name: "Confirmer la restauration" }).press("Enter");

  await expect(page.getByText(/Document restauré/)).toBeVisible();
  await expect(page.getByText("Aucun document supprimé")).toBeVisible();
  expect(await seriousViolations(page)).toEqual([]);
  await page.getByRole("link", { name: /^Documents/ }).click();
  await expect(page.getByRole("region", { name: "Pièces du dossier" })).toContainText("AB12345");
});
