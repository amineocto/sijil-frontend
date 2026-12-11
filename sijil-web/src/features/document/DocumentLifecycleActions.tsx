import { useState } from "react";
import { useMutation } from "@tanstack/react-query";
import { api, call } from "@/shared/api";
import type { DocumentView } from "@/shared/types";
import { Button, FormButtons, Notice, TextAreaField } from "@/shared/ui";
import { REASON, textProblem } from "@/shared/validation";
import { useRefusedSubmit } from "@/shared/refusedSubmit";
import { DOCUMENT_CHANGED, MutationError } from "@/shared/MutationError";
import { RestoreForm } from "@/shared/restoration";
import { useIdempotencyKey } from "@/shared/idempotency";

export function Delete({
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
  const [reason, setReason] = useState("");
  const [checked, setChecked] = useState(false);
  const reasonProblem = textProblem(reason, { required: true, min: REASON.min, max: REASON.max });
  const {
    container: formRef,
    refuse,
    summary: problemSummary,
  } = useRefusedSubmit(reasonProblem ? 1 : 0);
  const idempotencyKey = useIdempotencyKey(reason);
  const remove = useMutation({
    mutationFn: () =>
      call(
        api.POST("/api/documents/{id}/deletions", {
          params: {
            path: { id: document.id },
            header: { "If-Match": etag, "Idempotency-Key": idempotencyKey },
          },
          body: { reason },
        }),
      ),
    onSuccess: () => {
      onDone();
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

export function Restore({ document, onDone }: { document: DocumentView; onDone: () => void }) {
  return (
    <RestoreForm documentId={document.id} submitLabel="Restaurer" onDone={onDone}>
      <Notice tone="warning" title="Document supprimé">
        Le document n&apos;est plus visible des lecteurs. Vous pouvez le restaurer.
      </Notice>
    </RestoreForm>
  );
}
