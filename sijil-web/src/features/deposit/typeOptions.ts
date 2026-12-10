import { FAMILY_LABELS, familyLabel } from "@/features/folder/folder";
import type { TypeSummary } from "@/shared/types";
import type { Option } from "@/shared/ui";

const FAMILY_ORDER = Object.keys(FAMILY_LABELS);

function familyRank(family: string | null | undefined): number {
  const rank = family ? FAMILY_ORDER.indexOf(family) : -1;
  return rank < 0 ? FAMILY_ORDER.length : rank;
}

export function typeOptions(items: TypeSummary[]): Option[] {
  return [...items]
    .sort(
      (a, b) =>
        familyRank(a.family) - familyRank(b.family) ||
        (a.label ?? a.code).localeCompare(b.label ?? b.code, "fr", { sensitivity: "base" }),
    )
    .map((t) => ({
      value: t.code,
      label: t.label ?? t.code,
      group: t.family && FAMILY_LABELS[t.family] ? familyLabel(t.family) : "Autres",
    }));
}

function folded(text: string): string {
  return text
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .toLowerCase();
}

export function matchingTypes(items: TypeSummary[], search: string): TypeSummary[] {
  const wanted = folded(search.trim());
  if (!wanted) return items;
  return items.filter((t) =>
    [t.label ?? t.code, t.code, t.family ? familyLabel(t.family) : ""].some((text) =>
      folded(text).includes(wanted),
    ),
  );
}
