import { useState } from "react";
import { useInfiniteQuery } from "@tanstack/react-query";
import { EmptyState } from "@sijil/ui-kit";
import { api, call } from "@/shared/api";
import { folderPath } from "@/features/folder/paths";
import { formatDate, PARTY_TYPE_LABELS } from "@/shared/labels";
import { QueryState } from "@/shared/QueryState";
import type { FullTextItem, FullTextPage } from "@/shared/types";
import { Button, Muted, Notice, Panel, Table, Td, TextField, TextLink, Th } from "@/shared/ui";
import { TypeIcon } from "@/shared/ui/icons";
import { at, textProblem } from "@/shared/validation";
import { useRefusedSubmit } from "@/shared/refusedSubmit";

interface Criteria {
  q: string;
}

/**
 * Recherche globale (lot 5, L5-08) dans le texte OCR, les métadonnées et les identifiants de parties
 * des documents Sijil que l'utilisateur peut lire ; la façade n'interroge que les types que
 * l'utilisateur a le droit de voir. Les résultats arrivent par pages de 20, « Résultats suivants »
 * charge la page d'après (AUD-20261120-374).
 */
export function FullTextSearch({ initial = "" }: { initial?: string }) {
  const [draft, setDraft] = useState<Criteria>({ q: initial });
  const [criteria, setCriteria] = useState<Criteria | null>(
    initial.trim().length >= 2 ? { q: initial.trim() } : null,
  );
  const results = useInfiniteQuery({
    queryKey: ["fulltext", criteria],
    enabled: criteria !== null,
    initialPageParam: undefined as string | undefined,
    queryFn: ({ pageParam }) => search(criteria as Criteria, pageParam),
    getNextPageParam: (last: FullTextPage) =>
      last.page.hasMore && last.page.nextCursor ? last.page.nextCursor : undefined,
  });
  const [checked, setChecked] = useState(false);
  const problems = {
    ...at("q", textProblem(draft.q, { required: true, min: 2, max: 200 })),
  };
  const {
    container: formRef,
    refuse,
    summary: problemSummary,
  } = useRefusedSubmit(Object.keys(problems).length);
  return (
    <div className="flex flex-col gap-6">
      <Panel>
        <form
          ref={formRef}
          aria-label="Recherche globale"
          className="flex max-w-3xl flex-col gap-4"
          noValidate
          onSubmit={(event) => {
            event.preventDefault();
            setChecked(true);
            if (Object.keys(problems).length === 0) {
              setCriteria({ q: draft.q.trim() });
            } else {
              refuse();
            }
          }}
        >
          <TextField
            label="Texte cherché"
            description="Identifiant de client, de personne ou de compte, numéro de pièce, nom ou texte du document (2 caractères au moins)."
            required
            maxLength={200}
            error={checked ? problems["q"] : undefined}
            value={draft.q}
            onChange={(e) => {
              setDraft({ ...draft, q: e.currentTarget.value });
            }}
          />
          {problemSummary}
          <div>
            <Button type="submit">Chercher</Button>
          </div>
        </form>
      </Panel>
      {criteria === null ? (
        <Muted>Saisissez un identifiant, un numéro de pièce, un nom ou un texte.</Muted>
      ) : // Une page suivante en échec garde les résultats déjà affichés (AUD-20261120-399).
      results.data && results.isFetchNextPageError ? (
        <Results
          items={results.data.pages.flatMap((page) => page.items)}
          hasMore={results.hasNextPage}
          loadingMore={results.isFetchingNextPage}
          moreFailed
          onMore={() => void results.fetchNextPage()}
        />
      ) : (
        <QueryState query={results}>
          {(data) => (
            <Results
              items={data.pages.flatMap((page) => page.items)}
              hasMore={results.hasNextPage}
              loadingMore={results.isFetchingNextPage}
              moreFailed={false}
              onMore={() => void results.fetchNextPage()}
            />
          )}
        </QueryState>
      )}
    </div>
  );
}

interface ResultsProps {
  items: FullTextItem[];
  hasMore: boolean;
  loadingMore: boolean;
  moreFailed: boolean;
  onMore: () => void;
}

function Results({ items, hasMore, loadingMore, moreFailed, onMore }: ResultsProps) {
  if (items.length === 0) {
    return (
      <EmptyState
        title="Aucun document"
        description="Aucun document lisible avec vos droits ne correspond à cette recherche."
      />
    );
  }
  return (
    <div className="flex flex-col gap-4">
      <Table aria-label="Documents trouvés en plein texte">
        <thead>
          <tr>
            <Th scope="col">Document</Th>
            <Th scope="col">Dossier</Th>
            <Th scope="col">Déposé le</Th>
          </tr>
        </thead>
        <tbody>
          {items.map((d) => (
            <tr key={d.id} className="hover:bg-gray-50">
              <Td>
                <span className="flex items-center gap-3">
                  <span
                    data-type-icon={d.type.code}
                    className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-orange-50 text-orange-700"
                  >
                    <TypeIcon code={d.type.code} />
                  </span>
                  {d.source.sijilId ? (
                    <TextLink to={`/documents/${d.source.sijilId}`}>{d.type.label}</TextLink>
                  ) : (
                    d.type.label
                  )}
                </span>
              </Td>
              <Td>
                <HolderFolder parties={d.parties} />
              </Td>
              <Td>{formatDate(d.createdAt)}</Td>
            </tr>
          ))}
        </tbody>
      </Table>
      {moreFailed && (
        <Notice tone="danger" role="alert" title="Résultats suivants indisponibles">
          Les résultats suivants n&apos;ont pas pu être chargés ; ceux affichés restent valables.
        </Notice>
      )}
      {hasMore && (
        <div>
          <Button variant="secondary" loading={loadingMore} onClick={onMore}>
            {moreFailed ? "Réessayer" : "Résultats suivants"}
          </Button>
        </div>
      )}
    </div>
  );
}

function HolderFolder({ parties }: { parties: FullTextItem["parties"] }) {
  const holder = parties?.find((p) => p.role === "HOLDER") ?? parties?.[0];
  if (!holder) return null;
  return (
    <TextLink to={folderPath(holder.kind, holder.externalId)}>
      {`${PARTY_TYPE_LABELS[holder.kind] ?? holder.kind} ${holder.externalId}`}
    </TextLink>
  );
}

function search(criteria: Criteria, cursor: string | undefined): Promise<FullTextPage> {
  return call(
    api.GET("/api/search", {
      params: { query: { q: criteria.q, ...(cursor ? { cursor } : {}) } },
    }),
  ) as unknown as Promise<FullTextPage>;
}
