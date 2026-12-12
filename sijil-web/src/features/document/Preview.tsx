import { useEffect, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { ErrorState, LoadingState } from "@/shared/ui/states";
import { networkError } from "@/shared/http/ApiError";
import { accessHeaders, type Access } from "@/shared/access";
import type { DocumentView } from "@/shared/types";
import { Button, Muted } from "@/shared/ui";
import { recognisedContent } from "@/features/document/previewContent";

const PICTURES = ["image/png", "image/jpeg"];
const VIEWABLE = ["application/pdf", ...PICTURES];
const EXTENSIONS: Record<string, string> = {
  "application/pdf": "pdf",
  "image/png": "png",
  "image/jpeg": "jpg",
  "image/tiff": "tif",
};
const UNSAFE_IN_FILE_NAMES = /[\\/:*?"<>|]+/g;

export function savedFileName(label: string, document: DocumentView): string {
  const extension = EXTENSIONS[document.content.mediaType];
  const name = `${label.replace(UNSAFE_IN_FILE_NAMES, " ").trim()}-${document.createdAt.slice(0, 10)}`;
  return extension ? `${name}.${extension}` : name;
}

class PreviewError extends Error {
  constructor(readonly status: number) {
    super("aperçu indisponible");
  }
}

interface Content {
  url: string;
  type: string;
}

async function fetchPreview(
  document: DocumentView,
  access: Access,
  signal: AbortSignal,
): Promise<Content> {
  let response: Response;
  try {
    response = await globalThis.fetch(
      `${globalThis.location.origin}/api/documents/${document.id}/preview`,
      { credentials: "same-origin", headers: accessHeaders(access), signal },
    );
  } catch (error) {
    if (signal.aborted) throw error;
    throw new PreviewError(0);
  }
  if (!response.ok) throw new PreviewError(response.status);
  const blob = await recognisedContent(await response.blob());
  signal.throwIfAborted();
  return { url: URL.createObjectURL(blob), type: blob.type };
}

export function Preview({
  document,
  access,
  label,
}: {
  document: DocumentView;
  access: Access;
  label: string;
}) {
  const viewable = VIEWABLE.includes(document.content.mediaType);
  const [requested, setRequested] = useState(false);
  const preview = useQuery({
    queryKey: ["preview", document.id, access],
    queryFn: ({ signal }) => fetchPreview(document, access, signal),
    enabled: viewable || requested,
    retry: false,
    gcTime: 0,
    staleTime: Infinity,
  });
  const url = preview.data?.url;
  useEffect(
    () => () => {
      if (url) URL.revokeObjectURL(url);
    },
    [url],
  );

  if (preview.isFetching) return <LoadingState />;
  if (preview.error) {
    const error =
      preview.error instanceof PreviewError && preview.error.status === 0
        ? networkError()
        : { message: "L'aperçu n'est pas disponible.", correlationId: undefined };
    return <ErrorState error={error} onRetry={() => void preview.refetch()} />;
  }
  if (preview.data) {
    const { type } = preview.data;
    if (PICTURES.includes(type)) {
      return (
        <img
          src={preview.data.url}
          alt={`Aperçu du document ${document.documentTypeRef.label}`}
          className="max-w-3xl rounded-lg border border-gray-200"
        />
      );
    }
    return type === "application/pdf" ? (
      <iframe
        src={preview.data.url}
        title={`Aperçu du document ${document.documentTypeRef.label}`}
        className="h-[70vh] w-full rounded-lg border border-gray-200"
      />
    ) : (
      <a
        href={preview.data.url}
        download={savedFileName(label, document)}
        className="font-medium text-orange-700 underline-offset-2 hover:underline"
      >
        Enregistrer le fichier
      </a>
    );
  }
  return (
    <div className="flex flex-col items-start gap-3">
      <Muted>Ce format ne s&apos;affiche pas : il sera téléchargé.</Muted>
      <Button
        variant="secondary"
        onClick={() => {
          setRequested(true);
        }}
      >
        Télécharger
      </Button>
    </div>
  );
}
