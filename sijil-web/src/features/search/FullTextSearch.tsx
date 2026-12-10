import { useInfiniteQuery } from "@tanstack/react-query";
import { EmptyState } from "@/shared/ui/states";
import { api, call } from "@/shared/api";
import { QueryState } from "@/shared/QueryState";
import type { FullTextPage } from "@/shared/types";
import { SearchResults } from "@/features/search/SearchResults";

export function FullTextSearch({ text }: { text: string }) {
  const q = text.trim();
  const results = useInfiniteQuery({
    queryKey: ["fulltext", q],
    enabled: q.length >= 2,
    initialPageParam: undefined as string | undefined,
    queryFn: ({ pageParam }) => search(q, pageParam),
    getNextPageParam: (last: FullTextPage) =>
      last.page.hasMore && last.page.nextCursor ? last.page.nextCursor : undefined,
  });
  if (q.length < 2) {
    return (
      <EmptyState
        title="Que cherchez-vous ?"
        description="Saisissez un client, un compte, un numéro de pièce ou un texte dans le champ de recherche, en haut de l'écran."
      />
    );
  }
  const more = {
    hasMore: results.hasNextPage,
    loadingMore: results.isFetchingNextPage,
    onMore: () => void results.fetchNextPage(),
  };
  if (results.data && results.isFetchNextPageError) {
    return <SearchResults text={q} pages={results.data.pages} moreFailed {...more} />;
  }
  return (
    <QueryState query={results}>
      {(data) => <SearchResults text={q} pages={data.pages} moreFailed={false} {...more} />}
    </QueryState>
  );
}

function search(q: string, cursor: string | undefined): Promise<FullTextPage> {
  return call(
    api.GET("/api/search", {
      params: { query: { q, ...(cursor ? { cursor } : {}) } },
    }),
  ) as unknown as Promise<FullTextPage>;
}
