import type { ReactNode } from "react";
import { errorLabel } from "@/features/catalogue/shared/labels";
import { fieldLabel } from "@/features/catalogue/shared/fieldLabels";
import { RUBRICS, rubricOf, type Rubric } from "@/features/catalogue/shared/rubrics";

export interface Check {
  field: string;
  code: string;
}

export function checkMessage(check: Check): string {
  return `${fieldLabel(check.field)} : ${errorLabel(check.code)}`;
}

export function rubricsWithChecks(checks: readonly Check[]): Set<string> {
  return new Set(checks.map((check) => rubricOf(check.field).id));
}

export function ChecksByRubric({
  checks,
  action,
}: {
  checks: readonly Check[];
  action: (rubric: Rubric) => ReactNode;
}) {
  const groups = RUBRICS.map((rubric) => ({
    rubric,
    messages: [
      ...new Set(
        checks.filter((c) => rubricOf(c.field).id === rubric.id).map((c) => checkMessage(c)),
      ),
    ],
  })).filter((group) => group.messages.length > 0);
  return (
    <div className="flex flex-col gap-3">
      {groups.map(({ rubric, messages }) => (
        <section key={rubric.id} aria-label={rubric.label} className="flex flex-col gap-1">
          <p className="font-bold">{rubric.label}</p>
          <ul className="list-disc ps-5">
            {messages.map((message) => (
              <li key={message}>{message}</li>
            ))}
          </ul>
          <div>{action(rubric)}</div>
        </section>
      ))}
    </div>
  );
}
