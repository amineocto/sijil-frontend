import { useQuery } from "@tanstack/react-query";
import { api, call } from "@/shared/api";

export function useDomainLabel(): (code: string) => string {
  const domains = useQuery({
    queryKey: ["domains"],
    queryFn: () => call(api.GET("/api/domains")),
    staleTime: 300_000,
  });
  return (code) => domains.data?.find((d) => d.code === code)?.label ?? code;
}
