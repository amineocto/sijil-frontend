import type { LucideIcon } from "lucide-react";
import { Tag, type TagVariant } from "@/shared/ui/layout";
import { LIFECYCLE_ICONS } from "@/shared/ui/icons";

interface StateLook {
  label: string;
  variant: TagVariant;
  icon?: LucideIcon | undefined;
}

function lifecycle(code: string, label: string, variant: TagVariant): [string, StateLook] {
  return [code, { label, variant, icon: LIFECYCLE_ICONS[code] }];
}

export const DOCUMENT_STATES: Record<string, StateLook> = Object.fromEntries([
  lifecycle("QUARANTINED", "En contrôle", "warning"),
  lifecycle("ACTIVE", "Actif", "success"),
  lifecycle("TECHNICALLY_REJECTED", "Rejeté au contrôle", "danger"),
  lifecycle("SOFT_DELETED", "Supprimé", "danger"),
  lifecycle("DELETED", "Supprimé", "danger"),
  lifecycle("COLD_ARCHIVED", "Archivé", "default"),
  lifecycle("RESTORING", "Restauration en cours", "info"),
  lifecycle("TEMPORARILY_ACTIVE", "Restauré pour un temps", "info"),
  lifecycle("RETENTION_EXPIRED", "Conservation échue", "default"),
]);

export const REQUIREMENT_SET_STATES: Record<string, StateLook> = {
  DRAFT: { label: "Brouillon", variant: "default" },
  PUBLISHED: { label: "Publié", variant: "success" },
  REPLACED: { label: "Remplacé", variant: "warning" },
};

function StateTag({ look, code }: { look: StateLook | undefined; code: string }) {
  const Icon = look?.icon;
  return (
    <Tag variant={look?.variant ?? "default"}>
      {Icon && <Icon className="size-3.5 shrink-0" />}
      {look?.label ?? code}
    </Tag>
  );
}

export function DocumentStateTag({ status }: { status: string }) {
  return <StateTag look={DOCUMENT_STATES[status]} code={status} />;
}

export function RequirementSetStateTag({ status }: { status: string }) {
  return <StateTag look={REQUIREMENT_SET_STATES[status]} code={status} />;
}
