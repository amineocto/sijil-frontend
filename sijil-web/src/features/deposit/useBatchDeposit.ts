import { useRef, useState } from "react";
import { api, call, isApiError } from "@/shared/api";
import { sendFile } from "@/shared/deposit";
import { mutationMessage } from "@/shared/MutationError";
import { fieldsOf, toMetadata } from "@/shared/metadata";
import { isVipDomainMember, useSession } from "@/shared/session";
import type { PublishedType } from "@/shared/types";
import { UploadError } from "@/shared/upload";
import { serverProblems } from "@/shared/validation";
import type { Holder, Piece, PieceStatus } from "@/features/deposit/batch";

export interface Outcome {
  id: string;
  status: PieceStatus;
}

const NO_PROGRESS = () => undefined;

export function useBatchDeposit(
  holder: Holder,
  update: (id: string, patch: Partial<Piece>) => void,
) {
  const vipMember = isVipDomainMember(useSession().data);
  const attempts = useRef(new Map<string, number>());
  const [pending, setPending] = useState(false);

  const refuse = (piece: Piece, error: unknown): PieceStatus => {
    if (error instanceof UploadError) {
      attempts.current.set(piece.id, (attempts.current.get(piece.id) ?? 0) + 1);
    }
    if (isApiError(error) && error.fieldErrors.length > 0) {
      update(piece.id, {
        status: "incomplete",
        serverErrors: serverProblems(error.errorsByField()),
      });
      return "incomplete";
    }
    update(piece.id, {
      status: "refused",
      refusal: mutationMessage(error),
      reference: isApiError(error) ? error.correlationId : undefined,
    });
    return "refused";
  };

  const depositOne = async (piece: Piece, type: PublishedType): Promise<PieceStatus> => {
    update(piece.id, {
      status: "sending",
      refusal: undefined,
      reference: undefined,
      serverErrors: undefined,
    });
    const attempt = attempts.current.get(piece.id) ?? 0;
    try {
      const session = await sendFile(
        type,
        piece.file,
        `${piece.id}-session-${String(attempt)}`,
        piece.channel,
        NO_PROGRESS,
      );
      const created = await call(
        api.POST("/api/documents", {
          params: { header: { "Idempotency-Key": piece.id } },
          body: {
            uploadSession: session,
            parties: [{ kind: holder.partyType, id: holder.partyId.trim(), role: "HOLDER" }],
            metadata: toMetadata(fieldsOf(type.definition.metadataSchema), piece.values),
            ...(vipMember && piece.vip && { vip: true }),
          },
        }),
      );
      update(piece.id, { status: "deposited", documentId: created.id });
      return "deposited";
    } catch (error) {
      return refuse(piece, error);
    }
  };

  const run = async (batch: { piece: Piece; type: PublishedType }[]): Promise<Outcome[]> => {
    setPending(true);
    const outcomes: Outcome[] = [];
    try {
      for (const { piece, type } of batch) {
        outcomes.push({ id: piece.id, status: await depositOne(piece, type) });
      }
    } finally {
      setPending(false);
    }
    return outcomes;
  };

  return { run, pending };
}
