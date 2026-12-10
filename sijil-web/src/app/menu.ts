import { useCallback, useState } from "react";
import { unlessStorageIsUnavailable } from "@/shared/storage";

const COLLAPSED_KEY = "sijil-menu-replie";

function readCollapsed(): boolean {
  try {
    return localStorage.getItem(COLLAPSED_KEY) === "true";
  } catch {
    return false;
  }
}

export function useCollapsedMenu() {
  const [collapsed, setCollapsed] = useState(readCollapsed);
  const toggle = useCallback(() => {
    setCollapsed((current) => {
      const next = !current;
      unlessStorageIsUnavailable(() => {
        localStorage.setItem(COLLAPSED_KEY, String(next));
      });
      return next;
    });
  }, []);
  return { collapsed, toggle };
}
