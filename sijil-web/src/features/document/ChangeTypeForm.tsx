import { useState } from "react";
import { useMutation, useQuery } from "@tanstack/react-query";
import { api, call, isApiError } from "@/shared/api";
import { fieldsOf, toMetadata, toValues } from "@/shared/metadata";
import { documentReference } from "@/shared/reference";
import { MetadataFields } from "@/shared/MetadataFields";
import { DOCUMENT_CHANGED, MutationError } from "@/shared/MutationError";
import { useRefusedSubmit } from "@/shared/refusedSubmit";
import { publishedTypeQuery, usePublishedTypes } from "@/shared/typeQueries";
import type { DocumentView } from "@/shared/types";
import { Button, FormButtons, SelectField, TextAreaField } from "@/shared/ui";
import {
  at,
  merged,
  metadataProblems,
  REASON,
  serverProblems,
  textProblem,
} from "@/shared/validation";

export function ChangeTypeForm({
  document,
  etag,
  initialType,
  onDone,
  onCancel,
}: {
  document: DocumentView;
  etag: string;
  initialType: string;
  onDone: () => void;
  onCancel: () => void;
}) {
  const [target, setTarget] = useState(initialType);
  const [reason, setReason] = useState("");
  const [values, setValues] = useState(() => toValues(document.metadata));
  const [checked, setChecked] = useState(false);
  const types = usePublishedTypes();
  const type = useQuery({ ...publishedTypeQuery(target), enabled: target !== "" });
  const fields = fieldsOf(type.data?.definition.metadataSchema);
  const options = (types.data ?? [])
    .filter((t) => t.code !== document.documentType.code)
    .map((t) => ({ value: t.code, label: t.label ?? t.code }));
  const local = {
    ...at("documentType", target ? undefined : "Obligatoire"),
    ...metadataProblems(fields, values),
    ...at("reason", textProblem(reason, { required: true, min: REASON.min, max: REASON.max })),
  };
  const { container, refuse, summary } = useRefusedSubmit(Object.keys(local).length);
  const change = useMutation({
    mutationFn: () =>
      call(
        api.POST("/api/documents/{id}/type-changes", {
          params: { path: { id: document.id }, header: { "If-Match": etag } },
          body: { documentType: target, reason, metadata: toMetadata(fields, values) },
        }),
      ),
    onSuccess: onDone,
  });
  const server = isApiError(change.error) ? serverProblems(change.error.errorsByField()) : {};
  const errors = checked ? merged(local, server) : server;
  const shown = new Set(["documentType", "reason", ...fields.map((f) => f.name)]);
  const elsewhere = Object.entries(server).filter(([field]) => !shown.has(field));
  return (
    <form
      ref={container}
      aria-label="Changer le type"
      noValidate
      onSubmit={(e) => {
        e.preventDefault();
        setChecked(true);
        if (Object.keys(local).length === 0 && type.data) change.mutate();
        else refuse();
      }}
    >
      <div className="flex max-w-xl flex-col gap-4">
        <p className="text-sm text-gray-700">{pieceOf(document)}</p>
        <SelectField
          label="Nouveau type"
          required
          placeholder="Choisir un type"
          options={options}
          value={target}
          error={errors["documentType"]?.join(", ")}
          onChange={(e) => {
            setTarget(e.currentTarget.value);
          }}
        />
        {type.data && (
          <MetadataFields fields={fields} values={values} errors={errors} onChange={setValues} />
        )}
        <TextAreaField
          label="Motif du changement"
          required
          maxLength={REASON.max}
          error={errors["reason"]?.join(", ")}
          value={reason}
          onChange={(e) => {
            setReason(e.currentTarget.value);
          }}
        />
        {summary}
        <MutationError error={types.error} title="Liste des types indisponible" />
        <MutationError error={change.error} stale={DOCUMENT_CHANGED}>
          {elsewhere.length > 0 && (
            <ul className="list-disc ps-5">
              {elsewhere.flatMap(([field, messages]) =>
                messages.map((message) => <li key={`${field}-${message}`}>{message}</li>),
              )}
            </ul>
          )}
        </MutationError>
        <FormButtons onCancel={onCancel}>
          <Button type="submit" loading={change.isPending}>
            Changer le type
          </Button>
        </FormButtons>
      </div>
    </form>
  );
}

function pieceOf(document: DocumentView): string {
  const number = documentReference(document.metadata);
  return number ? `${document.documentType.label} · ${number}` : document.documentType.label;
}
