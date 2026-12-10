import type { ReactNode } from "react";
import { Button } from "@/shared/ui/Button";

export function FormButtons({
  children,
  onCancel,
}: {
  children: ReactNode;
  onCancel?: () => void;
}) {
  return (
    <div className="flex flex-wrap items-center gap-3">
      {children}
      {onCancel && (
        <Button variant="secondary" onClick={onCancel}>
          Annuler
        </Button>
      )}
    </div>
  );
}
