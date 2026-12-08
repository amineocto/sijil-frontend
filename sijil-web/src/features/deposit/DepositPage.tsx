import { useMemo, useState } from "react";
import { useMutation, useQuery } from "@tanstack/react-query";
import { useSearchParams } from "react-router";
import { EmptyState, LoadingState } from "@sijil/ui-kit";
import { api, call, isApiError } from "@/shared/api";
import { sendFile } from "@/shared/deposit";
import { PARTY_OPTIONS } from "@/shared/labels";
import { fieldsOf, toMetadata } from "@/shared/metadata";
import { MetadataFields } from "@/shared/MetadataFields";
import { Page, Section } from "@/shared/ui/page";
import { QueryState } from "@/shared/QueryState";
import { canContribute, useSession } from "@/shared/session";
import type { Items, PartyType, TypeSummary, TypeVersion } from "@/shared/types";
import {
  Button,
  FileField,
  Notice,
  ProgressBar,
  SelectField,
  TextField,
  type Option,
} from "@/shared/ui";
import { FAMILY_LABELS, familyLabel } from "@/features/folder/folder";
import {
  at,
  fileProblem,
  formatLabel,
  idProblem,
  merged,
  metadataProblems,
  PARTY_ID,
  PARTY_ID_HINT,
  serverProblems,
} from "@/shared/validation";
import { queryKeys } from "@/shared/queryKeys";
import { useRefusedSubmit } from "@/shared/refusedSubmit";
import { Follow } from "@/features/deposit/ReceptionFollow";

/**
 * Écran « Dépôt » : type de document, métadonnées générées depuis son schéma, titulaire, fichier envoyé
 * directement vers la quarantaine avec progression, puis suivi du contrôle jusqu'à l'admission.
 */
export function DepositPage() {
  const session = useSession();
  const [code, setCode] = useState<string | null>(null);
  const types = useQuery({
    queryKey: queryKeys.publishedTypes,
    enabled: canContribute(session.data),
    queryFn: () => call(api.GET("/api/document-types")) as unknown as Promise<Items<TypeSummary>>,
  });

  if (session.isPending) return <LoadingState />;
  if (!canContribute(session.data)) {
    return (
      <Page title="Déposer un document">
        <EmptyState
          title="Dépôt réservé aux contributeurs"
          description="Votre profil ne permet pas de déposer de document."
        />
      </Page>
    );
  }
  return (
    <Page
      title="Déposer un document"
      subtitle="Le document passe en quarantaine (antivirus, format, empreinte), puis devient consultable."
      width="wide"
    >
      <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_20rem]">
        <div className="flex min-w-0 flex-col gap-5">
          <Section title="1 · Type de document">
            <QueryState query={types}>
              {({ items }) =>
                items.length === 0 ? (
                  <EmptyState
                    title="Aucun type de document disponible"
                    description="Le catalogue ne propose encore aucun type en vigueur : un type devient déposable une fois approuvé en revue."
                  />
                ) : (
                  <SelectField
                    label="Type de document"
                    required
                    placeholder="Choisir un type de document"
                    description="Les types sont regroupés par famille ; tapez les premières lettres pour aller plus vite."
                    options={typeOptions(items)}
                    value={code ?? ""}
                    onChange={(e) => {
                      setCode(e.currentTarget.value || null);
                    }}
                  />
                )
              }
            </QueryState>
          </Section>
          {code && <DepositForm key={code} code={code} />}
        </div>
        <aside className="flex flex-col gap-5 lg:sticky lg:top-20 lg:self-start">
          <Section title="Comment se passe un dépôt">
            <ol className="flex flex-col gap-3 text-sm text-gray-700">
              {[
                "Choisissez le type de document : il fixe les informations demandées.",
                "Renseignez ses informations et son titulaire.",
                "Envoyez le fichier : il part directement en quarantaine.",
                "Antivirus, format et empreinte sont contrôlés ; le document devient consultable dès son admission.",
              ].map((step, i) => (
                <li key={step} className="flex gap-3">
                  <span className="flex size-6 shrink-0 items-center justify-center rounded-full bg-orange-50 text-xs font-bold text-orange-700">
                    {i + 1}
                  </span>
                  <span>{step}</span>
                </li>
              ))}
            </ol>
          </Section>
        </aside>
      </div>
    </Page>
  );
}

function DepositForm({ code }: { code: string }) {
  const type = useQuery({
    queryKey: queryKeys.publishedType(code),
    queryFn: () =>
      call(
        api.GET("/api/document-types/{code}", { params: { path: { code } } }),
      ) as unknown as Promise<TypeVersion>,
  });
  return <QueryState query={type}>{(t) => <Form type={t} />}</QueryState>;
}

function Form({ type }: { type: TypeVersion }) {
  const fields = fieldsOf(type.definition.metadataSchema);
  const [values, setValues] = useState<Record<string, string>>({});
  // Titulaire prérempli depuis le dossier client (« Déposer pour ce client »).
  const [params] = useSearchParams();
  const [partyType, setPartyType] = useState<PartyType>(
    PARTY_OPTIONS.some((o) => o.value === params.get("partyType"))
      ? (params.get("partyType") as PartyType)
      : "CUSTOMER",
  );
  const [partyId, setPartyId] = useState(params.get("partie") ?? "");
  const [file, setFile] = useState<File | null>(null);
  const [progress, setProgress] = useState(0);
  const [checked, setChecked] = useState(false);
  // Une clé par intention (ce fichier) : un nouvel essai après une coupure ne crée pas de doublon ;
  // un autre fichier est une autre intention (AUD-20261120-339).
  const key = useMemo(() => (file ? crypto.randomUUID() : ""), [file]);
  const deposit = useMutation({
    mutationFn: async () => {
      if (!file) throw new Error("Choisissez un fichier.");
      const session = await sendFile(type, file, key, setProgress);
      return call(
        api.POST("/api/documents", {
          params: { header: { "Idempotency-Key": key } },
          body: {
            uploadSession: session,
            parties: [{ type: partyType, id: partyId.trim(), role: "HOLDER" }],
            metadata: toMetadata(fields, values),
          },
        }),
      ) as unknown as Promise<{ id: string }>;
    },
  });

  const formats = type.definition.formats ?? [];
  const maxSizeMb = type.definition.maxSizeMb ?? 50;
  const local = {
    ...metadataProblems(fields, values),
    ...at("parties/0/id", idProblem(partyId, PARTY_ID, { hint: PARTY_ID_HINT })),
    ...at("file", fileProblem(file, formats, maxSizeMb)),
  };
  const {
    container: formRef,
    refuse,
    summary: problemSummary,
  } = useRefusedSubmit(Object.keys(local).length);

  if (deposit.data) {
    return (
      <Section title="Suivi du dépôt">
        <Follow id={deposit.data.id} />
      </Section>
    );
  }
  const server = isApiError(deposit.error) ? serverProblems(deposit.error.errorsByField()) : {};
  const shownUnderAField = new Set(["file", "parties/0/id", ...fields.map((f) => f.name)]);
  const elsewhere = Object.entries(server).filter(([field]) => !shownUnderAField.has(field));
  const errors = checked ? merged(local, server) : server;
  const blocked = checked && Object.keys(local).length > 0;
  return (
    <form
      ref={formRef}
      aria-label="Dépôt"
      noValidate
      className="flex flex-col gap-5"
      onSubmit={(e) => {
        e.preventDefault();
        setChecked(true);
        if (Object.keys(local).length === 0) deposit.mutate();
        else refuse();
      }}
    >
      <Section title="2 · Informations">
        <MetadataFields fields={fields} values={values} errors={errors} onChange={setValues} />
      </Section>
      <Section title="3 · Titulaire">
        <div className="grid gap-4 md:grid-cols-2">
          <SelectField
            label="Partie"
            options={PARTY_OPTIONS}
            value={partyType}
            onChange={(e) => {
              setPartyType(e.currentTarget.value as PartyType);
            }}
          />
          <TextField
            label="Identifiant du titulaire"
            required
            error={errors["parties/0/id"]?.join(", ")}
            value={partyId}
            onChange={(e) => {
              setPartyId(e.currentTarget.value);
            }}
          />
        </div>
      </Section>
      <Section title="4 · Fichier">
        <FileField
          label="Fichier"
          description={`Formats : ${formats.map(formatLabel).join(", ")} ; ${String(maxSizeMb)} Mo au plus.`}
          required
          accept={formats.join(",")}
          onFile={setFile}
          error={errors["file"]?.join(", ")}
        />
        {deposit.isPending && (
          <div className="mt-4">
            <ProgressBar value={progress} label="Envoi du fichier" />
          </div>
        )}
      </Section>
      {problemSummary}
      {!blocked && deposit.error && (
        <Notice tone="danger" role="alert" title="Dépôt refusé">
          {deposit.error.message}
          {Object.keys(server).length > elsewhere.length && " Les champs concernés sont signalés."}
          {elsewhere.length > 0 && (
            <ul className="mt-1 list-disc ps-5">
              {elsewhere.map(([field, messages]) => (
                <li key={field}>
                  {OTHER_FIELD_LABELS[field] ?? field} : {messages.join(", ")}
                </li>
              ))}
            </ul>
          )}
        </Notice>
      )}
      <div className="flex justify-end">
        <Button type="submit" loading={deposit.isPending}>
          Déposer
        </Button>
      </div>
    </form>
  );
}

const OTHER_FIELD_LABELS: Record<string, string> = {
  documentType: "Type de document",
  channel: "Canal",
};

const FAMILY_ORDER = Object.keys(FAMILY_LABELS);

function familyRank(family: string | null | undefined): number {
  const rank = family ? FAMILY_ORDER.indexOf(family) : -1;
  return rank < 0 ? FAMILY_ORDER.length : rank;
}

function typeOptions(items: TypeSummary[]): Option[] {
  return [...items]
    .sort(
      (a, b) =>
        familyRank(a.family) - familyRank(b.family) ||
        (a.label ?? a.code).localeCompare(b.label ?? b.code, "fr", { sensitivity: "base" }),
    )
    .map((t) => ({
      value: t.code,
      label: t.label ?? t.code,
      group: t.family && FAMILY_LABELS[t.family] ? familyLabel(t.family) : "Autres",
    }));
}
