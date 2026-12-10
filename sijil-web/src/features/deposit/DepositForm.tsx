import { useMemo, useState } from "react";
import { useMutation, useQuery } from "@tanstack/react-query";
import { useSearchParams } from "react-router";
import { api, call, isApiError } from "@/shared/api";
import { channelsOf, sendFile } from "@/shared/deposit";
import { takeDraft, useDraftKeeper } from "@/shared/drafts";
import { CHANNEL_LABELS, PARTY_OPTIONS } from "@/shared/labels";
import { fieldsOf, toMetadata } from "@/shared/metadata";
import { MetadataFields } from "@/shared/MetadataFields";
import { MutationError } from "@/shared/MutationError";
import { Section } from "@/shared/ui/page";
import { QueryState } from "@/shared/QueryState";
import { queryKeys } from "@/shared/queryKeys";
import { useRefusedSubmit } from "@/shared/refusedSubmit";
import type { PartyType, TypeVersion } from "@/shared/types";
import { Button, FileField, ProgressBar, SelectField, TextField } from "@/shared/ui";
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
import { DepositOutcome } from "@/features/deposit/DepositOutcome";

interface Input {
  values: Record<string, string>;
  partyType: PartyType;
  partyId: string;
  channel: string;
}

const OTHER_FIELD_LABELS: Record<string, string> = {
  documentType: "Type de document",
};

export function DepositForm({ code }: { code: string }) {
  const type = useQuery({
    queryKey: queryKeys.publishedType(code),
    queryFn: () =>
      call(
        api.GET("/api/document-types/{code}", { params: { path: { code } } }),
      ) as unknown as Promise<TypeVersion>,
  });
  return <QueryState query={type}>{(t) => <Form type={t} />}</QueryState>;
}

function knownParty(value: unknown): value is PartyType {
  return PARTY_OPTIONS.some((o) => o.value === value);
}

function useInput(type: TypeVersion) {
  const [params] = useSearchParams();
  const channels = channelsOf(type);
  const [input, setInput] = useState<Input>(() => {
    const draft = takeDraft(`depot:${type.code}`) as Partial<Input> | undefined;
    const asked = params.get("partyType");
    return {
      values: draft?.values ?? {},
      partyType: knownParty(draft?.partyType)
        ? draft.partyType
        : knownParty(asked)
          ? asked
          : "CUSTOMER",
      partyId: draft?.partyId ?? params.get("partie") ?? "",
      channel: channels.includes(draft?.channel ?? "")
        ? (draft?.channel ?? "")
        : (channels[0] ?? ""),
    };
  });
  useDraftKeeper(`depot:${type.code}`, () => input);
  const change = (patch: Partial<Input>) => {
    setInput((current) => ({ ...current, ...patch }));
  };
  return { input, change, channels };
}

function Form({ type }: { type: TypeVersion }) {
  const fields = fieldsOf(type.definition.metadataSchema);
  const { input, change, channels } = useInput(type);
  const [file, setFile] = useState<File | null>(null);
  const [progress, setProgress] = useState(0);
  const [checked, setChecked] = useState(false);
  const key = useMemo(() => (file ? crypto.randomUUID() : ""), [file]);
  const deposit = useMutation({
    mutationFn: async () => {
      if (!file) throw new Error("Choisissez un fichier.");
      const session = await sendFile(type, file, key, input.channel, setProgress);
      return call(
        api.POST("/api/documents", {
          params: { header: { "Idempotency-Key": key } },
          body: {
            uploadSession: session,
            parties: [{ type: input.partyType, id: input.partyId.trim(), role: "HOLDER" }],
            metadata: toMetadata(fields, input.values),
          },
        }),
      ) as unknown as Promise<{ id: string }>;
    },
  });

  const formats = type.definition.formats ?? [];
  const maxSizeMb = type.definition.maxSizeMb ?? 50;
  const local = {
    ...metadataProblems(fields, input.values),
    ...at("parties/0/id", idProblem(input.partyId, PARTY_ID, { hint: PARTY_ID_HINT })),
    ...at("file", fileProblem(file, formats, maxSizeMb)),
  };
  const {
    container: formRef,
    refuse,
    summary: problemSummary,
  } = useRefusedSubmit(Object.keys(local).length);

  if (deposit.data) {
    return (
      <DepositOutcome
        id={deposit.data.id}
        holder={{ type: input.partyType, id: input.partyId.trim() }}
        onResume={() => {
          setFile(null);
          deposit.reset();
        }}
      />
    );
  }
  const server = isApiError(deposit.error) ? serverProblems(deposit.error.errorsByField()) : {};
  const shownUnderAField = new Set([
    "file",
    "parties/0/id",
    "channel",
    ...fields.map((f) => f.name),
  ]);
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
        <MetadataFields
          fields={fields}
          values={input.values}
          errors={errors}
          onChange={(values) => {
            change({ values });
          }}
        />
      </Section>
      <Section title="3 · Titulaire">
        <div className="grid gap-4 md:grid-cols-2">
          <SelectField
            label="Partie"
            options={PARTY_OPTIONS}
            value={input.partyType}
            onChange={(e) => {
              change({ partyType: e.currentTarget.value as PartyType });
            }}
          />
          <TextField
            label="Identifiant du titulaire"
            required
            error={errors["parties/0/id"]?.join(", ")}
            value={input.partyId}
            onChange={(e) => {
              change({ partyId: e.currentTarget.value });
            }}
          />
        </div>
      </Section>
      <Section title="4 · Fichier">
        <div className="flex flex-col gap-4">
          {channels.length > 1 && (
            <SelectField
              label="Canal de réception"
              options={channels.map((c) => ({ value: c, label: CHANNEL_LABELS[c] ?? c }))}
              value={input.channel}
              error={errors["channel"]?.join(", ")}
              onChange={(e) => {
                change({ channel: e.currentTarget.value });
              }}
            />
          )}
          <FileField
            label="Fichier"
            description={`Formats : ${formats.map(formatLabel).join(", ")} ; ${String(maxSizeMb)} Mo au plus.`}
            required
            accept={formats.join(",")}
            onFile={setFile}
            error={errors["file"]?.join(", ")}
          />
        </div>
        {deposit.isPending && (
          <div className="mt-4">
            <ProgressBar value={progress} label="Envoi du fichier" />
          </div>
        )}
      </Section>
      {problemSummary}
      {!blocked && (
        <MutationError error={deposit.error} title="Dépôt refusé">
          {Object.keys(server).length > elsewhere.length && (
            <span>Les champs concernés sont signalés.</span>
          )}
          {elsewhere.length > 0 && (
            <ul className="list-disc ps-5">
              {elsewhere.map(([field, messages]) => (
                <li key={field}>
                  {OTHER_FIELD_LABELS[field] ?? "Autre information"} : {messages.join(", ")}
                </li>
              ))}
            </ul>
          )}
        </MutationError>
      )}
      <div className="flex flex-wrap gap-3">
        <Button type="submit" loading={deposit.isPending}>
          Déposer
        </Button>
      </div>
    </form>
  );
}
