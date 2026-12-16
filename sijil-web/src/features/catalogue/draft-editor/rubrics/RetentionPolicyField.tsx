import { useQuery } from "@tanstack/react-query";
import { api, call, type Schemas } from "@/shared/api";
import { SelectField, TextField } from "@/shared/ui";
import { periodLabel } from "@/shared/ui/PeriodField";

type Policy = Schemas["RetentionPolicy"];

const DESCRIPTION =
  "Facultative : politique validée par la conformité. Si vous en choisissez une, ses termes remplacent ceux saisis ici à la soumission.";

function optionOf(policy: Policy) {
  return {
    value: policy.code,
    label: `${policy.code} — ${periodLabel(policy.duration)} (version ${String(policy.version)})`,
  };
}

export function RetentionPolicyField({
  value,
  onChange,
}: {
  value: string;
  onChange: (policy: string | undefined) => void;
}) {
  const policies = useQuery({
    queryKey: ["retention-policies"],
    queryFn: () => call(api.GET("/api/retention-policies")),
    staleTime: 60_000,
  });
  if (policies.isError) {
    return (
      <TextField
        label="Politique de rétention"
        description="Liste des politiques indisponible : saisissez le code d'une politique validée, par exemple KYC_10Y."
        value={value}
        onChange={(e) => {
          onChange(e.currentTarget.value.toUpperCase() || undefined);
        }}
      />
    );
  }
  const validated = (policies.data?.items ?? []).filter((p) => p.status === "VALIDATED");
  const options = validated.map(optionOf);
  if (value && !validated.some((p) => p.code === value)) {
    options.push({ value, label: `${value} (non validée)` });
  }
  return (
    <SelectField
      label="Politique de rétention"
      description={DESCRIPTION}
      placeholder={policies.isPending ? "Chargement des politiques…" : "Aucune"}
      options={options}
      value={value}
      onChange={(e) => {
        onChange(e.currentTarget.value || undefined);
      }}
    />
  );
}
