import { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { api, call, isApiError } from "@/shared/api";
import { useIdempotencyKey } from "@/shared/idempotency";
import { DOCUMENT_CHANGED, MutationError } from "@/shared/MutationError";
import { useRefusedSubmit } from "@/shared/refusedSubmit";
import type { DocumentView } from "@/shared/types";
import { Button, CheckboxField, FormButtons, Heading, Notice, TextAreaField } from "@/shared/ui";
import { at, merged, REASON, serverProblems, textProblem } from "@/shared/validation";

export function VipMarkerAction({ document, etag }: { document: DocumentView; etag: string }) {
  const [open, setOpen] = useState(false);
  const [saved, setSaved] = useState(false);
  const client = useQueryClient();
  return (
    <div className="flex flex-col gap-4">
      <Heading level={3}>Parcours VIP</Heading>
      <p className="text-sm text-gray-600">
        Ce document appartient à un autre parcours : vous pouvez seulement changer son marqueur VIP.
      </p>
      {!open && (
        <div>
          <Button
            variant="secondary"
            onClick={() => {
              setSaved(false);
              setOpen(true);
            }}
          >
            Changer le marqueur VIP
          </Button>
        </div>
      )}
      {saved && (
        <Notice tone="success" role="status">
          Marqueur VIP enregistré.
        </Notice>
      )}
      {open && (
        <VipMarkerForm
          document={document}
          etag={etag}
          onCancel={() => {
            setOpen(false);
          }}
          onDone={() => {
            setOpen(false);
            setSaved(true);
            void client.invalidateQueries({ queryKey: ["document", document.id] });
            void client.invalidateQueries({ queryKey: ["folder"] });
          }}
        />
      )}
    </div>
  );
}

function VipMarkerForm({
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
  const [vip, setVip] = useState(document.vip);
  const [reason, setReason] = useState("");
  const [checked, setChecked] = useState(false);
  const local = at(
    "reason",
    textProblem(reason, { required: true, min: REASON.min, max: REASON.max }),
  );
  const { container, refuse, summary } = useRefusedSubmit(Object.keys(local).length);
  const revision = { metadata: {}, vip, reason };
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
      ref={container}
      aria-label="Changer le marqueur VIP"
      noValidate
      onSubmit={(e) => {
        e.preventDefault();
        setChecked(true);
        if (Object.keys(local).length === 0) save.mutate();
        else refuse();
      }}
    >
      <div className="flex max-w-xl flex-col gap-4">
        <CheckboxField
          label="Document VIP"
          checked={vip}
          onChange={(e) => {
            setVip(e.currentTarget.checked);
          }}
        />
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
        <MutationError error={save.error} stale={DOCUMENT_CHANGED} />
        <FormButtons onCancel={onCancel}>
          <Button type="submit" loading={save.isPending}>
            Enregistrer
          </Button>
        </FormButtons>
      </div>
    </form>
  );
}
