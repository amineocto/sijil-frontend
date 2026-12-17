import type { useRequirementSetChoice } from "@/shared/completeness/requirementSetChoice";
import { shownError } from "@/shared/QueryState";
import { SelectField } from "@/shared/ui";
import { ErrorState } from "@/shared/ui/states";

export const CHOOSE_A_SET = "Choisissez un jeu d'exigences";
const NONE_PUBLISHED = "Aucun jeu d'exigences n'est publié pour le moment.";

export function RequirementSetSelect({
  choice,
  description,
  missing = false,
  required = false,
  showCode = false,
  onChoose,
}: {
  choice: ReturnType<typeof useRequirementSetChoice>;
  description: string;
  missing?: boolean;
  required?: boolean;
  showCode?: boolean;
  onChoose: (code: string) => void;
}) {
  if (choice.error) {
    return (
      <ErrorState
        title="Jeux d'exigences indisponibles"
        headingLevel={3}
        error={shownError(choice.error)}
        onRetry={choice.retry}
      />
    );
  }
  const none = !choice.pending && choice.published.length === 0;
  return (
    <SelectField
      label="Jeu d'exigences"
      required={required}
      description={none ? NONE_PUBLISHED : description}
      {...(choice.pending ? { placeholder: "Chargement…" } : {})}
      {...(none ? { placeholder: "Aucun jeu publié" } : {})}
      error={missing ? CHOOSE_A_SET : undefined}
      options={choice.published.map((s) => ({
        value: s.code,
        label: showCode ? `${s.definition.label} (${s.code})` : s.definition.label,
      }))}
      value={choice.code ?? ""}
      onChange={(e) => {
        if (e.currentTarget.value) onChoose(e.currentTarget.value);
      }}
    />
  );
}
