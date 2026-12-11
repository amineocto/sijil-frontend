import { useEffect, useState, type ReactNode } from "react";
import { useMutation } from "@tanstack/react-query";
import { api, call, callWithETag } from "@/shared/api";
import { DOCUMENT_CHANGED, MutationError } from "@/shared/MutationError";
import { useRefusedSubmit } from "@/shared/refusedSubmit";
import { Button, FormButtons, TextAreaField } from "@/shared/ui";
import { REASON, textProblem } from "@/shared/validation";

export async function restoreDeletedDocument(id: string, reason: string): Promise<unknown> {
  const { etag } = await callWithETag(
    api.GET("/api/deleted-documents/{id}", { params: { path: { id } } }),
  );
  return call(
    api.POST("/api/documents/{id}/restorations", {
      params: { path: { id }, header: { "If-Match": etag } },
      body: { reason },
    }),
  );
}

export function RestoreForm({
  documentId,
  submitLabel,
  focusReasonOnOpen = false,
  onDone,
  onCancel,
  children,
}: {
  documentId: string;
  submitLabel: string;
  focusReasonOnOpen?: boolean;
  onDone: () => void;
  onCancel?: () => void;
  children?: ReactNode;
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
    mutationFn: () => restoreDeletedDocument(documentId, reason),
    onSuccess: onDone,
  });
  useEffect(() => {
    if (focusReasonOnOpen) formRef.current?.querySelector("textarea")?.focus();
  }, [focusReasonOnOpen, formRef]);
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
        {children}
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
        <FormButtons {...(onCancel ? { onCancel } : {})}>
          <Button type="submit" loading={restore.isPending}>
            {submitLabel}
          </Button>
        </FormButtons>
      </div>
    </form>
  );
}
