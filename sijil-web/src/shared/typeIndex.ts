import { useQuery } from "@tanstack/react-query";
import type { TypeInfo } from "@/shared/documentTypes";
import { allTypes } from "@/shared/typeQueries";

export function useTypeIndex(): Record<string, TypeInfo> {
  const types = useQuery({
    queryKey: ["type-index"],
    staleTime: 5 * 60_000,
    retry: false,
    queryFn: async ({ signal }) => {
      const index: Record<string, TypeInfo> = {};
      for (const t of await allTypes({}, signal))
        index[t.code] = { label: t.label, family: t.family };
      return index;
    },
  });
  return types.data ?? {};
}
