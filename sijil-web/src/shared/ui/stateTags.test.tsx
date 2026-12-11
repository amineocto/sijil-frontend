import { render, screen } from "@testing-library/react";
import { DOCUMENT_STATES, DocumentStateTag, REQUIREMENT_SET_STATES } from "@/shared/ui/stateTags";

const LIFECYCLE = [
  "QUARANTINED",
  "ACTIVE",
  "TECHNICALLY_REJECTED",
  "SOFT_DELETED",
  "DELETED",
  "COLD_ARCHIVED",
  "RESTORING",
  "TEMPORARILY_ACTIVE",
  "RETENTION_EXPIRED",
];

describe("États affichés", () => {
  it.each(LIFECYCLE)("l'état %s d'un document a un libellé et une icône", (status) => {
    render(<DocumentStateTag status={status} />);
    const tag = screen.getByText(DOCUMENT_STATES[status]?.label ?? status);
    expect(tag.textContent).not.toBe(status);
    expect(tag.querySelector("svg")).not.toBeNull();
  });

  it("montre en danger un document rejeté au contrôle, en succès un document actif", () => {
    expect(DOCUMENT_STATES["TECHNICALLY_REJECTED"]?.variant).toBe("danger");
    expect(DOCUMENT_STATES["ACTIVE"]?.variant).toBe("success");
  });

  it("colore l'état d'un jeu d'exigences", () => {
    expect(REQUIREMENT_SET_STATES["PUBLISHED"]?.variant).toBe("success");
    expect(REQUIREMENT_SET_STATES["DRAFT"]?.label).toBe("Brouillon");
  });
});
