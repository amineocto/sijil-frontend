import { expect, test } from "@playwright/test";
import { seriousViolations } from "./axe";

test.use({ viewport: { width: 1440, height: 900 } });

const TO_VERIFY = "/dossiers/client/CLI-42?document=2f1c2a54-7c1e-4a3b-9d55-0b2f5e9b1a11";

test("un conseiller confirme le type d'une pièce à vérifier depuis le dossier", async ({
  page,
}) => {
  await page.goto(TO_VERIFY);
  const opened = page.getByRole("region", { name: "Pièce ouverte" });
  const decision = opened.getByRole("group", { name: "Décision sur le type" });
  await expect(decision).toBeVisible();
  expect(await seriousViolations(page)).toEqual([]);

  await decision.getByRole("button", { name: "Confirmer « Carte d'identité nationale »" }).click();

  await expect(opened.getByText("Type confirmé : l'alerte est levée.")).toBeVisible();
  await expect(opened.getByText("Type à vérifier")).toHaveCount(0);
  await opened.getByRole("tab", { name: "Versions et historique" }).click();
  const history = opened.getByRole("list", { name: "Changements de type" });
  await expect(history.getByRole("listitem").first()).toContainText("Confirmation");
});

test("le changement de type ne signale le motif manquant qu'à la soumission", async ({ page }) => {
  await page.goto(TO_VERIFY);
  const opened = page.getByRole("region", { name: "Pièce ouverte" });
  await opened.getByRole("button", { name: "Changer de type" }).click();
  const form = opened.getByRole("form", { name: "Changer le type" });
  await expect(form.getByText("Obligatoire")).toHaveCount(0);

  await form.getByRole("button", { name: "Changer le type" }).click();

  await expect(form.getByText(/champs? à corriger/)).toBeVisible();
  await expect(form.getByRole("combobox", { name: /Nouveau type/ })).toBeFocused();
  expect(await seriousViolations(page)).toEqual([]);
});
