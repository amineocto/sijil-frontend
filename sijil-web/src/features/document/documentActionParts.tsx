import { useQuery } from "@tanstack/react-query";
import { api, call, isApiError } from "@/shared/api";
import type { TypeVersion } from "@/shared/types";
import { Notice } from "@/shared/ui";
import { queryKeys } from "@/shared/queryKeys";

export function useType(code: string) {
  return useQuery({
    queryKey: queryKeys.publishedType(code),
    queryFn: () =>
      call(
        api.GET("/api/document-types/{code}", { params: { path: { code } } }),
      ) as unknown as Promise<TypeVersion>,
  });
}

export function Failure({ error }: { error: unknown }) {
  if (!error) return null;
  const message = isApiError(error)
    ? error.status === 412
      ? "Le document a changé depuis son affichage : rechargez la page."
      : error.message
    : "L'opération a échoué.";
  return (
    <Notice tone="danger" role="alert" title="Échec">
      {message}
    </Notice>
  );
}
