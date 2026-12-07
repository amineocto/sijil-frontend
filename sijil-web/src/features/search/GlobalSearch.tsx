import { useId, useState } from "react";
import { useLocation, useNavigate } from "react-router";
import { SearchIcon } from "@/shared/ui/icons";

export const GLOBAL_SEARCH_PATH = "/recherche/plein-texte";

export function searchedText(state: unknown): string {
  return state !== null && typeof state === "object" && "q" in state && typeof state.q === "string"
    ? state.q
    : "";
}

export function GlobalSearch({ className, tour }: { className?: string; tour?: string }) {
  const location = useLocation();
  const current = location.pathname === GLOBAL_SEARCH_PATH ? searchedText(location.state) : "";
  return <SearchForm key={location.key} initial={current} className={className} tour={tour} />;
}

function SearchForm({
  initial,
  className,
  tour,
}: {
  initial: string;
  className: string | undefined;
  tour: string | undefined;
}) {
  const navigate = useNavigate();
  const [text, setText] = useState(initial);
  const field = useId();
  return (
    <form
      role="search"
      aria-label="Rechercher dans Sijil"
      data-tour={tour}
      className={`flex h-11 items-center rounded-xl border border-gray-300 bg-white shadow-xs focus-within:border-orange-700 focus-within:ring-2 focus-within:ring-orange-700/20 ${className ?? ""}`}
      onSubmit={(event) => {
        event.preventDefault();
        const q = text.trim();
        if (q.length >= 2) void navigate(GLOBAL_SEARCH_PATH, { state: { q } });
      }}
    >
      <label className="sr-only" htmlFor={field}>
        Texte ou identifiant cherché
      </label>
      <input
        id={field}
        type="search"
        autoComplete="off"
        placeholder="Client, compte, numéro de pièce, texte…"
        maxLength={200}
        value={text}
        onChange={(e) => {
          setText(e.currentTarget.value);
        }}
        className="h-full min-w-0 flex-1 rounded-s-xl bg-transparent px-4 text-sm text-ellipsis text-gray-900 placeholder:text-gray-500 focus:outline-none"
      />
      <button
        type="submit"
        aria-label="Rechercher"
        className="me-1 flex size-9 items-center justify-center rounded-lg text-gray-600 hover:bg-orange-50 hover:text-orange-700 focus-visible:ring-2 focus-visible:ring-orange-700 focus-visible:outline-none"
      >
        <SearchIcon />
      </button>
    </form>
  );
}
