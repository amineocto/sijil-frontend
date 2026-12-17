import type { ReactNode } from "react";
import { isApiError } from "@/shared/api";
import type { FieldError } from "@/shared/http/ApiError";
import { Notice } from "@/shared/ui";
import { UploadError } from "@/shared/upload";

export const STALE_DATA = "Les données ont changé depuis leur affichage : rechargez la page.";
export const DOCUMENT_CHANGED = "Le document a changé depuis son affichage : rechargez la page.";

const BUSINESS_MESSAGES: Record<string, string> = {
  "vip-change-forbidden": "Seul le parcours VIP peut changer le marqueur VIP d'un document.",
  "vip-change-reason-required": "Un motif est obligatoire pour changer le marqueur VIP.",
  "not-to-verify": "Le type de cette pièce n'est plus à vérifier : rechargez la page.",
  "type-change-not-admitted": "Ce changement de type n'est pas admis pour cette pièce.",
};

export function mutationMessage(error: unknown, stale = STALE_DATA): string {
  if (isApiError(error)) {
    return error.status === 412 ? stale : (BUSINESS_MESSAGES[error.code ?? ""] ?? error.message);
  }
  return error instanceof UploadError ? error.message : "Une erreur inattendue est survenue.";
}

export function MutationError({
  error,
  title = "Échec",
  stale = STALE_DATA,
  describeField,
  children,
}: {
  error: unknown;
  title?: string;
  stale?: string;
  describeField?: (error: FieldError) => string;
  children?: ReactNode;
}) {
  if (!error) return null;
  const apiError = isApiError(error) ? error : undefined;
  const message = mutationMessage(error, stale);
  const fieldErrors = describeField ? (apiError?.fieldErrors ?? []) : [];
  return (
    <Notice tone="danger" role="alert" title={title}>
      <span className="flex flex-col gap-1">
        <span>{message}</span>
        {fieldErrors.length > 0 && describeField && (
          <ul className="list-disc ps-5">
            {fieldErrors.map((f) => (
              <li key={`${f.field}-${f.code}`}>{describeField(f)}</li>
            ))}
          </ul>
        )}
        {children}
        {apiError?.correlationId && (
          <span className="text-sm">Référence de l&apos;incident : {apiError.correlationId}</span>
        )}
      </span>
    </Notice>
  );
}
