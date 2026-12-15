import { useId, useRef, useState, type KeyboardEvent, type ReactNode } from "react";

export interface Tab {
  id: string;
  label: ReactNode;
  content: ReactNode;
  description?: string;
}

const STEP: Record<string, (index: number, count: number) => number> = {
  ArrowRight: (index, count) => (index + 1) % count,
  ArrowLeft: (index, count) => (index - 1 + count) % count,
  Home: () => 0,
  End: (_, count) => count - 1,
};

export function TabErrorCount({ count }: { count: number }) {
  return (
    <span className="rounded-full bg-red-100 px-2 text-xs text-red-700">
      <span aria-hidden="true">{count}</span>
      <span className="sr-only">
        , {count} erreur{count > 1 ? "s" : ""}
      </span>
    </span>
  );
}

export function Tabs({
  tabs,
  label,
  keepMounted = false,
  keepVisited = false,
  selected: chosen,
  onSelect,
}: {
  tabs: Tab[];
  label: string;
  keepMounted?: boolean;
  keepVisited?: boolean;
  selected?: string;
  onSelect?: (id: string) => void;
}) {
  const [own, setOwn] = useState(tabs[0]?.id);
  const selected = chosen ?? own;
  const setSelected = onSelect ?? setOwn;
  const prefix = useId();
  const buttons = useRef(new Map<string, HTMLButtonElement>());
  const [visited, setVisited] = useState(() => new Set(selected ? [selected] : []));
  if (keepVisited && selected && !visited.has(selected))
    setVisited(new Set([...visited, selected]));
  const mounted = (id: string) =>
    keepMounted || id === selected || (keepVisited && visited.has(id));
  const move = (event: KeyboardEvent, index: number) => {
    const step = STEP[event.key];
    const target = step ? tabs[step(index, tabs.length)] : undefined;
    if (!target) return;
    event.preventDefault();
    setSelected(target.id);
    buttons.current.get(target.id)?.focus();
  };
  return (
    <div>
      <div
        role="tablist"
        aria-label={label}
        className="flex w-full overflow-x-auto border-b border-gray-200 [scrollbar-width:none]"
      >
        {tabs.map((tab, index) => (
          <button
            key={tab.id}
            ref={(button) => {
              if (button) buttons.current.set(tab.id, button);
              else buttons.current.delete(tab.id);
            }}
            type="button"
            role="tab"
            id={`${prefix}-${tab.id}`}
            tabIndex={selected === tab.id ? 0 : -1}
            aria-selected={selected === tab.id}
            aria-controls={mounted(tab.id) ? `${prefix}-${tab.id}-panneau` : undefined}
            aria-describedby={tab.description ? `${prefix}-${tab.id}-aide` : undefined}
            onClick={() => {
              setSelected(tab.id);
            }}
            onKeyDown={(event) => {
              move(event, index);
            }}
            className="-mb-px inline-flex shrink-0 items-center gap-2 border-b-2 border-transparent px-4 py-2.5 text-sm font-semibold whitespace-nowrap text-gray-600 transition-colors hover:border-orange-500 hover:bg-orange-50 hover:text-orange-700 focus-visible:ring-2 focus-visible:ring-orange-700 focus-visible:outline-none focus-visible:ring-inset aria-selected:border-orange-700 aria-selected:text-orange-700"
          >
            {tab.label}
          </button>
        ))}
      </div>
      {tabs
        .filter((tab) => tab.description)
        .map((tab) => (
          <span key={tab.id} id={`${prefix}-${tab.id}-aide`} hidden>
            {tab.description}
          </span>
        ))}
      {tabs
        .filter((tab) => mounted(tab.id))
        .map((tab) => (
          <div
            key={tab.id}
            role="tabpanel"
            id={`${prefix}-${tab.id}-panneau`}
            aria-labelledby={`${prefix}-${tab.id}`}
            hidden={selected !== tab.id}
            className="mt-4 flex flex-col gap-4"
          >
            {tab.content}
          </div>
        ))}
    </div>
  );
}
