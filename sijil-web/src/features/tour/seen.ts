import { unlessStorageIsUnavailable } from "@/shared/storage";
const SEEN_KEY = "sijil-visite-vue";

export const tourSettings = { autoStart: import.meta.env["VITE_TOUR_AUTOSTART"] !== "false" };

function seenUsers(): string[] {
  try {
    const raw: unknown = JSON.parse(localStorage.getItem(SEEN_KEY) ?? "[]");
    return Array.isArray(raw) ? raw.filter((u): u is string => typeof u === "string") : [];
  } catch {
    return [];
  }
}

export function hasSeenTour(user: string): boolean {
  return seenUsers().includes(user);
}

export function markTourSeen(user: string): void {
  unlessStorageIsUnavailable(() => {
    const users = seenUsers();
    if (!users.includes(user)) localStorage.setItem(SEEN_KEY, JSON.stringify([...users, user]));
  });
}
