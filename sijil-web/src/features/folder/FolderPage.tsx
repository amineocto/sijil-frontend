import { useEffect, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useParams, useSearchParams } from "react-router";
import { EmptyState } from "@sijil/ui-kit";
import { DocumentDrawer } from "@/features/folder/DocumentDrawer";
import { FolderCompleteness } from "@/features/folder/FolderCompleteness";
import { typeLabel, validity } from "@/features/folder/folder";
import { folderPath, partyTypeOf } from "@/features/folder/paths";
import { rememberFolder } from "@/shared/recentFolders";
import { useTypeIndex } from "@/features/folder/typeIndex";
import { accessHeaders, type Access } from "@/shared/access";
import { api, call } from "@/shared/api";
import { useDomainLabel } from "@/shared/domains";
import { PARTY_TYPE_LABELS } from "@/shared/labels";
import { QueryState } from "@/shared/QueryState";
import { canBreakGlass, canContribute, useSession } from "@/shared/session";
import type { DocumentPage, DocumentView, PartyType } from "@/shared/types";
import { ButtonLink, Notice, Tag } from "@/shared/ui";
import { Page } from "@/shared/ui/page";
import { PartyAvatar } from "@/shared/ui/PartyAvatar";
import { BreakGlass } from "@/features/folder/BreakGlass";
import { Pieces } from "@/features/folder/FolderPieces";

const MAX_PAGES = 10;

interface LoadedFolder {
  documents: DocumentView[];
  hasMoreThanLoaded: boolean;
}

/**
 * Écran « Dossier » (poste CRC) : en-tête de la partie, onglets Documents et Complétude ; pièces
 * filtrables par texte, famille et validité, fiche de chaque pièce en volet. Les droits restent ceux
 * de `sijil-api` : un document d'un autre parcours demande une finalité à l'ouverture de sa fiche.
 */
export function FolderPage({ tab = "documents" }: { tab?: "documents" | "completude" }) {
  const params = useParams();
  const partyType = partyTypeOf(params["partyType"]);
  const partyId = params["partyId"] ?? "";
  if (!partyType || !partyId) {
    return (
      <Page title="Dossier">
        <Notice tone="warning" title="Dossier introuvable">
          L&apos;adresse ne désigne ni un client, ni une personne, ni un compte.
        </Notice>
      </Page>
    );
  }
  return (
    <Folder key={`${partyType}-${partyId}`} partyType={partyType} partyId={partyId} tab={tab} />
  );
}

export const FolderCompletenessPage = () => <FolderPage tab="completude" />;

function Folder({
  partyType,
  partyId,
  tab,
}: {
  partyType: PartyType;
  partyId: string;
  tab: "documents" | "completude";
}) {
  const session = useSession();
  const [access, setAccess] = useState<Access>({});
  const [selection, setSelection] = useSearchParams();
  const opened = selection.get("document");
  const types = useTypeIndex();
  const documents = useQuery({
    queryKey: ["folder", partyType, partyId, access],
    queryFn: () => allDocuments(partyType, partyId, access),
  });
  const user = session.data?.user;
  useEffect(() => {
    rememberFolder(user, partyType, partyId);
  }, [user, partyType, partyId]);
  const party = `${PARTY_TYPE_LABELS[partyType] ?? partyType} ${partyId}`;
  const holder =
    partyType === "ACCOUNT" ? "compte" : partyType === "PERSON" ? "titulaire" : "client";
  const openedDocument = documents.data?.documents.find((d) => d.id === opened);
  const base = folderPath(partyType, partyId);

  return (
    <Page
      leading={<PartyAvatar type={partyType} />}
      title={party}
      subtitle={documents.data && <Summary documents={documents.data.documents} />}
      actions={
        <>
          {tab === "documents" && (
            <ButtonLink to={`${base}/completude`} variant="secondary">
              Vérifier la complétude
            </ButtonLink>
          )}
          {canContribute(session.data) && (
            <ButtonLink
              to={`/depot?partyType=${partyType}&partie=${encodeURIComponent(partyId)}`}
              data-tour="deposer-pour"
            >
              Déposer pour ce {holder}
            </ButtonLink>
          )}
        </>
      }
      tabs={[
        {
          label: documents.data ? `Documents · ${countLabel(documents.data)}` : "Documents",
          to: base,
          end: true,
        },
        { label: "Complétude", to: `${base}/completude` },
      ]}
      tabsLabel="Rubriques du dossier"
    >
      {tab === "completude" ? (
        <FolderCompleteness partyType={partyType} partyId={partyId} />
      ) : (
        <>
          {canBreakGlass(session.data) && <BreakGlass onApply={setAccess} />}
          <section aria-label="Pièces du dossier">
            <QueryState query={documents}>
              {(folder) =>
                folder.documents.length === 0 ? (
                  <EmptyState
                    title="Aucun document"
                    description="Aucun document consultable avec vos droits pour cette partie."
                  />
                ) : (
                  <>
                    {folder.hasMoreThanLoaded && (
                      <Notice tone="warning" role="status" title="Dossier affiché en partie">
                        Ce dossier contient plus de {String(folder.documents.length)} documents :
                        seuls les {String(folder.documents.length)} plus récents sont affichés. Les
                        compteurs « à renouveler » et « expirées » ne portent que sur ces documents.
                        Pour retrouver une pièce plus ancienne, utilisez la recherche globale.
                      </Notice>
                    )}
                    <Pieces
                      documents={folder.documents}
                      types={types}
                      onOpen={(id) => {
                        setSelection({ document: id });
                      }}
                    />
                  </>
                )
              }
            </QueryState>
          </section>
        </>
      )}
      {opened && (
        <DocumentDrawer
          id={opened}
          title={openedDocument ? typeLabel(openedDocument.documentType, types) : "Document"}
          onClose={() => {
            setSelection({});
          }}
        />
      )}
    </Page>
  );
}

function Summary({ documents }: { documents: DocumentView[] }) {
  const today = new Date();
  const domainLabel = useDomainLabel();
  const domains = [...new Set(documents.map((d) => domainLabel(d.domain)))].sort((a, b) =>
    a.localeCompare(b, "fr"),
  );
  const soon = documents.filter((d) => validity(d, today).state === "SOON").length;
  const expired = documents.filter((d) => validity(d, today).state === "EXPIRED").length;
  return (
    <>
      {domains.length > 0 && <Tag variant="info">Parcours {domains.join(" · ")}</Tag>}
      {soon > 0 && (
        <Tag variant="warning">
          {soon} pièce{soon > 1 ? "s" : ""} à renouveler
        </Tag>
      )}
      {expired > 0 && (
        <Tag variant="danger">
          {expired} pièce{expired > 1 ? "s" : ""} expirée{expired > 1 ? "s" : ""}
        </Tag>
      )}
    </>
  );
}

async function allDocuments(
  partyType: PartyType,
  partyId: string,
  access: Access,
): Promise<LoadedFolder> {
  const documents: DocumentView[] = [];
  let cursor: string | undefined;
  for (let i = 0; i < MAX_PAGES; i++) {
    const page = (await call(
      api.GET("/api/documents", {
        params: {
          query: { partyType, partyId, ...(cursor ? { cursor } : {}) },
          header: accessHeaders(access),
        },
      }),
    )) as unknown as DocumentPage;
    documents.push(...page.items);
    if (!page.page.hasMore || !page.page.nextCursor) {
      return { documents, hasMoreThanLoaded: false };
    }
    cursor = page.page.nextCursor;
  }
  return { documents, hasMoreThanLoaded: true };
}

function countLabel(folder: LoadedFolder): string {
  const count = String(folder.documents.length);
  return folder.hasMoreThanLoaded ? `${count}+` : count;
}
