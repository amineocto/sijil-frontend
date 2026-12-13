import { act, screen, waitFor, within } from "@testing-library/react";
import { http, HttpResponse } from "msw";
import { server, stub } from "@/test/setup";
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

  it("demande confirmation avant de quitter un brouillon modifié", async () => {
    const user = userEvent.setup();
    const { router } = renderAt("/catalogue/types/RIB/brouillon");
    await user.type(await screen.findByLabelText("Libellé anglais"), "Bank details");
    await user.click(screen.getByRole("link", { name: "Voir la fiche" }));

    const dialog = await screen.findByRole("alertdialog", { name: "Quitter sans enregistrer ?" });
    await user.click(within(dialog).getByRole("button", { name: "Rester sur le brouillon" }));
    expect(router.state.location.pathname).toBe("/catalogue/types/RIB/brouillon");
    expect(screen.getByLabelText("Libellé anglais")).toHaveValue("Bank details");

    await user.click(screen.getByRole("link", { name: "Voir la fiche" }));
    await user.click(
      within(await screen.findByRole("alertdialog")).getByRole("button", { name: "Quitter" }),
    );
    await waitFor(() => {
      expect(router.state.location.pathname).toBe("/catalogue/types/RIB");
    });
  });

  it("ouvre la rubrique de la première erreur renvoyée", async () => {
    const user = userEvent.setup();
    server.use(
      http.put("/api/document-types/:code/versions/:version", () =>
        HttpResponse.json(
          {
            title: "Définition invalide",
            status: 422,
            errors: [{ field: "/retention", code: "REQUIRED" }],
          },
          { status: 422, headers: { "Content-Type": "application/problem+json" } },
        ),
      ),
    );
    renderAt("/catalogue/types/RIB/brouillon");
    await screen.findByLabelText(/Libellé français/);
    await user.click(screen.getByRole("button", { name: "Enregistrer" }));
    await waitFor(() => {
      expect(screen.getByRole("tab", { name: /Rétention/ })).toHaveAttribute(
        "aria-selected",
        "true",
      );
    });
  });

  it("après une modification concurrente, reprend la dernière version en gardant la saisie", async () => {
    const user = userEvent.setup();
    renderAt("/catalogue/types/RIB/brouillon");
    await user.type(await screen.findByLabelText("Libellé anglais"), "Bank details");
    const draft = stub.types.find((t) => t.code === "RIB")?.versions[0];
    if (draft) draft.revision = 7;
    await user.click(screen.getByRole("button", { name: "Enregistrer" }));
    await user.click(await screen.findByRole("button", { name: "Reprendre la dernière version" }));
    await waitFor(() => {
      expect(screen.queryByText(/modifié entre-temps/)).not.toBeInTheDocument();
    });
    expect(screen.getByLabelText("Libellé anglais")).toHaveValue("Bank details");

    await user.click(screen.getByRole("button", { name: "Enregistrer" }));
    expect(await screen.findByRole("status")).toHaveTextContent("Brouillon enregistré");
  });

  it("place l'erreur d'une durée sous son champ, reliée à la saisie", async () => {
    const user = userEvent.setup();
    server.use(
      http.put("/api/document-types/:code/versions/:version", () =>
        HttpResponse.json(
          {
            title: "Définition invalide",
            status: 422,
            errors: [{ field: "/retention/duration", code: "PATTERN" }],
          },
          { status: 422, headers: { "Content-Type": "application/problem+json" } },
        ),
      ),
    );
    renderAt("/catalogue/types/RIB/brouillon");
    await screen.findByLabelText(/Libellé français/);
    await user.click(screen.getByRole("button", { name: "Enregistrer" }));

    const panel = await screen.findByRole("tabpanel", { name: /Rétention/ });
    const years = within(panel).getByLabelText("Durée de conservation : années");
    await waitFor(() => {
      expect(years).toHaveAttribute("aria-invalid", "true");
    });
    expect(years).toHaveAccessibleDescription("format incorrect");
    expect(within(panel).queryByText("À corriger dans cette rubrique")).not.toBeInTheDocument();
  });
});
