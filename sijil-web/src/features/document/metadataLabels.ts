import { useQuery } from "@tanstack/react-query";
import { api, call } from "@/shared/api";
import { fieldsOf, humanize } from "@/shared/metadata";
import { queryKeys } from "@/shared/queryKeys";
import type { TypeVersion } from "@/shared/types";

const FIVE_MINUTES = 5 * 60_000;

export function useMetadataLabel(typeCode: string): (name: string) => string {
  const type = useQuery({
    queryKey: queryKeys.publishedType(typeCode),
    staleTime: FIVE_MINUTES,
    retry: false,
    queryFn: () =>
      call(
        api.GET("/api/document-types/{code}", { params: { path: { code: typeCode } } }),
      ) as unknown as Promise<TypeVersion>,
  });
  const titles = new Map(
    fieldsOf(type.data?.definition.metadataSchema).map((field) => [field.name, field.label]),
  );
  return (name) => {
    const title = titles.get(name);
    return title && title !== name ? title : humanize(name);
  };
}
