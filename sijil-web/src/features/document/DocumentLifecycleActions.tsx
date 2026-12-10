import { useState } from "react";
import { useMutation } from "@tanstack/react-query";
import { api, call } from "@/shared/api";
import type { DocumentView } from "@/shared/types";
import { Button, FormButtons, Notice, TextAreaField } from "@/shared/ui";
import { REASON, textProblem } from "@/shared/validation";
import { useRefusedSubmit } from "@/shared/refusedSubmit";
import { DOCUMENT_CHANGED } from "@/features/document/documentActionParts";
import { MutationError } from "@/shared/MutationError";

export function Delete({
  document,
  etag,
  onDone,
  onCancel,
}: {
  document: DocumentView;
  etag: string;
  onDone: (revision: number) => void;
  onCancel: () => void;
}) {
  const [reason, setReason] = useState("");
  const [checked, setChecked] = useState(false);
  const reasonProblem = textProblem(reason, { required: true, min: REASON.min, max: REASON.max });
  const {
    container: formRef,
    refuse,
    summary: problemSummary,
  } = useRefusedSubmit(reasonProblem ? 1 : 0);
  const remove = useMutation({
    mutationFn: () =>
      call(
        api.DELETE("/api/documents/{id}", {
          params: { path: { id: document.id }, header: { "If-Match": etag } },
          body: { reason },
        }),
      ) as unknown as Promise<{ revision: number }>,
    onSuccess: (outcome) => {
      onDone(outcome.revision);
    },
  });
  return (
    <form
      ref={formRef}
      aria-label="Supprimer le document"
      noValidate
      onSubmit={(e) => {
        e.preventDefault();
        setChecked(true);
        if (!reasonProblem) remove.mutate();
        else refuse();
      }}
    >
      <div className="flex max-w-xl flex-col gap-4">
        <TextAreaField
          label="Motif de la suppression"
          description="Suppression logique : le document reste conservé et peut être restauré."
          required
          maxLength={REASON.max}
          error={checked ? reasonProblem : undefined}
          value={reason}
          onChange={(e) => {
            setReason(e.currentTarget.value);
          }}
        />
        {problemSummary}
        <MutationError error={remove.error} stale={DOCUMENT_CHANGED} />
        <FormButtons onCancel={onCancel}>
          <Button type="submit" variant="danger" loading={remove.isPending}>
            Confirmer la suppression
          </Button>
        </FormButtons>
      </div>
    </form>
  );
}

export function Restore({
  document,
  revision,
  onDone,
}: {
  document: DocumentView;
  revision: number;
  onDone: () => void;
}) {
  const [reason, setReason] = useState("");
  const [checked, setChecked] = useState(false);
  const reasonProblem = textProblem(reason, { required: true, min: REASON.min, max: REASON.max });
  const {
    container: formRef,
    refuse,
    summary: problemSummary,
  } = useRefusedSubmit(reasonProblem ? 1 : 0);
  const restore = useMutation({
    mutationFn: () =>
      call(
        api.POST("/api/documents/{id}/restorations", {
          params: { path: { id: document.id }, header: { "If-Match": `"v${String(revision)}"` } },
          body: { reason },
        }),
      ),
    onSuccess: onDone,
  });
  return (
    <form
      ref={formRef}
      aria-label="Restaurer le document"
      noValidate
      onSubmit={(e) => {
        e.preventDefault();
        setChecked(true);
        if (!reasonProblem) restore.mutate();
        else refuse();
      }}
    >
      <div className="flex max-w-xl flex-col gap-4">
        <Notice tone="warning" title="Document supprimé">
          Le document n&apos;est plus visible des lecteurs. Vous pouvez le restaurer.
        </Notice>
        <TextAreaField
          label="Motif de la restauration"
          required
          maxLength={REASON.max}
          error={checked ? reasonProblem : undefined}
          value={reason}
          onChange={(e) => {
            setReason(e.currentTarget.value);
          }}
        />
        {problemSummary}
        <MutationError error={restore.error} stale={DOCUMENT_CHANGED} />
        <div>
          <Button type="submit" loading={restore.isPending}>
            Restaurer
          </Button>
        </div>
      </div>
    </form>
  );
}
