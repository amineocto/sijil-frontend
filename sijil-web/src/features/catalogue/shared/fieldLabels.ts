import { definitionPointer } from "@/features/catalogue/shared/rubrics";

const FIELD_LABELS: Record<string, string> = {
  "/labels": "Libellé français",
  "/labels/fr": "Libellé français",
  "/labels/ar": "Libellé arabe",
  "/labels/en": "Libellé anglais",
  "/description": "Description",
  "/family": "Famille",
  "/level": "Niveau de rattachement",
  "/parties": "Rôles des parties",
  "/metadataSchema": "Métadonnées",
  "/validity": "Validité",
  "/validity/expiresAt": "Fin de validité",
  "/validity/field": "Métadonnée de la date",
  "/validity/duration": "Durée de validité",
  "/retention": "Rétention",
  "/retention/policy": "Politique de rétention",
  "/retention/policyVersion": "Politique de rétention",
  "/retention/startEvent": "Point de départ de la conservation",
  "/retention/eventCode": "Événement métier",
  "/retention/duration": "Durée de conservation",
  "/retention/coldAfter": "Archive froide après",
  "/retention/legalReference": "Référence du texte",
  "/retention/legalBasis": "Base légale",
  "/storage": "Emplacement de stockage",
  "/storage/bucket": "Emplacement de stockage",
  "/versioning/max": "Nombre maximal de versions",
  "/versioning": "Nouvelles versions",
  "/formats": "Formats admis",
  "/maxSizeMb": "Taille maximale (Mo)",
  "/origins": "Parcours et canaux de collecte",
  "/origins/channels": "Canaux de collecte",
  "/origins/domains": "Parcours qui déposent ce type",
  "/processing": "Traitements",
  "/processing/detection": "Détection du type",
  "/processing/detection/minScore": "Score minimal",
  "/processing/detection/mrz": "Code MRZ",
  "/processing/detection/keywords": "Mots-clés",
  "/sensitivity": "Sensibilité",
  "/visibility": "Visibilité",
  "/reuse": "Réutilisation",
  "/filenet": "Correspondance FileNet",
  "/filenet/documentClass": "Classe documentaire",
  "/filenet/typeValue": "Valeur du type",
  "/referentDomain": "Parcours référent",
};

export function fieldLabel(field: string): string {
  const segments = definitionPointer(field)
    .split("/")
    .slice(1)
    .filter((segment) => !/^\d+$/.test(segment));
  for (let size = segments.length; size > 0; size--) {
    const label = FIELD_LABELS[`/${segments.slice(0, size).join("/")}`];
    if (label) return label;
  }
  return segments.join(" / ");
}
