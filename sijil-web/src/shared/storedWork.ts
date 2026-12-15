import { DRAFT_PREFIX } from "@/shared/drafts";
import { unlessStorageIsUnavailable } from "@/shared/storage";

export const RETURN_KEY = "sijil-retour";
const OWNER_KEY = "sijil-owner";

let signedInUser: string | undefined;

export function noteSignedInUser(user: string | undefined): void {
  signedInUser = user;
}

export function markStoredWorkOwner(): void {
  unlessStorageIsUnavailable(() => {
    if (signedInUser) sessionStorage.setItem(OWNER_KEY, signedInUser);
    else sessionStorage.removeItem(OWNER_KEY);
  });
}

function leftWork(): string[] {
  return Object.keys(sessionStorage).filter(
    (key) => key.startsWith(DRAFT_PREFIX) || key === RETURN_KEY,
  );
}

export function forgetStoredWork(): void {
  unlessStorageIsUnavailable(() => {
    for (const key of [...leftWork(), OWNER_KEY]) sessionStorage.removeItem(key);
  });
}

export async function keepStoredWorkOf(signedIn: () => Promise<string | undefined>): Promise<void> {
  try {
    if (leftWork().length === 0) return;
    const owner = sessionStorage.getItem(OWNER_KEY);
    const user = owner ? await signedIn().catch(() => undefined) : undefined;
    if (!owner || user !== owner) forgetStoredWork();
  } catch {
    return;
  }
}

export async function userOfThisBrowserSession(): Promise<string | undefined> {
  const response = await globalThis.fetch(`${globalThis.location.origin}/api/session`, {
    credentials: "same-origin",
  });
  return response.ok ? ((await response.json()) as { user?: string }).user : undefined;
}
