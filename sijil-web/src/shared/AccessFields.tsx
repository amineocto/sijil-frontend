import type { Access } from "@/shared/access";
import { canBreakGlass, useSession } from "@/shared/session";
import { TextAreaField } from "@/shared/ui";
import { ACCESS_REASON_MAX } from "@/shared/validation";

export function AccessFields({
  value,
  onChange,
  error,
}: {
  value: Access;
  onChange: (access: Access) => void;
  error?: string | undefined;
}) {
  const session = useSession();
  return (
    <div className="flex flex-col gap-3">
      <TextAreaField
        label="Finalité (document d'un autre parcours)"
        description="Pourquoi consultez-vous ce document ? Elle est enregistrée."
        rows={1}
        maxLength={ACCESS_REASON_MAX}
        error={error}
        value={value.purpose ?? ""}
        onChange={(e) => {
          onChange({ ...value, purpose: e.currentTarget.value });
        }}
      />
      {canBreakGlass(session.data) && (
        <TextAreaField
          label="Motif de bris de glace (document restreint)"
          description="Accès exceptionnel, tracé et contrôlé."
          rows={1}
          maxLength={ACCESS_REASON_MAX}
          value={value.breakGlassReason ?? ""}
          onChange={(e) => {
            onChange({ ...value, breakGlassReason: e.currentTarget.value });
          }}
        />
      )}
    </div>
  );
}

export function accessProblem(access: Access): string | undefined {
  return access.purpose?.trim() || access.breakGlassReason?.trim()
    ? undefined
    : "Indiquez pourquoi vous consultez ce document";
}
