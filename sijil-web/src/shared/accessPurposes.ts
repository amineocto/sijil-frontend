import { useQuery } from "@tanstack/react-query";
import { api, call } from "@/shared/api";

export function useAccessPurposes() {
  return useQuery({
    queryKey: ["access-purposes"],
    queryFn: ({ signal }) => call(api.GET("/api/access-purposes", { signal })),
    select: ({ items }) => items,
    staleTime: 300_000,
  });
}
