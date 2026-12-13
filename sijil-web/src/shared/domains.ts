import { useQuery } from "@tanstack/react-query";
import { api, call } from "@/shared/api";

export function useDomains() {
  return useQuery({
    queryKey: ["domains"],
    queryFn: ({ signal }) => call(api.GET("/api/domains", { signal })),
    select: ({ items }) => items,
    staleTime: 300_000,
  });
}

export function useDomainLabel(): (code: string) => string {
  const domains = useDomains();
  return (code) => domains.data?.find((d) => d.code === code)?.label ?? code;
}
