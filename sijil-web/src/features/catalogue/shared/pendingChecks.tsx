import type { ReactNode } from "react";
import { errorLabel } from "@/features/catalogue/shared/labels";
import {
  RUBRICS,
  definitionPointer,
  rubricOf,
  type Rubric,
} from "@/features/catalogue/shared/rubrics";

export interface Check {
  field: string;
  code: string;
}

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
  "/retention/legalBasis": "Base légale",
  "/storage": "Emplacement de stockage",
  "/versioning": "Nouvelles versions",
  "/formats": "Formats admis",
  "/maxSizeMb": "Taille maximale (Mo)",
  "/origins": "Parcours et canaux de collecte",
  "/origins/channels": "Canaux de collecte",
  "/origins/domains": "Parcours qui déposent ce type",
  "/processing": "Traitements",
  "/processing/detection": "Détection du type",
  "/sensitivity": "Sensibilité",
  "/visibility": "Visibilité",
  "/reuse": "Réutilisation",
  "/filenet": "Correspondance FileNet",
  "/referentDomain": "Parcours référent",
};

function fieldLabel(field: string): string {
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

export function checkMessage(check: Check): string {
  return `${fieldLabel(check.field)} : ${errorLabel(check.code)}`;
}

export function rubricsWithChecks(checks: readonly Check[]): Set<string> {
  return new Set(checks.map((check) => rubricOf(check.field).id));
}

export function ChecksByRubric({
  checks,
  action,
}: {
  checks: readonly Check[];
  action: (rubric: Rubric) => ReactNode;
}) {
  const groups = RUBRICS.map((rubric) => ({
    rubric,
    messages: [
      ...new Set(
        checks.filter((c) => rubricOf(c.field).id === rubric.id).map((c) => checkMessage(c)),
      ),
    ],
  })).filter((group) => group.messages.length > 0);
  return (
    <div className="flex flex-col gap-3">
      {groups.map(({ rubric, messages }) => (
        <section key={rubric.id} aria-label={rubric.label} className="flex flex-col gap-1">
          <p className="font-bold">{rubric.label}</p>
          <ul className="list-disc ps-5">
            {messages.map((message) => (
              <li key={message}>{message}</li>
            ))}
          </ul>
          <div>{action(rubric)}</div>
        </section>
      ))}
    </div>
  );
}
