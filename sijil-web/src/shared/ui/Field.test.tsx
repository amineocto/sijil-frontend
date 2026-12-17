import { render, screen } from "@testing-library/react";
import { Field } from "@/shared/ui/Field";

describe("Champ en erreur", () => {
  it("signale l'erreur par une icône en plus de la couleur", () => {
    render(
      <Field label="Motif" error="Obligatoire">
        {(ids) => <input {...ids} />}
      </Field>,
    );

    const error = screen.getByText("Obligatoire");
    expect(error.querySelector("svg[aria-hidden='true']")).not.toBeNull();
    expect(screen.getByRole("textbox", { name: "Motif" })).toHaveAccessibleDescription(
      "Obligatoire",
    );
  });
});
