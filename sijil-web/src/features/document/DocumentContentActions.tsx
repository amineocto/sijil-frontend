import { useState } from "react";
import { useMutation } from "@tanstack/react-query";
import { api, call, isApiError } from "@/shared/api";
import { channelsOf, sendFile, useUploadKeys } from "@/shared/deposit";
import { UploadError } from "@/shared/upload";
import { fieldsOf, toMetadataPatch, toValues } from "@/shared/metadata";
import { MetadataFields } from "@/shared/MetadataFields";
import type { DocumentView } from "@/shared/types";
import {
  Button,
  CheckboxField,
  FileField,
  FormButtons,
  ProgressBar,
  TextAreaField,
} from "@/shared/ui";
import {
  at,
  fileProblem,
  merged,
  metadataProblems,
  REASON,
  serverProblems,
  textProblem,
} from "@/shared/validation";
import { useRefusedSubmit } from "@/shared/refusedSubmit";
import { useType } from "@/features/document/documentActionParts";
import { DOCUMENT_CHANGED, MutationError } from "@/shared/MutationError";
import { useIdempotencyKey } from "@/shared/idempotency";
import { isVipDomainMember, useSession } from "@/shared/session";

export function EditMetadata({
  document,
  etag,
  onDone,
  onCancel,
}: {
  document: DocumentView;
  etag: string;
  onDone: () => void;
  onCancel: () => void;
}) {
  const type = useType(document.documentType.code);
  const [values, setValues] = useState(() => toValues(document.metadata));
  const [reason, setReason] = useState("");
  const [vip, setVip] = useState(document.vip);
  const vipMember = isVipDomainMember(useSession().data);
  const fields = fieldsOf(type.data?.definition.metadataSchema);
  const [checked, setChecked] = useState(false);
  const local = {
    ...metadataProblems(fields, values),
    ...at("reason", textProblem(reason, { required: true, min: REASON.min, max: REASON.max })),
  };
  const {
    container: formRef,
    refuse,
    summary: problemSummary,
  } = useRefusedSubmit(Object.keys(local).length);
  const revision = {
    metadata: toMetadataPatch(fields, values),
    reason,
    ...(vip === document.vip ? {} : { vip }),
  };
  const idempotencyKey = useIdempotencyKey(revision);
  const save = useMutation({
    mutationFn: () =>
      call(
        api.POST("/api/documents/{id}/metadata-revisions", {
          params: {
            path: { id: document.id },
            header: { "If-Match": etag, "Idempotency-Key": idempotencyKey },
          },
          body: revision,
        }),
      ),
    onSuccess: onDone,
  });
  const server = isApiError(save.error) ? serverProblems(save.error.errorsByField()) : {};
  const errors = checked ? merged(local, server) : server;
  return (
    <form
      ref={formRef}
      aria-label="Modifier les métadonnées"
      noValidate
      onSubmit={(e) => {
        e.preventDefault();
        setChecked(true);
        if (!type.data) return;
        if (Object.keys(local).length === 0) save.mutate();
        else refuse();
      }}
    >
      <div className="flex max-w-xl flex-col gap-4">
        <MetadataFields fields={fields} values={values} errors={errors} onChange={setValues} />
        {vipMember && (
          <CheckboxField
            label="Document VIP"
            checked={vip}
            onChange={(e) => {
              setVip(e.currentTarget.checked);
            }}
          />
        )}
        <TextAreaField
          label="Motif de la modification"
          required
          maxLength={REASON.max}
          error={errors["reason"]?.join(", ")}
          value={reason}
          onChange={(e) => {
            setReason(e.currentTarget.value);
          }}
        />
        {problemSummary}
        <MutationError error={type.error} title="Formulaire indisponible" />
        <MutationError error={save.error} stale={DOCUMENT_CHANGED} />
        <FormButtons onCancel={onCancel}>
          <Button type="submit" loading={save.isPending} disabled={!type.data}>
            Enregistrer
          </Button>
        </FormButtons>
      </div>
    </form>
  );
}

export function NewVersion({
  document,
  etag,
  onDone,
  onCancel,
}: {
  document: DocumentView;
  etag: string;
  onDone: () => void;
  onCancel: () => void;
}) {
  const type = useType(document.documentType.code);
  const [file, setFile] = useState<File | null>(null);
  const [progress, setProgress] = useState(0);
  const keys = useUploadKeys(file);
  const [checked, setChecked] = useState(false);
  const formats = type.data?.definition.formats ?? [];
  const problem = fileProblem(file, formats, type.data?.definition.maxSizeMb ?? 50);
  const { container: formRef, refuse, summary: problemSummary } = useRefusedSubmit(problem ? 1 : 0);
  const send = useMutation({
    mutationFn: async () => {
      if (!file || !type.data) throw new Error("Choisissez un fichier.");
      const session = await sendFile(
        type.data,
        file,
        keys.session,
        channelsOf(type.data)[0] ?? "",
        setProgress,
      );
      return call(
        api.POST("/api/documents/{id}/versions", {
          params: {
            path: { id: document.id },
            header: { "If-Match": etag, "Idempotency-Key": keys.document },
          },
          body: { uploadSession: session },
        }),
      );
    },
    onSuccess: onDone,
    onError: (error) => {
      if (error instanceof UploadError) keys.renewSession();
    },
  });
  return (
    <form
      ref={formRef}
      aria-label="Nouvelle version"
      noValidate
      onSubmit={(e) => {
        e.preventDefault();
        setChecked(true);
        if (!problem) send.mutate();
        else refuse();
      }}
    >
      <div className="flex max-w-xl flex-col gap-4">
        <FileField
          label="Fichier de la nouvelle version"
          required
          accept={formats.join(",")}
          onFile={setFile}
          error={checked ? problem : undefined}
        />
        {send.isPending && <ProgressBar value={progress} label="Envoi du fichier" />}
        {problemSummary}
        <MutationError error={type.error} title="Formulaire indisponible" />
        <MutationError error={send.error} stale={DOCUMENT_CHANGED} />
        <FormButtons onCancel={onCancel}>
          <Button type="submit" loading={send.isPending} disabled={!type.data}>
            Envoyer
          </Button>
        </FormButtons>
      </div>
    </form>
  );
}
