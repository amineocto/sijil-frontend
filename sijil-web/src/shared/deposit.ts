import { api, call } from "@/shared/api";
import type { TypeVersion, UploadSession } from "@/shared/types";
import { putFile, sha256 } from "@/shared/upload";
import { CHANNEL_LABELS } from "@/shared/labels";

export async function sendFile(
  type: TypeVersion,
  file: File,
  key: string,
  channel: string,
  onProgress: (percent: number) => void,
): Promise<string> {
  const session = (await call(
    api.POST("/api/upload-sessions", {
      params: { header: { "Idempotency-Key": `${key}-session` } },
      body: {
        documentType: type.code,
        channel,
        mediaType: file.type,
        size: file.size,
        sha256: await sha256(file),
      },
    }),
  )) as unknown as UploadSession;
  await putFile(session.upload.url, session.upload.headers, file, onProgress);
  return session.id;
}

export function channelsOf(type: TypeVersion): string[] {
  const declared = type.definition.origins?.channels ?? [];
  return declared.length > 0 ? declared : Object.keys(CHANNEL_LABELS);
}
