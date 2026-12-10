import { act, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { navigation, redirectToLogin } from "@/shared/api";
import { renderAt } from "@/test/render";

describe("Éditeur de brouillon, saisie protégée", () => {
  afterEach(() => {
    sessionStorage.clear();
    vi.restoreAllMocks();
  });

  it("garde la saisie quand la session expire et la rend au retour, à enregistrer", async () => {
    vi.spyOn(navigation, "assign").mockImplementation(() => undefined);
    const user = userEvent.setup();
    const first = renderAt("/catalogue/types/RIB/brouillon");
    const label = await screen.findByLabelText(/Libellé français/);
    await user.clear(label);
    await user.type(label, "RIB du client");
    act(() => {
      redirectToLogin();
    });
    first.unmount();

    renderAt("/catalogue/types/RIB/brouillon");
    expect(await screen.findByLabelText(/Libellé français/)).toHaveValue("RIB du client");
    expect(screen.getByRole("status")).toHaveTextContent(
      "Votre saisie non enregistrée a été reprise",
    );
  });
});
