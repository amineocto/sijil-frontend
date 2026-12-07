import { useState } from "react";
import { describe, expect, it } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { DateField } from "@/shared/ui/DateField";

function Harness({ initial }: { initial: string }) {
  const [value, setValue] = useState(initial);
  return (
    <>
      <DateField label="Date d'effet" value={value} onChange={setValue} />
      <output aria-label="valeur">{value}</output>
    </>
  );
}

describe("DateField", () => {
  it("montre une date AAAA-MM-JJ en jj/mm/aaaa", () => {
    render(<Harness initial="2026-12-01" />);
    expect(screen.getByLabelText("Date d'effet")).toHaveValue("01/12/2026");
    expect(screen.getByLabelText("Date d'effet")).toHaveAttribute("placeholder", "jj/mm/aaaa");
  });

  it("rend la date saisie en jj/mm/aaaa au format AAAA-MM-JJ", async () => {
    const user = userEvent.setup();
    render(<Harness initial="" />);
    await user.type(screen.getByLabelText("Date d'effet"), "20/05/2031");
    expect(screen.getByLabelText("valeur")).toHaveTextContent("2031-05-20");
    expect(screen.getByLabelText("Date d'effet")).toHaveValue("20/05/2031");
  });

  it("garde le texte d'une date impossible, que le formulaire refusera", async () => {
    const user = userEvent.setup();
    render(<Harness initial="" />);
    await user.type(screen.getByLabelText("Date d'effet"), "31/02/2030");
    expect(screen.getByLabelText("valeur")).toHaveTextContent("31/02/2030");
  });
});
