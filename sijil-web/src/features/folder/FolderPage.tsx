import { useCallback, useEffect, useState } from "react";
import { Navigate, useParams, useSearchParams } from "react-router";
import { EmptyState } from "@/shared/ui/states";
import { DocumentDrawer } from "@/features/folder/DocumentDrawer";
import {
  countLabel,
  type LoadedFolder,
  useFolderDocuments,
} from "@/features/folder/folderDocuments";
import { CompletenessColumn } from "@/features/folder/CompletenessColumn";
import { NoOpenedPiece, OpenedPiece } from "@/features/folder/OpenedPiece";
import { usePieceKeys } from "@/features/folder/usePieceKeys";
import { useMedia, WIDE_FOLDER } from "@/shared/ui/media";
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

type FolderTab = "documents" | "supprimes";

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

export const FolderCompletenessPage = () => <Navigate to=".." relative="path" replace />;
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
  const wide = useMedia(WIDE_FOLDER);
  const [order, setOrder] = useState<string[]>([]);
  const position = opened ? order.indexOf(opened) : -1;
  const open = useCallback(
    (id: string) => {
      setSelection({ document: id });
    },
    [setSelection],
  );
  const step = (by: number) => {
    const target = position >= 0 ? order[position + by] : undefined;
    return target
      ? () => {
          open(target);
        }
      : undefined;
  };
  const previous = step(-1);
  const next = step(1);
  const close = useCallback(() => {
    setSelection({});
  }, [setSelection]);
  usePieceKeys(wide && tab === "documents", {
    previous,
    next,
    close: opened ? close : undefined,
  });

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
        ...(contributor ? [{ label: "Supprimés", to: `${base}/supprimes` }] : []),
      ]}
      tabsLabel="Rubriques du dossier"
    >
      {tab === "supprimes" ? (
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
          <div
            className={
              wide
                ? "grid grid-cols-[18rem_minmax(0,1fr)_minmax(0,1.1fr)] items-start gap-4"
                : "flex flex-col gap-4"
            }
          >
            {wide ? (
              <CompletenessColumn
                partyType={partyType}
                partyId={partyId}
                refreshedAt={documents.dataUpdatedAt}
                onOpen={open}
              />
            ) : (
              <details className="rounded-xl border border-gray-200 bg-white p-3">
                <summary className="cursor-pointer text-sm font-semibold text-gray-900">
                  Complétude du dossier
                </summary>
                <div className="pt-3">
                  <CompletenessColumn
                    partyType={partyType}
                    partyId={partyId}
                    refreshedAt={documents.dataUpdatedAt}
                    onOpen={open}
                  />
                </div>
              </details>
            )}
            <FolderList
              compact={wide}
              loaded={loaded}
              query={documents}
              types={types}
              current={opened}
              onOpen={open}
              onOrder={setOrder}
            />
            {wide &&
              (opened ? (
                <OpenedPiece
                  id={opened}
                  title={openedDocument ? openedDocument.documentType.label : "Document"}
                  access={access}
                  onPrevious={previous}
                  onNext={next}
                  onClose={close}
                />
              ) : (
                <NoOpenedPiece />
              ))}
          </div>
        </>
      )}
      {opened && !wide && tab === "documents" && (
        <DocumentDrawer
          id={opened}
          title={openedDocument ? openedDocument.documentType.label : "Document"}
          access={access}
          onClose={close}
        />
      )}
    </Page>
  );
}

function FolderList({
  compact,
  loaded,
  query,
  types,
  current,
  onOpen,
  onOrder,
}: {
  compact: boolean;
  loaded: LoadedFolder | undefined;
  query: ReturnType<typeof useFolderDocuments>["query"];
  types: ReturnType<typeof useTypeIndex>;
  current: string | null;
  onOpen: (id: string) => void;
  onOrder: (ids: string[]) => void;
}) {
  return (
    <section aria-label="Pièces du dossier" className="min-w-0">
      <QueryState
        query={{
          data: loaded,
          error: query.error,
          isPending: query.isPending,
          refetch: query.refetch,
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
                  Ce dossier contient plus de {String(folder.documents.length)} documents : seuls
                  les {String(folder.documents.length)} plus récents sont affichés. Les compteurs «
                  à renouveler » et « expirées » ne portent que sur ces documents. Pour retrouver
                  une pièce plus ancienne, utilisez la recherche globale.
                </Notice>
              )}
              <Pieces
                documents={folder.documents}
                types={types}
                current={current}
                compact={compact}
                onOpen={onOpen}
                onOrder={onOrder}
              />
            </>
          )
        }
      </QueryState>
    </section>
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
