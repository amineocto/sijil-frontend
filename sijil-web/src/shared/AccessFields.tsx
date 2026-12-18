import type { Access } from "@/shared/access";
import { canBreakGlass, useSession } from "@/shared/session";
import { useAccessPurposes } from "@/shared/accessPurposes";
import { SelectField, TextAreaField } from "@/shared/ui";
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
  const breakGlass = canBreakGlass(session.data);
  const purposes = useAccessPurposes();
  const purpose = (
    <SelectField
      label="Finalité (document d'un autre parcours)"
      description={
        breakGlass
          ? "Exigée pour un document d'un autre parcours. Elle est enregistrée."
          : "Pourquoi consultez-vous ce document ? Votre choix est enregistré."
      }
      required={!breakGlass}
      placeholder="Choisir une finalité"
      options={(purposes.data ?? []).map((p) => ({ value: p.code, label: p.label }))}
      error={breakGlass ? undefined : error}
      value={value.purpose ?? ""}
      onChange={(e) => {
        onChange({ ...value, purpose: e.currentTarget.value });
      }}
    />
  );
  if (!breakGlass) return purpose;
  return (
    <fieldset className="flex min-w-0 flex-col gap-3">
      <legend className="mb-1 text-sm font-medium text-gray-700">
        Au moins un des deux motifs, les deux pour un document restreint d&apos;un autre parcours
      </legend>
      {purpose}
      <TextAreaField
        label="Motif de bris de glace (document restreint)"
        description="Exigé pour un document restreint : accès exceptionnel, tracé et contrôlé."
        rows={1}
        maxLength={ACCESS_REASON_MAX}
        value={value.breakGlassReason ?? ""}
        onChange={(e) => {
          onChange({ ...value, breakGlassReason: e.currentTarget.value });
        }}
      />
      {error && (
        <p role="alert" className="text-sm text-red-700">
          {error}
        </p>
      )}
    </fieldset>
  );
}

export function accessProblem(access: Access, breakGlass = false): string | undefined {
  if (access.purpose?.trim() || access.breakGlassReason?.trim()) return undefined;
  return breakGlass
    ? "Indiquez la finalité, le motif de bris de glace, ou les deux"
    : "Choisissez pourquoi vous consultez ce document";
}
