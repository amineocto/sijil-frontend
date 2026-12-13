import type { Schemas } from "@/shared/api";

interface Listed {
  code: string;
  label: string;
  family: string | null;
}

export function typeSummary({ code, label, family }: Listed): Schemas["TypeSummary"] {
  return {
    code,
    label,
    family,
    ownerDomain: "eer",
    referentDomain: "eer",
    latest: { version: 1, status: "PUBLISHED" },
  };
}

export function typePage(items: Listed[], nextCursor: string | null = null): Schemas["TypePage"] {
  return {
    items: items.map(typeSummary),
    page: { size: items.length, hasMore: nextCursor !== null, nextCursor },
  };
}
