import { useEffect, useState } from "react";
import { useParams, useSearchParams } from "react-router";
import { EmptyState } from "@/shared/ui/states";
import { DocumentDrawer } from "@/features/folder/DocumentDrawer";
import { countLabel, useFolderDocuments } from "@/features/folder/folderDocuments";
import { FolderCompleteness } from "@/features/folder/FolderCompleteness";
import { validity } from "@/shared/documentTypes";
import { folderPath, partyTypeOf } from "@/shared/paths";
import { rememberFolder } from "@/shared/recentFolders";
import { useTypeIndex } from "@/shared/typeIndex";
import { type Access } from "@/shared/access";

import { useDomainLabel } from "@/shared/domains";
import { PARTY_TYPE_LABELS } from "@/shared/labels";
import { QueryState } from "@/shared/QueryState";
import { canBreakGlass, canContribute, useSession } from "@/shared/session";
import type { DocumentView, PartyType } from "@/shared/types";
import { ButtonLink, Notice, Tag } from "@/shared/ui";
import { Page } from "@/shared/ui/page";
import { PartyAvatar } from "@/shared/ui/PartyAvatar";
import { BreakGlass } from "@/features/folder/BreakGlass";
import { Pieces } from "@/features/folder/FolderPieces";
import { DeletedDocuments } from "@/features/folder/DeletedDocuments";

type FolderTab = "documents" | "completude" | "supprimes";

export function FolderPage({ tab = "documents" }: { tab?: FolderTab }) {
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
export const FolderDeletedPage = () => <FolderPage tab="supprimes" />;

function Folder({
  partyType,
  partyId,
  tab,
}: {
  partyType: PartyType;
  partyId: string;
  tab: FolderTab;
}) {
  const session = useSession();
  const [access, setAccess] = useState<Access>({});
  const [selection, setSelection] = useSearchParams();
  const opened = selection.get("document");
  const types = useTypeIndex();
  const { query: documents, folder: loaded } = useFolderDocuments(partyType, partyId, access);
  const user = session.data?.user;
  useEffect(() => {
    rememberFolder(user, partyType, partyId);
  }, [user, partyType, partyId]);
  const party = `${PARTY_TYPE_LABELS[partyType] ?? partyType} ${partyId}`;
  const holder =
    partyType === "ACCOUNT" ? "compte" : partyType === "PERSON" ? "titulaire" : "client";
  const openedDocument = loaded?.documents.find((d) => d.id === opened);
  const base = folderPath(partyType, partyId);
  const contributor = canContribute(session.data);

  return (
    <Page
      leading={<PartyAvatar type={partyType} />}
      title={party}
      subtitle={loaded && <Summary documents={loaded.documents} />}
      actions={
        <>
          {contributor && (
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
          label: loaded ? `Documents · ${countLabel(loaded)}` : "Documents",
          to: base,
          end: true,
        },
        { label: "Complétude", to: `${base}/completude` },
        ...(contributor ? [{ label: "Supprimés", to: `${base}/supprimes` }] : []),
      ]}
      tabsLabel="Rubriques du dossier"
    >
      {tab === "completude" ? (
        <FolderCompleteness partyType={partyType} partyId={partyId} />
      ) : tab === "supprimes" ? (
        contributor ? (
          <DeletedDocuments partyType={partyType} partyId={partyId} types={types} />
        ) : (
          <Notice tone="warning" title="Réservé aux contributeurs">
            Seul un contributeur du parcours propriétaire voit et restaure les documents supprimés.
          </Notice>
        )
      ) : (
        <>
          {canBreakGlass(session.data) && <BreakGlass onApply={setAccess} />}
          <section aria-label="Pièces du dossier">
            <QueryState
              query={{
                data: loaded,
                error: documents.error,
                isPending: documents.isPending,
                refetch: documents.refetch,
              }}
            >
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
          title={openedDocument ? openedDocument.documentType.label : "Document"}
          access={access}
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
