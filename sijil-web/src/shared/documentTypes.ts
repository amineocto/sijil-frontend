import type { DocumentView } from "@/shared/types";

export const FAMILY_LABELS: Record<string, string> = {
  IDENTITY: "Identité",
  INCOME: "Revenus",
  ACCOUNT: "Compte",
  CONTRACT: "Contrats",
  CREDIT: "Crédit",
  COLLATERAL: "Garanties",
  COMPANY: "Entreprise",
  MANDATE: "Mandats",
  LITIGATION: "Contentieux",
};

const OTHER = "AUTRES";

export interface TypeInfo {
  label?: string | null | undefined;
  family?: string | null | undefined;
}

export interface FamilyGroup {
  family: string;
  label: string;
  documents: DocumentView[];
}

export const SOON_DAYS = 30;

export type Validity =
  | { state: "VALID"; until: string }
  | { state: "SOON"; until: string; days: number }
  | { state: "EXPIRED"; until: string }
  | { state: "NO_END_DATE" };

export function validity(document: DocumentView, today: Date): Validity {
  const raw = document.metadata["expirationDate"];
  if (typeof raw !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(raw)) return { state: "NO_END_DATE" };
  const until = new Date(`${raw}T00:00:00Z`);
  const start = Date.UTC(today.getUTCFullYear(), today.getUTCMonth(), today.getUTCDate());
  const days = Math.round((until.getTime() - start) / 86_400_000);
  if (days < 0) return { state: "EXPIRED", until: raw };
  if (days < SOON_DAYS) return { state: "SOON", until: raw, days };
  return { state: "VALID", until: raw };
}

export function familyLabel(family: string): string {
  if (family === OTHER) return "Autres documents";
  return FAMILY_LABELS[family] ?? family;
}

export function groupByFamily(
  documents: DocumentView[],
  types: Record<string, TypeInfo>,
): FamilyGroup[] {
  const groups = new Map<string, DocumentView[]>();
  for (const document of documents) {
    const family = types[document.documentTypeRef.code]?.family ?? OTHER;
    groups.set(family, [...(groups.get(family) ?? []), document]);
  }
  const order = [...Object.keys(FAMILY_LABELS)];
  const rank = (family: string) => {
    const index = order.indexOf(family);
    if (family === OTHER) return Number.MAX_SAFE_INTEGER;
    return index === -1 ? order.length : index;
  };
  return [...groups.entries()]
    .sort(([a], [b]) => rank(a) - rank(b) || a.localeCompare(b))
    .map(([family, docs]) => ({
      family,
      label: familyLabel(family),
      documents: [...docs].sort((x, y) => y.createdAt.localeCompare(x.createdAt)),
    }));
}

export function typeLabel(code: string, types: Record<string, TypeInfo>): string {
  return types[code]?.label ?? code;
}
