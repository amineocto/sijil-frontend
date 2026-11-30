import type { PartyType } from "@/shared/types";

const KEY_PREFIX = "sijil-recent-folders:";
const LEGACY_SHARED_KEY = "sijil-recent-folders";
const MAX = 6;
const PARTY_TYPES = ["CUSTOMER", "PERSON", "ACCOUNT"];

export interface RecentFolder {
  type: PartyType;
  id: string;
  openedAt: string;
}

export function recentFolders(user: string | undefined): RecentFolder[] {
  if (!user) return [];
  try {
    removeLegacySharedList();
    const raw: unknown = JSON.parse(sessionStorage.getItem(KEY_PREFIX + user) ?? "[]");
    return Array.isArray(raw) ? raw.filter(isRecentFolder) : [];
  } catch {
    return [];
  }
}

export function rememberFolder(
  user: string | undefined,
  type: PartyType,
  id: string,
  now = new Date(),
): void {
  if (!user) return;
  try {
    const others = recentFolders(user).filter((r) => !(r.type === type && r.id === id));
    const next = [{ type, id, openedAt: now.toISOString() }, ...others].slice(0, MAX);
    sessionStorage.setItem(KEY_PREFIX + user, JSON.stringify(next));
  } catch {
    return;
  }
}

export function forgetRecentFolders(): void {
  try {
    removeLegacySharedList();
    Object.keys(sessionStorage)
      .filter((key) => key.startsWith(KEY_PREFIX))
      .forEach((key) => {
        sessionStorage.removeItem(key);
      });
  } catch {
    return;
  }
}

function removeLegacySharedList(): void {
  localStorage.removeItem(LEGACY_SHARED_KEY);
}

function isRecentFolder(value: unknown): value is RecentFolder {
  if (typeof value !== "object" || value === null) return false;
  const candidate = value as Partial<RecentFolder>;
  return typeof candidate.id === "string" && PARTY_TYPES.includes(candidate.type ?? "");
}
