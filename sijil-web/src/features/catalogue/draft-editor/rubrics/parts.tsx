import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from "react";

export type Parts = Record<string, unknown>;

export interface PartsStore {
  parts: Parts;
  changed: boolean;
  set: (key: string, value: unknown) => void;
  replace: (parts: Parts) => void;
  saved: () => void;
  problems: Record<string, string>;
  setProblems: (problems: Record<string, string>) => void;
  claimed: ReadonlySet<string>;
  claim: (pointer: string) => () => void;
}

function sameInOrder(a: Parts, b: Parts): boolean {
  return JSON.stringify(a) === JSON.stringify(b);
}

export function usePartsStore(initial: Parts): PartsStore {
  const [baseline, setBaseline] = useState(initial);
  const [parts, setParts] = useState(initial);
  const [problems, setProblems] = useState<Record<string, string>>({});
  const [claimed, setClaimed] = useState<ReadonlySet<string>>(new Set());
  const claim = useCallback((pointer: string) => {
    setClaimed((current) => new Set([...current, pointer]));
    return () => {
      setClaimed((current) => new Set([...current].filter((p) => p !== pointer)));
    };
  }, []);
  return {
    problems,
    setProblems,
    claimed,
    claim,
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

export function usePartProblem(pointer: string): string | undefined {
  const store = useContext(PartsContext);
  const claim = store?.claim;
  useEffect(() => claim?.(pointer), [claim, pointer]);
  return store?.problems[pointer];
}

export function unclaimedProblems(store: PartsStore, keys: readonly string[]): string[] {
  return Object.entries(store.problems)
    .filter(
      ([pointer]) => keys.includes(pointer.split("/")[1] ?? "") && !store.claimed.has(pointer),
    )
    .map(([, message]) => message);
}
