import { useEffect, useRef } from "react";
import { useQueryClient } from "@tanstack/react-query";

export function useFolderInvalidations(onInvalidated: () => void) {
  const client = useQueryClient();
  const latest = useRef(onInvalidated);
  useEffect(() => {
    latest.current = onInvalidated;
  });
  useEffect(
    () =>
      client.getQueryCache().subscribe((event) => {
        if (
          event.type === "updated" &&
          event.action.type === "invalidate" &&
          (event.query.queryKey as readonly unknown[])[0] === "folder"
        ) {
          latest.current();
        }
      }),
    [client],
  );
}
