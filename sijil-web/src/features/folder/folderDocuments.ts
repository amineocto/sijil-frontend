import { useEffect } from "react";
import { useInfiniteQuery } from "@tanstack/react-query";
import { accessHeaders, type Access } from "@/shared/access";
import { api, call } from "@/shared/api";
import type { DocumentPage, DocumentView, PartyType } from "@/shared/types";

const MAX_PAGES = 10;

export interface LoadedFolder {
  documents: DocumentView[];
  stillLoading: boolean;
  hasMoreThanLoaded: boolean;
}

export function useFolderDocuments(partyType: PartyType, partyId: string, access: Access) {
  const query = useInfiniteQuery({
    queryKey: ["folder", partyType, partyId, access],
    initialPageParam: undefined as string | undefined,
    queryFn: ({ pageParam, signal }) =>
      call(
        api.GET("/api/documents", {
          params: {
            query: { partyType, partyId, ...(pageParam ? { cursor: pageParam } : {}) },
            header: accessHeaders(access),
          },
          signal,
        }),
      ) as unknown as Promise<DocumentPage>,
    getNextPageParam: (last, pages) =>
      pages.length < MAX_PAGES && last.page.hasMore ? last.page.nextCursor : undefined,
  });
  const { hasNextPage, isFetchingNextPage, isFetchNextPageError, fetchNextPage } = query;
  useEffect(() => {
    if (hasNextPage && !isFetchingNextPage && !isFetchNextPageError) void fetchNextPage();
  }, [hasNextPage, isFetchingNextPage, isFetchNextPageError, fetchNextPage]);
  const pages = query.data?.pages ?? [];
  const folder: LoadedFolder | undefined = query.data && {
    documents: pages.flatMap((p) => p.items),
    stillLoading: hasNextPage,
    hasMoreThanLoaded: !hasNextPage && pages.at(-1)?.page.hasMore === true,
  };
  return { query, folder };
}

export function countLabel(folder: LoadedFolder): string {
  const count = String(folder.documents.length);
  return folder.stillLoading || folder.hasMoreThanLoaded ? `au moins ${count}` : count;
}
