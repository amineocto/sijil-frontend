import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { TabErrorCount, Tabs } from "@/shared/ui/Tabs";

const TABS = [
  { id: "a", label: "Identité", content: <p>Contenu A</p> },
  { id: "b", label: "Conservation", content: <p>Contenu B</p> },
  { id: "c", label: "Stockage", content: <p>Contenu C</p> },
];

describe("Onglets", () => {
  it("se parcourent aux flèches, Début et Fin, un seul onglet dans l'ordre de tabulation", async () => {
    const user = userEvent.setup();
    render(<Tabs label="Rubriques" tabs={TABS} />);
    const [first, second, third] = screen.getAllByRole("tab");
    expect(first).toHaveAttribute("tabindex", "0");
    expect(second).toHaveAttribute("tabindex", "-1");

    await user.click(first as HTMLElement);
    await user.keyboard("{ArrowRight}");
    expect(second).toHaveFocus();
    expect(second).toHaveAttribute("aria-selected", "true");
    expect(screen.getByText("Contenu B")).toBeVisible();

    await user.keyboard("{End}");
    expect(third).toHaveFocus();
    await user.keyboard("{ArrowRight}");
    expect(first).toHaveFocus();
    await user.keyboard("{ArrowLeft}");
    expect(third).toHaveFocus();
    await user.keyboard("{Home}");
    expect(first).toHaveFocus();
  });

  it("ne désigne que les panneaux présents dans la page", () => {
    render(<Tabs label="Rubriques" tabs={TABS} />);
    const [first, second] = screen.getAllByRole("tab");
    const controlled = first?.getAttribute("aria-controls");
    expect(controlled && document.getElementById(controlled)).toBeTruthy();
    expect(second).not.toHaveAttribute("aria-controls");
  });

  it("dit le nombre d'erreurs dans le nom de l'onglet", () => {
    render(
      <Tabs
        label="Rubriques"
        tabs={[
          {
            id: "a",
            label: (
              <>
                Identité
                <TabErrorCount count={2} />
              </>
            ),
            content: null,
          },
        ]}
      />,
    );
    expect(screen.getByRole("tab")).toHaveAccessibleName(expect.stringContaining("2 erreurs"));
  });
});
