import { expect, test, type Page } from "@playwright/test";
import { seriousViolations } from "./axe";

async function describePiece(page: Page, number: string) {
  const type = page.getByRole("combobox", { name: /Type de document/ });
  await type.focus();
  await type.selectOption({ label: "Carte d'identité nationale" });
  const field = page.getByRole("textbox", { name: /Numéro/ });
  await field.focus();
  await page.keyboard.type(number);
}

test("un contributeur dépose deux pièces au clavier pour un client, qui passent le contrôle et se retrouvent dans son dossier", async ({
  page,
}) => {
  await page.goto("/dossiers/client/CLI-77");
  await page.getByRole("link", { name: "Déposer pour ce client" }).click();
  await expect(page.getByRole("heading", { name: /^Client CLI-77 · Parcours / })).toBeVisible();

  await page.locator('input[type="file"]').setInputFiles([
    { name: "cin-recto.pdf", mimeType: "application/pdf", buffer: Buffer.from("%PDF-1.7 recto") },
    { name: "cin-verso.pdf", mimeType: "application/pdf", buffer: Buffer.from("%PDF-1.7 verso") },
  ]);
  await expect(page.getByTitle("Aperçu de cin-recto.pdf").first()).toBeVisible();

  await describePiece(page, "EE778899");
  await page.keyboard.press("Enter");
  await expect(page.getByRole("button", { name: /^cin-verso\.pdf/ })).toHaveAttribute(
    "aria-current",
    "true",
  );
  await describePiece(page, "EE778800");
  await expect.poll(() => seriousViolations(page)).toEqual([]);
  await expect(page.getByRole("button", { name: "Déposer les 2 pièces prêtes" })).toBeEnabled();
  await page.keyboard.press("Control+Enter");

  await expect(page.getByRole("button", { name: /cin-recto\.pdf.*Déposée/ })).toBeVisible();
  await expect(page.getByRole("button", { name: /cin-verso\.pdf.*Déposée/ })).toBeVisible();
  await expect(page.getByRole("link", { name: "Ouvrir le document" })).toBeVisible();
  expect(await seriousViolations(page)).toEqual([]);

  await page.getByRole("link", { name: "Client CLI-77" }).first().click();
  const pieces = page.getByRole("region", { name: "Pièces du dossier" });
  await expect(pieces).toContainText("Carte d'identité nationale");
  expect(await seriousViolations(page)).toEqual([]);
});
