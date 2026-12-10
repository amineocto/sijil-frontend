import { useQuery } from "@tanstack/react-query";
import { api, call } from "@/shared/api";
import type { TypeVersion } from "@/shared/types";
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

export const DOCUMENT_CHANGED = "Le document a changé depuis son affichage : rechargez la page.";
