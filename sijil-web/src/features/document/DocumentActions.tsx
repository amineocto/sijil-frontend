import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import type { DocumentView } from "@/shared/types";
import { Button, Heading } from "@/shared/ui";
import { EditMetadata, NewVersion } from "@/features/document/DocumentContentActions";
import { Delete, Restore } from "@/features/document/DocumentLifecycleActions";

type Mode = "none" | "metadata" | "version" | "delete";

/**
 * Actions d'un contributeur du parcours propriétaire : modifier les métadonnées, déposer une
 * nouvelle version, supprimer logiquement puis restaurer. Chaque écriture porte la révision lue
 * (`If-Match`) ; un conflit (412) invite à recharger.
 */
export function DocumentActions({ document, etag }: { document: DocumentView; etag: string }) {
  const [mode, setMode] = useState<Mode>("none");
  const [deleted, setDeleted] = useState<{ revision: number } | null>(null);
  const client = useQueryClient();
  const refresh = () => client.invalidateQueries({ queryKey: ["document", document.id] });

  if (deleted) {
    return (
      <Restore
        document={document}
        revision={deleted.revision}
        onDone={() => {
          setDeleted(null);
          void refresh();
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
            setMode("metadata");
          }}
        >
          Modifier les métadonnées
        </Button>
        <Button
          variant="secondary"
          onClick={() => {
            setMode("version");
          }}
        >
          Nouvelle version
        </Button>
      </div>
      {mode === "metadata" && (
        <EditMetadata
          document={document}
          etag={etag}
          onDone={() => {
            setMode("none");
            void refresh();
          }}
        />
      )}
      {mode === "version" && (
        <NewVersion
          document={document}
          etag={etag}
          onDone={() => {
            setMode("none");
            void refresh();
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
              setMode("delete");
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
          onDone={(revision) => {
            setMode("none");
            setDeleted({ revision });
          }}
        />
      )}
    </div>
  );
}
