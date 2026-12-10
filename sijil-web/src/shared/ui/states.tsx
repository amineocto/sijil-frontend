import { useId, type ReactNode } from "react";
import { Button } from "@/shared/ui/Button";
import { Heading } from "@/shared/ui/layout";

type HeadingLevel = 2 | 3 | 4;

export function LoadingState({ label = "Chargement…" }: { label?: string }) {
  return (
    <div
      className="flex flex-col items-center gap-2 px-4 py-6 text-center text-gray-600"
      role="status"
      aria-live="polite"
    >
      <span
        className="size-6 animate-spin rounded-full border-3 border-gray-300 border-t-orange-700 motion-reduce:animate-none"
        aria-hidden="true"
      />
      <span>{label}</span>
    </div>
  );
}

export function EmptyState({
  title = "Aucun élément",
  description,
  action,
  headingLevel = 2,
}: {
  title?: string;
  description?: string;
  action?: ReactNode;
  headingLevel?: HeadingLevel;
}) {
  const titleId = useId();
  return (
    <section
      className="flex flex-col items-center gap-2 px-4 py-6 text-center text-gray-600"
      aria-labelledby={titleId}
    >
      <Heading level={headingLevel} id={titleId} className="text-lg">
        {title}
      </Heading>
      {description && <p>{description}</p>}
      {action}
    </section>
  );
}

export function ErrorState({
  error,
  title = "Une erreur est survenue",
  onRetry,
  headingLevel = 2,
}: {
  error: { message: string; correlationId: string | undefined };
  title?: string;
  onRetry?: () => void;
  headingLevel?: HeadingLevel;
}) {
  return (
    <div
      className="flex flex-col items-center gap-2 rounded-lg bg-red-50 px-4 py-6 text-center text-red-800"
      role="alert"
    >
      <Heading level={headingLevel} className="text-lg">
        {title}
      </Heading>
      <p>{error.message}</p>
      {error.correlationId && (
        <p className="font-mono text-sm">
          Référence de l'incident : <span>{error.correlationId}</span>
        </p>
      )}
      {onRetry && <Button onClick={onRetry}>Réessayer</Button>}
    </div>
  );
}
