import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useParams } from "react-router";
import { LoadingState } from "@/shared/ui/states";
import { AccessFields, accessProblem } from "@/shared/AccessFields";
import { accessHeaders, type Access } from "@/shared/access";
import { api, callWithETag, isApiError } from "@/shared/api";
import { displayValue } from "@/shared/metadata";
import { SENSITIVITY_LABELS, statusLabel } from "@/shared/labels";
import { documentReference } from "@/shared/reference";
import { QueryState } from "@/shared/QueryState";
import { canContribute, useSession } from "@/shared/session";
import type { DocumentView } from "@/shared/types";
import { DocumentActions } from "@/features/document/DocumentActions";
import {
  DocumentParties,
  DocumentRecord,
  holderOf,
  PartyLink,
} from "@/features/document/DocumentFacts";
import { typeLabel } from "@/features/folder/folder";
import { useTypeIndex } from "@/features/folder/typeIndex";
import { DocumentHistory } from "@/features/document/DocumentHistory";
import { useMetadataLabel } from "@/features/document/metadataLabels";
import { Preview } from "@/features/document/Preview";
import { Button, Heading, Notice, Panel, Table, Tabs, Tag, Td, TextLink, Th } from "@/shared/ui";
import { Page, Section } from "@/shared/ui/page";
import { CodeIcon, LIFECYCLE_ICONS, SENSITIVITY_ICONS } from "@/shared/ui/icons";
import { useRefusedSubmit } from "@/shared/refusedSubmit";

export function DocumentPage() {
  const { id = "" } = useParams();
  return <DocumentSheet id={id} frame="page" />;
}

export function DocumentSheet({
  id,
  title,
  frame = "drawer",
}: {
  id: string;
  title?: string;
  frame?: "page" | "drawer";
}) {
  const [access, setAccess] = useState<Access>({});
  const [draft, setDraft] = useState<Access>({});
  const [accessChecked, setAccessChecked] = useState(false);
  const {
    container: formRef,
    refuse,
    summary: problemSummary,
  } = useRefusedSubmit(accessProblem(draft) ? 1 : 0);
  const document = useQuery({
    queryKey: ["document", id, access],
    queryFn: () =>
      callWithETag(
        api.GET("/api/documents/{id}", {
          params: { path: { id }, header: accessHeaders(access) },
        }),
      ) as unknown as Promise<{ data: DocumentView; etag: string }>,
  });

  const refused = isApiError(document.error) ? document.error : undefined;
  const reasonWasGiven = Object.keys(accessHeaders(access)).length > 0;
  if (refused?.status === 404 && reasonWasGiven) {
    const notFound = (
      <Notice tone="danger" title="Document introuvable, ou motif refusé" role="alert">
        <p>
          Ce document n&apos;existe pas, a été supprimé, ou le motif saisi ne permet pas de le
          consulter.
        </p>
        {refused.correlationId && <p>Référence de l&apos;incident : {refused.correlationId}</p>}
        {frame === "page" && <TextLink to="/">Retour à l&apos;accueil</TextLink>}
      </Notice>
    );
    return frame === "page" ? (
      <Page title={title ?? "Document"} width="narrow">
        {notFound}
      </Page>
    ) : (
      notFound
    );
  }
  if (refused && [403, 404].includes(refused.status)) {
    const form = (
      <div className="flex max-w-3xl flex-col gap-4">
        <Notice tone="warning" title="Accès à justifier">
          Ce document appartient à un autre parcours, ou il est restreint : indiquez pourquoi vous
          le consultez. Votre réponse est enregistrée.
        </Notice>
        <Panel>
          <form
            ref={formRef}
            aria-label="Motif d'accès"
            className="flex flex-col gap-4"
            noValidate
            onSubmit={(event) => {
              event.preventDefault();
              setAccessChecked(true);
              if (!accessProblem(draft)) setAccess(draft);
              else refuse();
            }}
          >
            <AccessFields
              value={draft}
              onChange={setDraft}
              error={accessChecked ? accessProblem(draft) : undefined}
            />
            {problemSummary}
            <div>
              <Button type="submit">Consulter avec ce motif</Button>
            </div>
          </form>
        </Panel>
      </div>
    );
    return frame === "page" ? (
      <Page title={title ?? "Document"} width="narrow">
        {form}
      </Page>
    ) : (
      <div className="flex flex-col gap-4">
        <Heading>{title ?? "Document"}</Heading>
        {form}
      </div>
    );
  }
  return (
    <QueryState query={document}>
      {({ data, etag }) => (
        <Sheet document={data} etag={etag} access={access} title={title} frame={frame} />
      )}
    </QueryState>
  );
}

function Sheet({
  document,
  etag,
  access,
  title,
  frame,
}: {
  document: DocumentView;
  etag: string;
  access: Access;
  title: string | undefined;
  frame: "page" | "drawer";
}) {
  const session = useSession();
  const types = useTypeIndex();
  const metadataLabel = useMetadataLabel(document.documentType);
  if (session.isPending) return <LoadingState />;
  const heading = title ?? typeLabel(document.documentType, types);
  const number = documentReference(document.metadata);
  const version = `version ${String(document.currentVersion)}`;
  const tags = (
    <>
      <span className="text-sm text-gray-700">
        {number ? `${number} · ${version}` : `Version ${String(document.currentVersion)}`}
      </span>
      <Tag variant="info">
        <CodeIcon icons={LIFECYCLE_ICONS} code={document.status} />
        {statusLabel(document.status)}
      </Tag>
      <Tag>
        <CodeIcon icons={SENSITIVITY_ICONS} code={document.sensitivity} />
        {SENSITIVITY_LABELS[document.sensitivity]}
      </Tag>
      {document.sharedInPortfolio && (
        <Tag variant="success">Partagé dans le portefeuille client</Tag>
      )}
    </>
  );
  const body = (
    <>
      {document.verification && (
        <Notice tone="warning" title="Type à vérifier" role="status">
          {document.verification.detectedType
            ? `Les traitements ont détecté un document de type ${document.verification.detectedType}, et non ${document.documentType}.`
            : `Les traitements n'ont reconnu aucun type de document dans ce contenu : rien ne confirme qu'il s'agit d'un document de type ${document.documentType}.`}{" "}
          Le parcours doit vérifier le type, et le corriger s&apos;il le faut.
        </Notice>
      )}
      <div className="grid gap-5 xl:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)]">
        <section className="min-w-0 self-start rounded-xl border border-gray-200 bg-white p-6 shadow-xs">
          <Tabs
            label="Contenu du document"
            keepMounted
            tabs={[
              {
                id: "apercu",
                label: "Aperçu",
                content: <Preview document={document} access={access} label={heading} />,
              },
              {
                id: "historique",
                label: "Versions et historique",
                content: <DocumentHistory id={document.id} access={access} />,
              },
            ]}
          />
        </section>
        <div className="flex min-w-0 flex-col gap-5">
          <Section title="Informations" flush>
            <Table bare aria-label="Métadonnées" className="[&_tr:last-child>*]:border-b-0">
              <tbody>
                {Object.entries(document.metadata).map(([name, value]) => (
                  <tr key={name}>
                    <Th scope="row" className="w-2/5 bg-white font-medium text-gray-600">
                      {metadataLabel(name)}
                    </Th>
                    <Td>{displayValue(value)}</Td>
                  </tr>
                ))}
              </tbody>
            </Table>
          </Section>
          <DocumentParties document={document} />
          <DocumentRecord document={document} />
          {canContribute(session.data, document.domain) && (
            <section className="rounded-xl border border-gray-200 bg-white p-6 shadow-xs">
              <DocumentActions document={document} etag={etag} />
            </section>
          )}
        </div>
      </div>
    </>
  );
  if (frame === "page") {
    const holder = holderOf(document);
    return (
      <Page
        title={heading}
        subtitle={tags}
        breadcrumb={
          holder && (
            <>
              <PartyLink party={holder} />
              <span aria-hidden="true">›</span>
              <span aria-current="page">{heading}</span>
            </>
          )
        }
      >
        {body}
      </Page>
    );
  }
  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-col gap-2">
        <Heading>{heading}</Heading>
        <div className="flex flex-wrap gap-2">{tags}</div>
      </div>
      {body}
    </div>
  );
}
