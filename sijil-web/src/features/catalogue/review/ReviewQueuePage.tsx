import { useInfiniteQuery } from "@tanstack/react-query";
import { useNavigate } from "react-router";
import { EmptyState } from "@/shared/ui/states";
import { api, call } from "@/shared/api";
import { DataTable, Page } from "@/shared/ui/page";
import { QueryState } from "@/shared/QueryState";
import { TextLink } from "@/shared/ui";
import { useDomainLabel } from "@/shared/domains";
import { LoadMore } from "@/shared/ui";
import { nextCursorOf } from "@/shared/typeQueries";

export function ReviewQueuePage() {
  const domainLabel = useDomainLabel();
  const navigate = useNavigate();
  const queue = useInfiniteQuery({
    queryKey: ["types", { status: "IN_REVIEW" }],
    queryFn: ({ pageParam, signal }) =>
      call(
        api.GET("/api/document-types", {
          params: { query: { status: "IN_REVIEW", ...(pageParam && { cursor: pageParam }) } },
          signal,
        }),
      ),
    initialPageParam: "",
    getNextPageParam: nextCursorOf,
  });
  return (
    <Page
      title="File de revue"
      subtitle="Approuver avec une date d'effet, ou demander des modifications avec un motif."
    >
      <QueryState query={queue}>
        {(data) => {
          const items = data.pages.flatMap((page) => page.items);
          return items.length === 0 ? (
            <EmptyState
              title="Aucune version en attente de revue"
              description="Une version soumise par un contributeur apparaît ici, avec ses différences. Rien n'attend votre décision pour le moment."
              action={<TextLink to="/catalogue">Voir le catalogue des types</TextLink>}
            />
          ) : (
            <DataTable
              label="Versions en revue, par code de type"
              rows={items}
              rowKey={(t) => t.code}
              rowAction={(t) => () => {
                void navigate(
                  `/catalogue/types/${t.code}/versions/${String(t.latest.version)}/revue`,
                );
              }}
              columns={[
                {
                  header: "Type à revoir",
                  cell: (t) => (
                    <div className="flex flex-col gap-0.5">
                      <TextLink
                        to={`/catalogue/types/${t.code}/versions/${String(t.latest.version)}/revue`}
                      >
                        {t.label ?? t.code}
                      </TextLink>
                      <span className="text-xs text-gray-600">version {t.latest.version}</span>
                    </div>
                  ),
                },
                { header: "Parcours propriétaire", cell: (t) => domainLabel(t.ownerDomain) },
                { header: "Soumise par", cell: (t) => t.latest.submittedBy ?? "—" },
              ]}
              mobile={(t) => (
                <div className="flex flex-col gap-1">
                  <TextLink
                    to={`/catalogue/types/${t.code}/versions/${String(t.latest.version)}/revue`}
                  >
                    {t.label ?? t.code}
                  </TextLink>
                  <span className="text-sm text-gray-700">version {t.latest.version}</span>
                  <span className="text-sm text-gray-600">
                    {domainLabel(t.ownerDomain)} · soumise par {t.latest.submittedBy ?? "—"}
                  </span>
                </div>
              )}
            />
          );
        }}
      </QueryState>
      <LoadMore
        more={queue.hasNextPage}
        loading={queue.isFetchingNextPage}
        failed={queue.isFetchNextPageError}
        onMore={() => void queue.fetchNextPage()}
      />
    </Page>
  );
}
