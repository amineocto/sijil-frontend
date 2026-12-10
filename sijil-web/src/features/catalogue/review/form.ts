import type { Schemas } from "@/shared/api";
import { isIsoDate, textProblem } from "@/shared/validation";

export interface ReviewForm {
  decision: "APPROVE" | "REQUEST_CHANGES";
  effectiveFrom: string;
  reason: string;
  comment: string;
}

export function today(now: Date = new Date()): string {
  return now.toISOString().slice(0, 10);
}

function effectiveFromProblem(date: string): string | undefined {
  if (!isIsoDate(date)) return "Date d'effet obligatoire";
  return date < today() ? "La date d'effet ne peut pas être passée" : undefined;
}

export function reviewProblems(form: ReviewForm): Record<string, string> {
  const problems = {
    effectiveFrom:
      form.decision === "APPROVE" ? effectiveFromProblem(form.effectiveFrom) : undefined,
    reason:
      form.decision === "REQUEST_CHANGES" && form.reason.trim() === ""
        ? "Motif obligatoire"
        : textProblem(form.reason, { max: 1000 }),
    comment: textProblem(form.comment, { max: 4000 }),
  };
  return Object.fromEntries(
    Object.entries(problems).filter((entry): entry is [string, string] => Boolean(entry[1])),
  );
}

export function toReview(form: ReviewForm): Schemas["Review"] {
  const comment = form.comment.trim() ? { comment: form.comment.trim() } : {};
  return form.decision === "APPROVE"
    ? { decision: "APPROVE", effectiveFrom: form.effectiveFrom, ...comment }
    : { decision: "REQUEST_CHANGES", reason: form.reason.trim(), ...comment };
}
