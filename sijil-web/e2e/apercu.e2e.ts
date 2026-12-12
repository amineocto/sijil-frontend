import { expect, test } from "@playwright/test";

test.use({ channel: "chromium" });

test("l'aperçu d'un PDF s'ouvre dans le lecteur PDF de Chromium, que tout sandbox bloquerait", async ({
  page,
}) => {
  await page.goto("/documents/2f1c2a54-7c1e-4a3b-9d55-0b2f5e9b1a11");
  await expect(page.locator('iframe[title^="Aperçu du document"]')).toBeVisible();

  await expect
    .poll(() => page.frames().some((frame) => frame.url().startsWith("chrome-extension://")))
    .toBe(true);
  expect(page.frames().some((frame) => frame.url().startsWith("chrome-error://"))).toBe(false);
});
