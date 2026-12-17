import { useEffect, useRef, useState } from "react";
import { useInfiniteQuery, useQueryClient } from "@tanstack/react-query";
import { Miniature, reference } from "@/features/folder/FolderPieces";
import { api, call } from "@/shared/api";
import type { TypeInfo } from "@/shared/documentTypes";
import { formatDate } from "@/shared/labels";
import { QueryState } from "@/shared/QueryState";
import { RestoreForm } from "@/shared/restoration";
import type { DocumentView, PartyType } from "@/shared/types";
import { Button, Heading, LoadMore, Notice, Panel } from "@/shared/ui";
import { DataTable } from "@/shared/ui/page";
import { EmptyState } from "@/shared/ui/states";
import { DocumentStateTag } from "@/shared/ui/stateTags";

export function deletedDocumentsKey(partyType: PartyType, partyId: string) {
  return ["folder", "deleted", partyType, partyId] as const;
}

export function DeletedDocuments({
  partyType,
  partyId,
  types,
}: {
  partyType: PartyType;
  partyId: string;
  types: Record<string, TypeInfo>;
}) {
  const client = useQueryClient();
  const [restoring, setRestoring] = useState<DocumentView | null>(null);
  const [restored, setRestored] = useState("");
  const confirmation = useRef<HTMLDivElement>(null);
  const query = useInfiniteQuery({
    queryKey: deletedDocumentsKey(partyType, partyId),
    initialPageParam: undefined as string | undefined,
    queryFn: ({ pageParam, signal }) =>
      call(
        api.GET("/api/deleted-documents", {
          params: { query: { partyType, partyId, ...(pageParam ? { cursor: pageParam } : {}) } },
          signal,
        }),
      ),
    getNextPageParam: (last) => (last.page.hasMore ? last.page.nextCursor : undefined),
  });
  useEffect(() => {
    if (restored) confirmation.current?.focus();
  }, [restored]);
  const label = (d: DocumentView) => `${d.documentType.label} (${reference(d)})`;
  const familyOf = (d: DocumentView) => types[d.documentType.code]?.family ?? "AUTRES";
  const restoreButton = (d: DocumentView) => (
    <Button
      variant="secondary"
      aria-describedby={`deleted-${d.id}`}
      onClick={() => {
        setRestored("");
        setRestoring(d);
      }}
    >
      Restaurer
    </Button>
  );
  const name = (d: DocumentView) => (
    <div className="flex items-center gap-3">
      <Miniature code={d.documentType.code} family={familyOf(d)} />
      <div className="flex min-w-0 flex-col gap-0.5">
        <span id={`deleted-${d.id}`} className="font-semibold text-gray-900">
          {d.documentType.label}
        </span>
        <span className="text-xs text-gray-600">{reference(d)}</span>
      </div>
    </div>
  );

  return (
    <section aria-label="Documents supprimés du dossier" className="flex flex-col gap-4">
      <p className="text-sm text-gray-600">
        Documents supprimés de votre parcours : ils ne sont plus visibles des lecteurs tant
        qu&apos;ils ne sont pas restaurés.
      </p>
      {restored && (
        <div ref={confirmation} tabIndex={-1}>
          <Notice tone="success" role="status">
            {restored}
          </Notice>
        </div>
      )}
      <QueryState
        query={{
          data: query.data?.pages.flatMap((p) => p.items),
          error: query.error,
          isPending: query.isPending,
          refetch: query.refetch,
        }}
      >
        {(documents) =>
          documents.length === 0 ? (
            <EmptyState
              title="Aucun document supprimé"
              description="Aucun document de votre parcours n'est supprimé pour cette partie."
            />
          ) : (
            <DataTable
              label="Documents supprimés"
              rows={documents}
              rowKey={(d) => d.id}
              rowAction={(d) => () => {
                setRestored("");
                setRestoring(d);
              }}
              columns={[
                { header: "Document", cell: name },
                {
                  header: "Déposé le",
                  cell: (d) => <span className="text-gray-700">{formatDate(d.createdAt)}</span>,
                },
                { header: "Statut", cell: (d) => <DocumentStateTag status={d.lifecycleStatus} /> },
                { header: "Action", cell: restoreButton, align: "end" },
              ]}
              mobile={(d) => (
                <div className="flex flex-col gap-2">
                  {name(d)}
                  <span className="text-sm text-gray-600">Déposé le {formatDate(d.createdAt)}</span>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <DocumentStateTag status={d.lifecycleStatus} />
                    {restoreButton(d)}
                  </div>
                </div>
              )}
              {...(query.hasNextPage || query.isFetchNextPageError
                ? {
                    footer: (
                      <LoadMore
                        more={query.hasNextPage}
                        loading={query.isFetchingNextPage}
                        failed={query.isFetchNextPageError}
                        onMore={() => void query.fetchNextPage()}
                      />
                    ),
                  }
                : {})}
            />
          )
        }
      </QueryState>
      {restoring && (
        <Panel className="flex flex-col gap-4">
          <Heading level={3}>Restaurer : {label(restoring)}</Heading>
          <RestoreForm
            key={restoring.id}
            documentId={restoring.id}
            submitLabel="Confirmer la restauration"
            focusReasonOnOpen
            onCancel={() => {
              setRestoring(null);
            }}
            onDone={() => {
              setRestoring(null);
              setRestored(`Document restauré : ${label(restoring)}.`);
              void client.invalidateQueries({ queryKey: ["folder"] });
            }}
          />
        </Panel>
      )}
    </section>
  );
}
