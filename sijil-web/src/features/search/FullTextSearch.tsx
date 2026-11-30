import { useState } from "react";
import { useInfiniteQuery } from "@tanstack/react-query";
import { EmptyState } from "@sijil/ui-kit";
import { api, call } from "@/shared/api";
import { formatDate, PARTY_OPTIONS } from "@/shared/labels";
import { QueryState } from "@/shared/QueryState";
import { Thumbnail } from "@/shared/Thumbnail";
import type { FullTextItem, FullTextPage, PartyType } from "@/shared/types";
import {
  Button,
  Muted,
  Notice,
  Panel,
  SelectField,
  Table,
  Td,
  TextField,
  TextLink,
  Th,
} from "@/shared/ui";
import { at, textProblem } from "@/shared/validation";
import { useRefusedSubmit } from "@/shared/refusedSubmit";

interface Criteria {
  q: string;
  partyType: PartyType;
  partyId: string;
}

/**
 * Recherche plein texte (lot 5, L5-08) dans le texte OCR et les métadonnées des documents Sijil
 * d'une partie ; la façade n'interroge que les types que l'utilisateur a le droit de voir. Les
 * résultats arrivent par pages de 20, « Résultats suivants » charge la page d'après
 * (AUD-20261120-374).
 */
export function FullTextSearch() {
  const [draft, setDraft] = useState<Criteria>({ q: "", partyType: "CUSTOMER", partyId: "" });
  const [criteria, setCriteria] = useState<Criteria | null>(null);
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
    ...at("partyId", textProblem(draft.partyId, { required: true, max: 32 })),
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
          aria-label="Recherche plein texte"
          className="flex max-w-3xl flex-col gap-4"
          noValidate
          onSubmit={(event) => {
            event.preventDefault();
            setChecked(true);
            if (Object.keys(problems).length === 0) {
              setCriteria({ ...draft, q: draft.q.trim(), partyId: draft.partyId.trim() });
            } else {
              refuse();
            }
          }}
        >
          <TextField
            label="Texte cherché"
            description="Dans le texte des documents et leurs métadonnées (2 caractères au moins)."
            required
            maxLength={200}
            error={checked ? problems["q"] : undefined}
            value={draft.q}
            onChange={(e) => {
              setDraft({ ...draft, q: e.currentTarget.value });
            }}
          />
          <div className="grid gap-4 md:grid-cols-2">
            <SelectField
              label="Partie"
              options={PARTY_OPTIONS}
              value={draft.partyType}
              onChange={(e) => {
                setDraft({ ...draft, partyType: e.currentTarget.value as PartyType });
              }}
            />
            <TextField
              label="Identifiant de la partie"
              required
              maxLength={32}
              error={checked ? problems["partyId"] : undefined}
              value={draft.partyId}
              onChange={(e) => {
                setDraft({ ...draft, partyId: e.currentTarget.value });
              }}
            />
          </div>
          {problemSummary}
          <div>
            <Button type="submit">Chercher</Button>
          </div>
        </form>
      </Panel>
      {criteria === null ? (
        <Muted>Saisissez un texte et une partie.</Muted>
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
    return <EmptyState title="Aucun document" description="Aucun document ne contient ce texte." />;
  }
  return (
    <div className="flex flex-col gap-4">
      <Table aria-label="Documents trouvés en plein texte">
        <thead>
          <tr>
            <Th scope="col">Aperçu</Th>
            <Th scope="col">Type</Th>
            <Th scope="col">Déposé le</Th>
          </tr>
        </thead>
        <tbody>
          {items.map((d) => (
            <tr key={d.id} className="hover:bg-gray-50">
              <Td>
                {d.source.sijilId && <Thumbnail id={d.source.sijilId} label={d.type.label} />}
              </Td>
              <Td>
                {d.source.sijilId ? (
                  <TextLink to={`/documents/${d.source.sijilId}`}>{d.type.label}</TextLink>
                ) : (
                  d.type.label
                )}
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

function search(criteria: Criteria, cursor: string | undefined): Promise<FullTextPage> {
  return call(
    api.GET("/api/search", {
      params: {
        query: {
          q: criteria.q,
          partyType: criteria.partyType,
          partyId: criteria.partyId,
          ...(cursor ? { cursor } : {}),
        },
      },
    }),
  ) as unknown as Promise<FullTextPage>;
}
