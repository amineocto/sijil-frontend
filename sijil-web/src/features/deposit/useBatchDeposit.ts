import { useRef, useState } from "react";
import { api, call, isApiError } from "@/shared/api";
import { sendFile } from "@/shared/deposit";
import { fieldsOf, toMetadata } from "@/shared/metadata";
import { mutationMessage } from "@/shared/MutationError";
import { isVipDomainMember, useSession } from "@/shared/session";
import type { PublishedType } from "@/shared/types";
import { serverProblems } from "@/shared/validation";
import type { Holder, Piece, PieceStatus } from "@/features/deposit/batch";

export type OutcomeStatus = PieceStatus | "holder-refused";

export interface Outcome {
  id: string;
  status: OutcomeStatus;
}

const NO_PROGRESS = () => undefined;
const FORM_FIELDS = ["documentType", "file", "channel"];

function pick(problems: Record<string, string[]>, keep: (field: string) => boolean) {
  return Object.fromEntries(Object.entries(problems).filter(([field]) => keep(field)));
}

export function useBatchDeposit(
  holder: Holder,
  update: (id: string, patch: Partial<Piece>) => void,
  onHolderRefused: (message: string) => void,
) {
  const vipMember = isVipDomainMember(useSession().data);
  const attempts = useRef(new Map<string, number>());
  const [pending, setPending] = useState(false);

  const refuse = (piece: Piece, type: PublishedType, error: unknown): OutcomeStatus => {
    attempts.current.set(piece.id, (attempts.current.get(piece.id) ?? 0) + 1);
    const problems = isApiError(error) ? serverProblems(error.errorsByField()) : {};
    const ofHolder = pick(problems, (field) => field.startsWith("parties"));
    if (Object.keys(ofHolder).length > 0) {
      update(piece.id, { status: "incomplete" });
      onHolderRefused(Object.values(ofHolder).flat().join(", "));
      return "holder-refused";
    }
    const shown = [...FORM_FIELDS, ...fieldsOf(type.definition.metadataSchema).map((f) => f.name)];
    const ofForm = pick(problems, (field) => shown.includes(field));
    const others = Object.values(
      pick(problems, (field) => !shown.includes(field) && !field.startsWith("parties")),
    ).flat();
    if (Object.keys(ofForm).length > 0 && others.length === 0) {
      update(piece.id, { status: "incomplete", serverErrors: ofForm });
      return "incomplete";
    }
    update(piece.id, {
      status: "refused",
      serverErrors: ofForm,
      refusal:
        others.length > 0
          ? others.map((message) => `Autre information : ${message}`).join(" ; ")
          : mutationMessage(error),
      reference: isApiError(error) ? error.correlationId : undefined,
    });
    return "refused";
  };

  const depositOne = async (piece: Piece, type: PublishedType): Promise<OutcomeStatus> => {
    update(piece.id, {
      status: "sending",
      refusal: undefined,
      reference: undefined,
      serverErrors: undefined,
    });
    const attempt = attempts.current.get(piece.id) ?? 0;
    try {
      const session =
        piece.upload?.code === piece.code
          ? piece.upload.session
          : await sendFile(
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
      update(piece.id, { upload: undefined });
      return refuse(piece, type, error);
    }
  };

  const run = async (batch: { piece: Piece; type: PublishedType }[]): Promise<Outcome[]> => {
    setPending(true);
    for (const { piece } of batch) update(piece.id, { status: "sending" });
    const outcomes: Outcome[] = [];
    try {
      for (const { piece, type } of batch) {
        const status = await depositOne(piece, type);
        outcomes.push({ id: piece.id, status });
        if (status === "holder-refused") break;
      }
    } finally {
      for (const { piece } of batch.slice(outcomes.length)) {
        update(piece.id, { status: "incomplete" });
      }
      setPending(false);
    }
    return outcomes;
  };

  return { run, pending };
}
