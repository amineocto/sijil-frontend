import { frenchDate } from "@/shared/dates";
export const STATUS_LABELS: Record<string, string> = {
  QUARANTINED: "En contrôle",
  ACTIVE: "Actif",
  TECHNICALLY_REJECTED: "Rejeté au contrôle",
  SOFT_DELETED: "Supprimé",
  RETENTION_EXPIRED: "Rétention échue",
};

export const SENSITIVITY_LABELS: Record<string, string> = {
  STANDARD: "Standard",
  SENSITIVE: "Sensible",
  RESTRICTED: "Restreint",
};

export const PARTY_TYPE_LABELS: Record<string, string> = {
  CUSTOMER: "Client",
  PERSON: "Personne",
  ACCOUNT: "Compte",
};

export const PARTY_ROLE_LABELS: Record<string, string> = {
  HOLDER: "Titulaire",
  CO_HOLDER: "Co-titulaire",
  GUARANTOR: "Garant",
  PROXY: "Mandataire",
  LEGAL_REPRESENTATIVE: "Représentant légal",
  OTHER: "Autre",
};

/** Choix du type de partie, dans l'ordre des libellés. */
export const PARTY_OPTIONS = Object.entries(PARTY_TYPE_LABELS).map(([value, label]) => ({
  value,
  label,
}));

export function statusLabel(status: string): string {
  return STATUS_LABELS[status] ?? status;
}

export function formatDate(iso: string): string {
  if (/^\d{4}-\d{2}-\d{2}$/.test(iso)) return frenchDate(iso);
  return new Date(iso).toLocaleDateString("fr-FR");
}

export function formatSize(bytes: number): string {
  if (bytes < 1024) return `${String(bytes)} o`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} Ko`;
  return `${(bytes / 1024 / 1024).toFixed(1)} Mo`;
}
