import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useState } from "react";
import { PeriodField } from "@/shared/ui/PeriodField";

function Harness({ initial, error }: { initial: string; error?: string }) {
  const [value, setValue] = useState<string | undefined>(initial);
  return (
    <>
      <PeriodField label="Durée" value={value} error={error} onChange={setValue} />
      <output>{value ?? "vide"}</output>
    </>
  );
}

describe("Champ de durée", () => {
  it("affiche une durée composée et la garde modifiable, sans mode avancé", async () => {
    const user = userEvent.setup();
    render(<Harness initial="P1Y6M" />);
    expect(screen.getByText("Soit 1 an 6 mois.")).toBeVisible();
    expect(document.body).not.toHaveTextContent(/mode avancé/);

    await user.clear(screen.getByLabelText("Durée : mois"));
    await user.type(screen.getByLabelText("Durée : mois"), "3");
    expect(screen.getByRole("status")).toHaveTextContent("P1Y3M");
  });

  it("relie son erreur à ses saisies", () => {
    render(<Harness initial="" error="Durée obligatoire" />);
    const years = screen.getByLabelText("Durée : années");
    expect(years).toHaveAttribute("aria-invalid", "true");
    expect(years).toHaveAccessibleDescription("Durée obligatoire");
  });
});
