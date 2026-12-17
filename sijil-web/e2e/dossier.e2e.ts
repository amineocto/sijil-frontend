import { expect, test } from "@playwright/test";
import { seriousViolations } from "./axe";

test.use({ viewport: { width: 1440, height: 900 } });

test("un conseiller voit pourquoi une pièce ne compte pas, l'ouvre depuis la complétude et passe à la suivante au clavier", async ({
  page,
}) => {
  await page.goto("/dossiers/client/CLI-42");
  const completeness = page.getByRole("region", { name: "Complétude du dossier" });
  await expect(completeness.getByText("1 sur 2")).toBeVisible();
  await expect(completeness.getByText(/type à vérifier/)).toBeVisible();
  await expect(page.getByText("Choisissez une pièce pour l'afficher")).toBeVisible();
  expect(await seriousViolations(page)).toEqual([]);

  await completeness.getByRole("button", { name: "Carte d'identité nationale" }).click();
  const opened = page.getByRole("region", { name: "Pièce ouverte" });
  await expect(opened.getByRole("link", { name: "Plein écran" })).toHaveAttribute(
    "href",
    "/documents/2f1c2a54-7c1e-4a3b-9d55-0b2f5e9b1a11",
  );
  await expect(page).toHaveURL(/document=2f1c2a54/);

  await page.keyboard.press("ArrowDown");
  await expect(page).toHaveURL(/document=7b0e9f3a/);
  await expect(
    page.getByRole("region", { name: "Pièces du dossier" }).locator('[aria-current="true"]'),
  ).toContainText("CD67890");
  expect(await seriousViolations(page)).toEqual([]);

  await page.keyboard.press("Escape");
  await expect(page.getByText("Choisissez une pièce pour l'afficher")).toBeVisible();
});

test.describe("sur un portable de conseiller (1366 px)", () => {
  test.use({ viewport: { width: 1366, height: 768 } });

  test("la liste et la pièce ouverte tiennent dans leur colonne, menu déplié", async ({ page }) => {
    await page.goto("/dossiers/client/CLI-42?document=2f1c2a54-7c1e-4a3b-9d55-0b2f5e9b1a11");
    const pieces = page.getByRole("region", { name: "Pièces du dossier" });
    await expect(pieces.getByText("AB12345")).toBeVisible();
    await expect(page.getByRole("region", { name: "Pièce ouverte" })).toBeVisible();

    const overflowing = await page.evaluate(() =>
      ["Complétude du dossier", "Pièces du dossier", "Pièce ouverte"].filter((name) => {
        const region = document.querySelector(`section[aria-label="${name}"]`);
        if (!region) return true;
        return (
          [region, ...region.querySelectorAll("*")].some(
            (node) =>
              node.clientWidth > 1 &&
              node.scrollWidth > node.clientWidth + 1 &&
              getComputedStyle(node).overflowX !== "visible",
          ) || region.scrollWidth > region.clientWidth + 1
        );
      }),
    );
    expect(overflowing).toEqual([]);
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth),
    ).toBe(true);
  });

  test("l'aperçu de la pièce ouverte se voit sans faire défiler", async ({ page }) => {
    await page.goto("/dossiers/client/CLI-42?document=2f1c2a54-7c1e-4a3b-9d55-0b2f5e9b1a11");
    const opened = page.getByRole("region", { name: "Pièce ouverte" });
    await expect(opened.getByText("Type à vérifier")).toBeVisible();
    const preview = opened.locator("img, iframe").first();
    await expect(preview).toBeVisible();
    const box = await preview.boundingBox();
    expect(box).not.toBeNull();
    expect((box?.y ?? 768) + 200).toBeLessThanOrEqual(768);
  });
});
