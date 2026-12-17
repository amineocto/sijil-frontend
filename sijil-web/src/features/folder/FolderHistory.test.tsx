import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { renderAt } from "@/test/render";

const OPENED = "/dossiers/client/CLI-42?document=2f1c2a54-7c1e-4a3b-9d55-0b2f5e9b1a11";

describe("Historique d'une pièce ouverte dans le dossier", () => {
  it("empile les lignes au lieu de tableaux coupés, décisions de type en premier", async () => {
    renderAt(OPENED);
    const user = userEvent.setup();
    const opened = await screen.findByRole("dialog", { name: /^Fiche : / });
    await user.click(await within(opened).findByRole("tab", { name: "Versions et historique" }));

    const panel = await within(opened).findByRole("tabpanel", { name: "Versions et historique" });
    const versions = await within(panel).findByRole("list", { name: "Versions" });
    expect(within(versions).getAllByText("Reçue le")).not.toHaveLength(0);
    expect(within(panel).queryByRole("table")).not.toBeInTheDocument();
    const headings = within(panel)
      .getAllByRole("heading", { level: 3 })
      .map((h) => h.textContent);
    expect(headings[0]).toBe("Changements de type");
  });
});
