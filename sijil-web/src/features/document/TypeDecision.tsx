import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api, call } from "@/shared/api";
import { useIdempotencyKey } from "@/shared/idempotency";
import { DOCUMENT_CHANGED, MutationError } from "@/shared/MutationError";
import { publishedTypeQuery } from "@/shared/typeQueries";
import type { DocumentView } from "@/shared/types";
import { Button, Notice, Panel } from "@/shared/ui";
import { BUTTON_ROW } from "@/shared/ui/focus";
import { ChangeTypeForm } from "@/features/document/ChangeTypeForm";

export function TypeDecision({
  document,
  etag,
  compact,
}: {
  document: DocumentView;
  etag: string;
  compact: boolean;
}) {
  const [changing, setChanging] = useState(false);
  const [success, setSuccess] = useState("");
  const client = useQueryClient();
  const detected = document.verification?.detectedType;
  const detectedLabel = (
    useQuery({ ...publishedTypeQuery(detected ?? ""), enabled: Boolean(detected) }).data
      ?.definition as { labels?: { fr?: string } } | undefined
  )?.labels?.fr;
  const key = useIdempotencyKey({ confirm: document.id, etag });
  const finish = (message: string) => {
    setChanging(false);
    setSuccess(message);
    void Promise.all([
      client.invalidateQueries({ queryKey: ["document", document.id] }),
      client.invalidateQueries({ queryKey: ["folder"] }),
    ]);
  };
  const confirm = useMutation({
    mutationFn: () =>
      call(
        api.POST("/api/documents/{id}/type-confirmations", {
          params: {
            path: { id: document.id },
            header: { "If-Match": etag, "Idempotency-Key": key },
          },
        }),
      ),
    onSuccess: () => {
      finish("Type confirmé : l'alerte est levée.");
    },
  });
  if (success) {
    return (
      <Notice tone="success" role="status">
        {success}
      </Notice>
    );
  }
  if (!document.verification) return null;
  return (
    <div className="flex flex-col gap-3">
      <div role="group" aria-label="Décision sur le type" className={BUTTON_ROW}>
        <Button
          size={compact ? "sm" : undefined}
          loading={confirm.isPending}
          onClick={() => {
            confirm.mutate();
          }}
        >
          {`Confirmer « ${document.documentType.label} »`}
        </Button>
        <Button
          variant="secondary"
          size={compact ? "sm" : undefined}
          onClick={() => {
            setChanging(true);
          }}
        >
          {detected && detectedLabel ? `Passer en « ${detectedLabel} »` : "Changer de type"}
        </Button>
      </div>
      <MutationError error={confirm.error} stale={DOCUMENT_CHANGED} />
      {changing && (
        <Panel>
          <ChangeTypeForm
            document={document}
            etag={etag}
            initialType={detectedLabel ? (detected ?? "") : ""}
            onCancel={() => {
              setChanging(false);
            }}
            onDone={() => {
              finish("Type changé.");
            }}
          />
        </Panel>
      )}
    </div>
  );
}
