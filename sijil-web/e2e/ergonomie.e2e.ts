import { expect, test, type Locator, type Page } from "@playwright/test";

async function box(locator: Locator) {
  const found = await locator.boundingBox();
  if (!found) throw new Error("élément invisible");
  return found;
}

async function outlineOf(page: Page, selector: string) {
  return page.locator(selector).evaluate((element) => getComputedStyle(element).outlineStyle);
}

async function ringOf(page: Page, selector: string) {
  return page.locator(selector).evaluate((element) => getComputedStyle(element).boxShadow);
}

test.describe("sur un téléphone", () => {
  test.use({ viewport: { width: 375, height: 812 } });

  test("les filtres du dossier et du catalogue tiennent côte à côte sous la recherche", async ({
    page,
  }) => {
    await page.goto("/dossiers/client/CLI-42");
    const family = await box(page.getByRole("combobox", { name: "Famille" }));
    const validity = await box(page.getByRole("combobox", { name: "Validité" }));
    expect(Math.abs(family.y - validity.y)).toBeLessThan(2);

    await page.goto("/catalogue");
    const domain = await box(page.getByRole("combobox", { name: "Parcours" }));
    const status = await box(page.getByRole("combobox", { name: "Statut" }));
    expect(Math.abs(domain.y - status.y)).toBeLessThan(2);
  });

  test("les boutons d'action d'un document ont tous la même largeur", async ({ page }) => {
    await page.goto("/documents/2f1c2a54-7c1e-4a3b-9d55-0b2f5e9b1a11");
    const widths = await Promise.all(
      ["Modifier les métadonnées", "Nouvelle version", "Supprimer"].map(
        async (name) => (await box(page.getByRole("button", { name, exact: true }))).width,
      ),
    );
    expect(new Set(widths.map(Math.round)).size).toBe(1);

    await page.getByRole("button", { name: "Supprimer", exact: true }).click();
    const confirm = await box(page.getByRole("button", { name: "Confirmer la suppression" }));
    const cancel = await box(page.getByRole("button", { name: "Annuler" }));
    expect(Math.round(confirm.width)).toBe(Math.round(cancel.width));
  });
});

test("la recherche d'en-tête montre un seul anneau de focus, celui de l'élément atteint", async ({
  page,
}) => {
  await page.goto("/catalogue");
  const form = 'form[role="search"]';
  const field = `${form} input`;
  const resting = await ringOf(page, form);
  await page.locator(field).focus();
  expect(await outlineOf(page, field)).toBe("none");
  expect(await ringOf(page, form)).not.toBe(resting);

  await page.keyboard.press("Tab");
  await expect(page.locator(`${form} button`)).toBeFocused();
  expect(await ringOf(page, form)).toBe(resting);
});
