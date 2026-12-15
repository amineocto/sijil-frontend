import { useEffect } from "react";
import { useBlocker } from "react-router";

export function useLeaveGuard(dirty: boolean, { samePath = false }: { samePath?: boolean } = {}) {
  const blocker = useBlocker(
    ({ currentLocation, nextLocation }) =>
      dirty &&
      (currentLocation.pathname !== nextLocation.pathname ||
        (samePath && currentLocation.key !== nextLocation.key)),
  );
  useEffect(() => {
    if (!dirty) return;
    const warn = (event: BeforeUnloadEvent) => {
      event.preventDefault();
    };
    globalThis.addEventListener("beforeunload", warn);
    return () => {
      globalThis.removeEventListener("beforeunload", warn);
    };
  }, [dirty]);
  return blocker;
}
