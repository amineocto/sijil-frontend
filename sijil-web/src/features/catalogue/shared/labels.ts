import type { TagVariant } from "@/shared/ui";
import type { TypeStatus } from "@/shared/api";

export const STATUS_LABELS: Record<TypeStatus, string> = {
  DRAFT: "Brouillon",
  SUBMITTED: "Soumis",
  IN_REVIEW: "En revue",
  PUBLISHED: "Publié",
  DEPRECATED: "Déprécié",
  WITHDRAWN: "Retiré",
};

/** Variante de l'étiquette `@awb/ui` de chaque statut. */
export const STATUS_COLORS: Record<TypeStatus, TagVariant> = {
  DRAFT: "default",
  SUBMITTED: "info",
  IN_REVIEW: "primary",
  PUBLISHED: "success",
  DEPRECATED: "warning",
  WITHDRAWN: "danger",
};

const ERROR_LABELS: Record<string, string> = {
  REQUIRED: "à renseigner",
  NOT_NULL: "à renseigner",
  NOT_BLANK: "à renseigner",
  SIZE: "longueur hors limites",
  PLACEHOLDER: "valeur provisoire à remplacer",
  TYPE: "type de valeur incorrect",
  PATTERN: "format incorrect",
  MAXLENGTH: "trop long",
  MINLENGTH: "trop court",
  ENUM: "valeur non autorisée",
  INVALID_JSON: "JSON invalide",
  INVALID_METADATA_SCHEMA: "schéma de métadonnées invalide",
  UNKNOWN_METADATA_FIELD: "champ de métadonnées inconnu",
  METADATA_FIELD_NOT_DATE: "le champ de métadonnées doit être une date",
  SIZE_ABOVE_PLATFORM_MAX: "taille supérieure au maximum de la plateforme",
  FORMATS_NOT_PROCESSABLE: "formats incompatibles avec les traitements",
  DOMAIN_INACTIVE: "parcours inactif",
  UNKNOWN_DOMAIN: "parcours inconnu ou inactif",
  UNKNOWN_TYPE: "type inconnu du catalogue",
  DUPLICATE: "en double",
};

/** Libellé lisible d'un code d'erreur du serveur ; le code brut s'il est inconnu. */
export function errorLabel(code: string): string {
  return ERROR_LABELS[code] ?? code;
}
