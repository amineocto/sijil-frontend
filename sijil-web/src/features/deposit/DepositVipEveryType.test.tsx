import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { renderAt } from "@/test/render";
import { addPieces, FROM_FOLDER, pdf, receptionIs, stubPreview } from "@/test/deposit";
import { server } from "@/test/setup";

beforeEach(stubPreview);

describe("Décision du responsable du 2026-12-17 : la mention VIP figure sur tout document", () => {
  it("propose « Document VIP » quel que soit le type publié choisi", async () => {
    server.use(receptionIs("ACTIVE"));
    renderAt(FROM_FOLDER);
    const user = userEvent.setup();
    await addPieces(user, pdf("piece.pdf"));
    const select = await screen.findByRole("combobox", { name: /Type de document/ });
    const types = within(select)
      .getAllByRole("option")
      .filter((option) => (option as HTMLOptionElement).value !== "");
    expect(types.length).toBeGreaterThan(1);
    for (const type of types) {
      await user.selectOptions(select, type);
      expect(
        screen.getByRole("checkbox", { name: "Document VIP" }),
        `type ${type.textContent}`,
      ).toBeVisible();
    }
  });
});
