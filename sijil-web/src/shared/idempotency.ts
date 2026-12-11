import { useState } from "react";

export function useIdempotencyKey(request: unknown): string {
  const signature = JSON.stringify(request);
  const [current, setCurrent] = useState(() => ({ signature, key: crypto.randomUUID() }));
  if (current.signature === signature) return current.key;
  const renewed = { signature, key: crypto.randomUUID() };
  setCurrent(renewed);
  return renewed.key;
}
