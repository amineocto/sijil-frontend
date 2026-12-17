import { expect, test } from "@playwright/test";
import { seriousViolations } from "./axe";

test.use({ viewport: { width: 375, height: 812 } });

async function fitsTheScreen(page: import("@playwright/test").Page) {
  return page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth);
}

test("sur un téléphone, la recherche, le dossier et sa complétude tiennent dans la largeur", async ({
  page,
}) => {
  await page.goto("/");
  const lookup = page.getByRole("search", { name: "Rechercher dans Sijil" });
  await lookup.getByRole("searchbox").fill("carte");
  await lookup.getByRole("searchbox").press("Enter");
  await expect(page.getByRole("list", { name: "Documents trouvés en plein texte" })).toBeVisible();
  expect(await fitsTheScreen(page)).toBe(true);
  expect(await seriousViolations(page)).toEqual([]);

  await page.goto("/dossiers/client/CLI-42");
  await expect(page.getByRole("region", { name: "Pièces du dossier" })).toBeVisible();
  expect(await fitsTheScreen(page)).toBe(true);

  await page.goto("/dossiers/client/CLI-42/completude");
  await expect(page).toHaveURL(/\/dossiers\/client\/CLI-42$/);
  await page.getByText("Complétude du dossier", { exact: true }).first().click();
  const completeness = page.getByRole("region", { name: "Complétude du dossier" });
  await expect(completeness.getByText("1 sur 2")).toBeVisible();
  await expect(completeness.getByText(/type à vérifier/)).toBeVisible();
  expect(await fitsTheScreen(page)).toBe(true);
  expect(await seriousViolations(page)).toEqual([]);
});
