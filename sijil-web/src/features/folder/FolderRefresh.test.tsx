import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { http, HttpResponse } from "msw";
import { renderAt } from "@/test/render";
import { server } from "@/test/setup";

const OPENED = "/dossiers/client/CLI-42?document=2f1c2a54-7c1e-4a3b-9d55-0b2f5e9b1a11";

describe("Dossier après une décision sur une pièce", () => {
  it("recalcule la complétude quand la liste des pièces est rechargée", async () => {
    let evaluations = 0;
    server.events.on("request:start", ({ request }) => {
      if (request.method === "POST" && request.url.endsWith("/api/completeness-evaluations")) {
        evaluations += 1;
      }
    });
    renderAt(OPENED);
    const user = userEvent.setup();
    const decision = await screen.findByRole("group", { name: "Décision sur le type" });
    await waitFor(() => {
      expect(evaluations).toBe(1);
    });

    await user.click(
      within(decision).getByRole("button", { name: "Confirmer « Carte d'identité nationale »" }),
    );

    await screen.findByText("Type confirmé : l'alerte est levée.");
    await waitFor(() => {
      expect(evaluations).toBe(2);
    });
    server.events.removeAllListeners();
  });
});

describe("Complétude du dossier", () => {
  it("s'affiche même quand la liste des pièces ne se charge pas", async () => {
    server.use(
      http.get("/api/documents", () =>
        HttpResponse.json({ title: "Indisponible", status: 502 }, { status: 502 }),
      ),
    );
    renderAt("/dossiers/client/CLI-42");

    const column = await screen.findByRole("region", { name: "Complétude du dossier" });
    expect(await within(column).findByText(/sur \d/)).toBeInTheDocument();
  });
});
