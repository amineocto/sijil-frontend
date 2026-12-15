import { useMemo, useState } from "react";
import { api, call } from "@/shared/api";
import type { PublishedType } from "@/shared/types";
import { putFile, sha256, UploadError } from "@/shared/upload";
import { CHANNEL_LABELS } from "@/shared/labels";

export async function sendFile(
  type: PublishedType,
  file: File,
  sessionKey: string,
  channel: string,
  onProgress: (percent: number) => void,
): Promise<string> {
  const session = await call(
    api.POST("/api/upload-sessions", {
      params: { header: { "Idempotency-Key": sessionKey } },
      body: {
        documentType: type.code,
        channel,
        mediaType: file.type,
        size: file.size,
        sha256: await sha256(file),
      },
    }),
  );
  if (!session.upload)
    throw new UploadError("Adresse d'envoi du fichier absente : recommencez le dépôt.");
  await putFile(session.upload.url, session.upload.headers, file, onProgress);
  return session.id;
}

export function useUploadKeys(file: File | null) {
  const document = useMemo(() => (file ? crypto.randomUUID() : ""), [file]);
  const [attempt, setAttempt] = useState(0);
  return {
    document,
    session: `${document}-session-${String(attempt)}`,
    renewSession: () => {
      setAttempt((n) => n + 1);
    },
  };
}

export function channelsOf(type: PublishedType): string[] {
  const declared = type.definition.origins?.channels ?? [];
  return declared.length > 0 ? declared : Object.keys(CHANNEL_LABELS);
}
