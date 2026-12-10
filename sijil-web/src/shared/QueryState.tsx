import type { ReactNode } from "react";
import { ErrorState, LoadingState } from "@/shared/ui/states";
import { isApiError } from "@/shared/api";

interface QueryStateProps<T> {
  query: {
    data: T | undefined;
    error: unknown;
    isPending: boolean;
    refetch: () => unknown;
  };
  children: (data: T) => ReactNode;
  notFound?: ReactNode;
}

export function QueryState<T>({ query, children, notFound }: QueryStateProps<T>) {
  if (query.isPending) return <LoadingState />;
  if (notFound !== undefined && isApiError(query.error) && query.error.status === 404) {
    return <>{notFound}</>;
  }
  if (isApiError(query.error) && query.error.status === 403) {
    return <ErrorState error={query.error} title="Accès refusé" />;
  }
  if (query.error || query.data === undefined) {
    return <ErrorState error={shownError(query.error)} onRetry={() => void query.refetch()} />;
  }
  return <>{children(query.data)}</>;
}

export function shownError(error: unknown): { message: string; correlationId: string | undefined } {
  return isApiError(error)
    ? error
    : { message: "Une erreur inattendue est survenue.", correlationId: undefined };
}
