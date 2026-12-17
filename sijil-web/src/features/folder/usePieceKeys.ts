import { useEffect } from "react";

const TYPING = new Set(["INPUT", "TEXTAREA", "SELECT"]);

function typingIn(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  return TYPING.has(target.tagName) || target.isContentEditable;
}

export function usePieceKeys(
  enabled: boolean,
  {
    previous,
    next,
    close,
  }: {
    previous: (() => void) | undefined;
    next: (() => void) | undefined;
    close: (() => void) | undefined;
  },
) {
  useEffect(() => {
    if (!enabled) return undefined;
    const onKey = (event: KeyboardEvent) => {
      if (event.defaultPrevented || event.altKey || event.ctrlKey || event.metaKey) return;
      if (typingIn(event.target) || document.querySelector("[role=dialog]")) return;
      const actions: Record<string, (() => void) | undefined> = {
        ArrowUp: previous,
        ArrowDown: next,
        Escape: close,
      };
      const action = actions[event.key];
      if (!action) return;
      event.preventDefault();
      action();
    };
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("keydown", onKey);
    };
  }, [enabled, previous, next, close]);
}
