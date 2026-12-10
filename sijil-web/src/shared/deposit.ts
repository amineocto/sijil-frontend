import { api, call } from "@/shared/api";
import type { TypeVersion, UploadSession } from "@/shared/types";
import { putFile, sha256 } from "@/shared/upload";

export async function sendFile(
  type: TypeVersion,
  file: File,
  key: string,
  onProgress: (percent: number) => void,
): Promise<string> {
  const session = (await call(
    api.POST("/api/upload-sessions", {
      params: { header: { "Idempotency-Key": `${key}-session` } },
      body: {
        documentType: type.code,
        channel: type.definition.origins?.channels?.[0] ?? "BRANCH",
        mediaType: file.type,
        size: file.size,
        sha256: await sha256(file),
      },
    }),
  )) as unknown as UploadSession;
  await putFile(session.upload.url, session.upload.headers, file, onProgress);
  return session.id;
}
