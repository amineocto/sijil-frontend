import { expect, test, type Page } from "@playwright/test";
import { seriousViolations } from "./axe";

async function nextStep(page: Page, heading: RegExp) {
  await page.getByRole("button", { name: "Suivant" }).press("Enter");
  await expect(page.getByRole("heading", { name: heading })).toBeFocused();
  expect(await seriousViolations(page)).toEqual([]);
}

test("un contributeur dépose un document en quatre étapes au clavier, qui passe le contrôle et se retrouve dans le dossier du client", async ({
  page,
}) => {
  await page.goto("/depot");
  const type = page.getByRole("combobox", { name: "Type de document" });
  await type.focus();
  await type.selectOption({ label: "Carte d'identité nationale" });
  expect(await seriousViolations(page)).toEqual([]);
  await nextStep(page, /Étape 2 sur 4 · Fichier/);

  await page.getByRole("button", { name: "Suivant" }).press("Enter");
  await expect(page.getByText("Choisissez un fichier")).toBeVisible();
  await page.locator('input[type="file"]').setInputFiles({
    name: "cin.pdf",
    mimeType: "application/pdf",
    buffer: Buffer.from("%PDF-1.7 carte"),
  });
  await nextStep(page, /Étape 3 sur 4 · Informations/);

  const number = page.getByRole("textbox", { name: /Numéro/ });
  await number.focus();
  await page.keyboard.type("EE778899");
  await page.getByRole("textbox", { name: /Identifiant du titulaire/ }).focus();
  await page.keyboard.type("CLI-77");
  await page.getByRole("button", { name: "Précédent" }).press("Enter");
  await expect(page.getByRole("heading", { name: /Étape 2 sur 4/ })).toBeFocused();
  await expect(page.getByText(/Fichier choisi : cin\.pdf/)).toBeVisible();
  await nextStep(page, /Étape 3 sur 4/);
  await expect(number).toHaveValue("EE778899");
  await nextStep(page, /Étape 4 sur 4 · Relecture et confirmation/);

  const review = page.getByRole("form", { name: "Dépôt : Relecture et confirmation" });
  await expect(review).toContainText("cin.pdf");
  await expect(review).toContainText("EE778899");
  await expect(review).toContainText("Client CLI-77");
  await review.getByRole("button", { name: "Déposer" }).press("Enter");

  await expect(page.getByRole("status")).toContainText("En contrôle");
  await page.getByRole("link", { name: "Ouvrir le document" }).click();
  await expect(page.getByRole("table", { name: "Métadonnées" })).toContainText("EE778899");
  expect(await seriousViolations(page)).toEqual([]);

  const lookup = page.getByRole("search", { name: "Rechercher dans Sijil" });
  await lookup.getByRole("searchbox").fill("CLI-77");
  await lookup.getByRole("searchbox").press("Enter");
  await page.getByRole("link", { name: "Client CLI-77" }).first().click();
  await expect(page.getByRole("region", { name: "Pièces du dossier" })).toContainText(
    "Carte d'identité nationale",
  );
  expect(await seriousViolations(page)).toEqual([]);
});
