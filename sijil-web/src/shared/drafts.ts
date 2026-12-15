import { useEffect, useRef } from "react";
import { unlessStorageIsUnavailable } from "@/shared/storage";

export const DRAFT_PREFIX = "sijil-brouillon:";
const openForms = new Map<string, () => unknown>();

export function useDraftKeeper(key: string, read: () => unknown): void {
  const latest = useRef(read);
  useEffect(() => {
    latest.current = read;
  });
  useEffect(() => {
    openForms.set(key, () => latest.current());
    return () => {
      openForms.delete(key);
    };
  }, [key]);
}

export function saveOpenDrafts(): void {
  unlessStorageIsUnavailable(() => {
    for (const [key, read] of openForms) {
      const draft = read();
      if (draft !== undefined) sessionStorage.setItem(DRAFT_PREFIX + key, JSON.stringify(draft));
    }
  });
}

export function takeDraft(key: string): unknown {
  try {
    const raw = sessionStorage.getItem(DRAFT_PREFIX + key);
    sessionStorage.removeItem(DRAFT_PREFIX + key);
    return raw === null ? undefined : (JSON.parse(raw) as unknown);
  } catch {
    return undefined;
  }
}
