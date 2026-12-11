import { usePublishedType } from "@/shared/typeQueries";

export function useType(code: string) {
  return usePublishedType(code);
}
