import { useQueries, useQuery } from "@tanstack/react-query";
import type { paths } from "@/api/schema";
import { api, call, type Schemas } from "@/shared/api";
import { ApiError } from "@/shared/http/ApiError";
import { queryKeys } from "@/shared/queryKeys";
import { canContributeToCatalogue, useSession } from "@/shared/session";
import type { PublishedType, TypeSummary } from "@/shared/types";

const FIVE_MINUTES = 300_000;
const PAGE_SIZE = 100;
const MAX_PAGES = 10;

export type TypeVersion = Schemas["TypeVersion"];
export type EditableTypeVersion = Schemas["EditableTypeVersion"];
export type TypeQuery = NonNullable<paths["/api/document-types"]["get"]["parameters"]["query"]>;

export interface TypeSheet {
  code: string;
  family: string | null | undefined;
  ownerDomain: string;
  referentDomain: string;
  versions: TypeVersion[];
  canEdit: boolean;
}

export function nextCursorOf(result: { page: Schemas["PageInfo"] }): string | undefined {
  return result.page.hasMore ? (result.page.nextCursor ?? undefined) : undefined;
}

export async function allTypes(query: TypeQuery, signal?: AbortSignal): Promise<TypeSummary[]> {
  const items: TypeSummary[] = [];
  let cursor: string | undefined;
  for (let i = 0; i < MAX_PAGES; i++) {
    const result = await call(
      api.GET("/api/document-types", {
        params: { query: { ...query, size: PAGE_SIZE, ...(cursor && { cursor }) } },
        ...(signal && { signal }),
      }),
    );
    items.push(...result.items);
    cursor = nextCursorOf(result);
    if (!cursor) break;
  }
  return items;
}

export function usePublishedTypes() {
  return useQuery({
    queryKey: queryKeys.publishedTypes,
    staleTime: FIVE_MINUTES,
    queryFn: ({ signal }) => allTypes({ status: "PUBLISHED" }, signal),
  });
}

export function publishedTypeQuery(code: string) {
  return {
    queryKey: queryKeys.publishedType(code),
    staleTime: FIVE_MINUTES,
    queryFn: async ({ signal }: { signal: AbortSignal }): Promise<PublishedType> =>
      call(api.GET("/api/document-types/{code}", { params: { path: { code } }, signal })),
  };
}

export function usePublishedType(code: string) {
  return useQuery(publishedTypeQuery(code));
}

export function usePublishedTypesByCode(codes: string[]): Record<string, PublishedType> {
  return useQueries({
    queries: [...new Set(codes)].map(publishedTypeQuery),
    combine: (results) =>
      Object.fromEntries(results.flatMap((r) => (r.data ? [[r.data.code, r.data] as const] : []))),
  });
}

export function useCatalogueType(code: string) {
  const session = useSession();
  return useQuery({
    queryKey: queryKeys.catalogueType(code),
    queryFn: ({ signal }) =>
      call(api.GET("/api/document-types/{code}/versions", { params: { path: { code } }, signal })),
    select: ({ items }): TypeSheet => sheetOf(code, items, session.data),
  });
}

function sheetOf(
  code: string,
  versions: TypeVersion[],
  session: Schemas["Session"] | undefined,
): TypeSheet {
  const latest = versions[0];
  const ownerDomain = latest?.ownerDomain ?? "";
  return {
    code,
    family: latest?.family,
    ownerDomain,
    referentDomain: latest?.referentDomain ?? "",
    versions,
    canEdit: canContributeToCatalogue(session, ownerDomain),
  };
}

export function useTypeReuses(code: string) {
  return useQuery({
    queryKey: queryKeys.typeReuses(code),
    queryFn: ({ signal }) =>
      call(api.GET("/api/document-types/{code}/reuses", { params: { path: { code } }, signal })),
  });
}

export function readTypeVersion(code: string, version: number, signal?: AbortSignal) {
  return call(
    api.GET("/api/document-types/{code}/versions/{version}", {
      params: { path: { code, version } },
      ...(signal && { signal }),
    }),
  );
}

export function useDraft(code: string) {
  return useQuery({
    queryKey: queryKeys.draft(code),
    queryFn: async ({ signal }) => {
      const { items } = await call(
        api.GET("/api/document-types/{code}/versions", { params: { path: { code } }, signal }),
      );
      const drafts = items.filter((v) => v.status === "DRAFT").map((v) => v.version);
      if (drafts.length === 0) throw new ApiError(404, { detail: "Aucun brouillon en cours." });
      return readTypeVersion(code, Math.max(...drafts), signal);
    },
  });
}
