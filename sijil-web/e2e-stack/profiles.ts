import { tmpdir } from "node:os";
import { join } from "node:path";
import { expect, type Browser, type Page } from "@playwright/test";

export const PROFILES = {
  lecteur: ["Recherche", "Catalogue", "Exigences", "Dictionnaire"],
  contributeur: ["Recherche", "Déposer un document", "Catalogue", "Exigences", "Dictionnaire"],
  reviseur: ["Recherche", "Catalogue", "Exigences", "Dictionnaire", "File de revue"],
  admin: ["Recherche"],
  "admin-domaine": ["Recherche", "Catalogue", "Exigences", "Dictionnaire", "Partage 360"],
  "data-office": ["Recherche", "Catalogue", "Exigences", "Dictionnaire"],
  "bris-de-glace": ["Recherche", "Catalogue", "Exigences", "Dictionnaire"],
} as const;

export type Profile = keyof typeof PROFILES;

export const PROFILE_NAMES = Object.keys(PROFILES) as Profile[];

export const DOCUMENT_READERS: Profile[] = ["lecteur", "contributeur", "admin", "bris-de-glace"];

export const STACK_RUN_DIR = join(tmpdir(), "sijil-e2e-stack");

export function sessionFile(profile: Profile): string {
  return join(STACK_RUN_DIR, "sessions", `${profile}.json`);
}

export function accountOf(profile: Profile): string {
  return `${profile}.test`;
}

export async function signIn(page: Page, profile: Profile): Promise<void> {
  await page.goto("/");
  const account = accountOf(profile);
  await page.locator("#username").fill(account);
  await page.locator("#password").fill(account);
  await page.locator("#kc-login").click();
  await expect(page.getByRole("group", { name: "Utilisateur connecté" })).toBeVisible();
  const session = (await (await page.request.get("/api/session")).json()) as { user: string };
  await page.evaluate((user) => {
    localStorage.setItem("sijil-visite-vue", JSON.stringify([user]));
  }, session.user);
  await page.reload();
  await expect(page.getByRole("dialog")).toHaveCount(0);
}

export async function pageAs(browser: Browser, profile: Profile): Promise<Page> {
  const context = await browser.newContext({ storageState: sessionFile(profile) });
  return context.newPage();
}
