import { usePublishedType } from "@/shared/typeQueries";

export function useType(code: string) {
  return usePublishedType(code);
}

export const DOCUMENT_CHANGED = "Le document a changé depuis son affichage : rechargez la page.";
