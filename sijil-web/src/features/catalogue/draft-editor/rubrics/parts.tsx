import { createContext, useContext, useState, type ReactNode } from "react";

export type Parts = Record<string, unknown>;

export interface PartsStore {
  parts: Parts;
  changed: boolean;
  set: (key: string, value: unknown) => void;
  replace: (parts: Parts) => void;
  saved: () => void;
}

function sameInOrder(a: Parts, b: Parts): boolean {
  return JSON.stringify(a) === JSON.stringify(b);
}

export function usePartsStore(initial: Parts): PartsStore {
  const [baseline, setBaseline] = useState(initial);
  const [parts, setParts] = useState(initial);
  return {
    parts,
    changed: !sameInOrder(parts, baseline),
    set: (key, value) => {
      setParts((current) => {
        const kept = Object.entries(current)
          .map(([name, part]): [string, unknown] => [name, name === key ? value : part])
          .filter(([, part]) => part !== undefined);
        return Object.fromEntries(
          key in current || value === undefined ? kept : [...kept, [key, value]],
        );
      });
    },
    replace: setParts,
    saved: () => {
      setBaseline(parts);
    },
  };
}

const PartsContext = createContext<PartsStore | null>(null);

export function PartsProvider({ store, children }: { store: PartsStore; children: ReactNode }) {
  return <PartsContext.Provider value={store}>{children}</PartsContext.Provider>;
}

export interface Part<T> {
  value: T | undefined;
  set: (next: T | undefined) => void;
}

export function usePart<T>(key: string): Part<T> {
  const store = useContext(PartsContext);
  if (!store) throw new Error("usePart hors d'un PartsProvider");
  return {
    value: store.parts[key] as T | undefined,
    set: (next) => {
      store.set(key, next);
    },
  };
}
