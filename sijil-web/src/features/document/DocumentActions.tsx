import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import type { DocumentView } from "@/shared/types";
import { Button, Heading, Notice } from "@/shared/ui";
import { EditMetadata, NewVersion } from "@/features/document/DocumentContentActions";
import { Delete, Restore } from "@/features/document/DocumentLifecycleActions";

type Mode = "none" | "metadata" | "version" | "delete";

export function DocumentActions({ document, etag }: { document: DocumentView; etag: string }) {
  const [mode, setMode] = useState<Mode>("none");
  const [deleted, setDeleted] = useState<{ revision: number } | null>(null);
  const [success, setSuccess] = useState("");
  const client = useQueryClient();
  const refresh = () =>
    Promise.all([
      client.invalidateQueries({ queryKey: ["document", document.id] }),
      client.invalidateQueries({ queryKey: ["folder"] }),
    ]);
  const open = (next: Mode) => {
    setSuccess("");
    setMode(next);
  };
  const close = () => {
    setMode("none");
  };
  const finish = (message: string) => {
    setMode("none");
    setSuccess(message);
    void refresh();
  };

  if (deleted) {
    return (
      <Restore
        document={document}
        revision={deleted.revision}
        onDone={() => {
          setDeleted(null);
          finish("Document restauré.");
        }}
      />
    );
  }
  return (
    <div className="flex flex-col gap-4">
      <Heading level={3}>Actions</Heading>
      <div role="group" aria-label="Modifier le document" className="flex flex-wrap gap-3">
        <Button
          variant="secondary"
          onClick={() => {
            open("metadata");
          }}
        >
          Modifier les métadonnées
        </Button>
        <Button
          variant="secondary"
          onClick={() => {
            open("version");
          }}
        >
          Nouvelle version
        </Button>
      </div>
      {success && (
        <Notice tone="success" role="status">
          {success}
        </Notice>
      )}
      {mode === "metadata" && (
        <EditMetadata
          document={document}
          etag={etag}
          onCancel={close}
          onDone={() => {
            finish("Métadonnées enregistrées.");
          }}
        />
      )}
      {mode === "version" && (
        <NewVersion
          document={document}
          etag={etag}
          onCancel={close}
          onDone={() => {
            finish("Nouvelle version enregistrée.");
          }}
        />
      )}
      {mode !== "delete" && (
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-gray-100 pt-4">
          <p className="text-sm text-gray-600">
            Suppression logique, avec un motif : le document reste restaurable.
          </p>
          <Button
            variant="ghost"
            classes={{ button: "text-red-700 border-red-300 hover:bg-red-50" }}
            onClick={() => {
              open("delete");
            }}
          >
            Supprimer
          </Button>
        </div>
      )}
      {mode === "delete" && (
        <Delete
          document={document}
          etag={etag}
          onCancel={close}
          onDone={(revision) => {
            setMode("none");
            setDeleted({ revision });
          }}
        />
      )}
    </div>
  );
}
