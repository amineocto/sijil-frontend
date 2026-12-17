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
  const [initialType, setInitialType] = useState("");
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
  const size = compact ? "sm" : undefined;
  const openForm = (type: string) => {
    setInitialType(type);
    setChanging(true);
  };
  return (
    <div className="flex flex-col gap-3">
      <div
        role="group"
        aria-label="Décision sur le type"
        className={`flex flex-col rounded-md border border-amber-300 bg-amber-50 px-3 text-sm text-amber-900 ${compact ? "gap-1.5 py-1.5" : "gap-2 py-2"}`}
      >
        <p role="status">
          <strong>Type à vérifier</strong> :{" "}
          {compact
            ? shortVerdict(detected, detectedLabel)
            : verdict(document.documentType.label, detected, detectedLabel)}
        </p>
        <div className={BUTTON_ROW}>
          <Button
            variant="secondary"
            size={size}
            loading={confirm.isPending}
            onClick={() => {
              confirm.mutate();
            }}
          >
            {`Confirmer « ${document.documentType.label} »`}
          </Button>
          {detected && detectedLabel ? (
            <>
              <Button
                variant="secondary"
                size={size}
                onClick={() => {
                  openForm(detected);
                }}
              >
                {`Passer en « ${detectedLabel} »`}
              </Button>
              <Button
                variant="neutral"
                size={size}
                onClick={() => {
                  openForm("");
                }}
              >
                Autre type…
              </Button>
            </>
          ) : (
            <Button
              variant="secondary"
              size={size}
              onClick={() => {
                openForm("");
              }}
            >
              Changer de type
            </Button>
          )}
        </div>
      </div>
      <MutationError error={confirm.error} stale={DOCUMENT_CHANGED} />
      {changing && (
        <Panel>
          <ChangeTypeForm
            document={document}
            etag={etag}
            key={initialType}
            initialType={initialType}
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

function verdict(declared: string, detected?: string, detectedLabel?: string): string {
  if (!detected) return `aucun type reconnu dans ce contenu : rien ne confirme « ${declared} ».`;
  return detectedLabel
    ? `détecté « ${detectedLabel} », déclaré « ${declared} ».`
    : `un autre type de document que « ${declared} » a été détecté.`;
}

function shortVerdict(detected?: string, detectedLabel?: string): string {
  if (!detected) return "aucun type reconnu.";
  return detectedLabel ? `« ${detectedLabel} » détecté.` : "autre type détecté.";
}
