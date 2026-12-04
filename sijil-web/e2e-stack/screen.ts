import { expect, type Page } from "@playwright/test";
import { seriousViolations } from "../e2e/axe";

const BROKEN_SCREEN_TEXTS = [
  "Cet écran n'a pas pu s'afficher",
  "Une erreur est survenue",
  "Une erreur inattendue est survenue",
  "undefined",
  "NaN",
  "[object Object]",
];

export function watchProblems(page: Page): string[] {
  const problems: string[] = [];
  page.on("pageerror", (error) => problems.push(`erreur JavaScript : ${error.message}`));
  page.on("console", (message) => {
    if (message.type() === "error" && !message.text().startsWith("Failed to load resource")) {
      problems.push(`console : ${message.text()}`);
    }
  });
  page.on("response", (response) => {
    if (response.status() >= 500) {
      const { pathname } = new URL(response.url());
      problems.push(`${String(response.status())} ${response.request().method()} ${pathname}`);
    }
  });
  return problems;
}

export async function expectSoundScreen(page: Page, problems: string[]): Promise<void> {
  await page.waitForLoadState("networkidle");
  const main = page.getByRole("main");
  await expect(main).toBeVisible();
  const text = await main.innerText();
  expect(BROKEN_SCREEN_TEXTS.filter((broken) => text.includes(broken))).toEqual([]);
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
  );
  expect(overflow, "débordement horizontal").toBeLessThanOrEqual(1);
  expect(problems).toEqual([]);
  expect(await seriousViolations(page)).toEqual([]);
}
