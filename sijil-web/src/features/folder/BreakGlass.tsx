import { useState } from "react";
import { type Access } from "@/shared/access";
import { Button, TextAreaField } from "@/shared/ui";
import { Section } from "@/shared/ui/page";

export function BreakGlass({ onApply }: { onApply: (access: Access) => void }) {
  const [reason, setReason] = useState("");
  return (
    <Section title="Documents restreints">
      <form
        aria-label="Bris de glace"
        className="flex flex-col gap-3 md:flex-row md:items-end"
        onSubmit={(event) => {
          event.preventDefault();
          if (reason.trim()) onApply({ breakGlassReason: reason.trim() });
        }}
      >
        <div className="flex-1">
          <TextAreaField
            label="Motif de bris de glace"
            description="Accès exceptionnel, tracé et contrôlé."
            rows={1}
            maxLength={255}
            value={reason}
            onChange={(e) => {
              setReason(e.currentTarget.value);
            }}
          />
        </div>
        <Button type="submit" variant="secondary" disabled={!reason.trim()}>
          Inclure les documents restreints
        </Button>
      </form>
    </Section>
  );
}
