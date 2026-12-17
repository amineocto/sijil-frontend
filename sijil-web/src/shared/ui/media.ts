import { useSyncExternalStore } from "react";

export const NARROW = "(max-width: 767px)";
export const COMPACT = "(max-width: 1023px)";

export function useMedia(query: string): boolean {
  return useSyncExternalStore(
    (notify) => {
      const list = globalThis.matchMedia(query);
      list.addEventListener("change", notify);
      return () => {
        list.removeEventListener("change", notify);
      };
    },
    () => globalThis.matchMedia(query).matches,
    () => false,
  );
}

export const WIDE_FOLDER = "(min-width: 1280px)";
