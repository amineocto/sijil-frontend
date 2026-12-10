import { useQuery } from "@tanstack/react-query";
import { api, call } from "@/shared/api";
import { queryKeys } from "@/shared/queryKeys";
import type { TypeVersion } from "@/shared/types";

const FIVE_MINUTES = 300_000;

export function usePublishedType(code: string) {
  return useQuery({
    queryKey: queryKeys.publishedType(code),
    staleTime: FIVE_MINUTES,
    queryFn: ({ signal }) =>
      call(
        api.GET("/api/document-types/{code}", { params: { path: { code } }, signal }),
      ) as unknown as Promise<TypeVersion>,
  });
}

export function useCatalogueType(code: string) {
  return useQuery({
    queryKey: queryKeys.catalogueType(code),
    queryFn: ({ signal }) =>
      call(api.GET("/api/types/{code}", { params: { path: { code } }, signal })),
  });
}
