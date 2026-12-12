import type { ReactNode } from "react";
import { Button } from "@/shared/ui/Button";
import { BUTTON_ROW } from "@/shared/ui/focus";

export function FormButtons({
  children,
  onCancel,
}: {
  children: ReactNode;
  onCancel?: () => void;
}) {
  return (
    <div className={BUTTON_ROW}>
      {children}
      {onCancel && (
        <Button variant="secondary" onClick={onCancel}>
          Annuler
        </Button>
      )}
    </div>
  );
}
