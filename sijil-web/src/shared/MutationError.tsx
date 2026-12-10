import { isApiError } from "@/shared/api";
import { Notice } from "@/shared/ui";

export const STALE_DATA = "Les données ont changé depuis leur affichage : rechargez la page.";

export function MutationError({
  error,
  title = "Échec",
  stale = STALE_DATA,
}: {
  error: unknown;
  title?: string;
  stale?: string;
}) {
  if (!error) return null;
  const apiError = isApiError(error) ? error : undefined;
  const message = apiError
    ? apiError.status === 412
      ? stale
      : apiError.message
    : "L'opération a échoué.";
  return (
    <Notice tone="danger" role="alert" title={title}>
      <span className="flex flex-col gap-1">
        <span>{message}</span>
        {apiError?.correlationId && (
          <span className="text-sm">Référence de l&apos;incident : {apiError.correlationId}</span>
        )}
      </span>
    </Notice>
  );
}
