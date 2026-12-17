import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { http, HttpResponse } from "msw";
import { renderAt } from "@/test/render";
import { server } from "@/test/setup";

const TO_VERIFY = "/documents/2f1c2a54-7c1e-4a3b-9d55-0b2f5e9b1a11";

describe("Historique des types", () => {
  it("liste les changements et les confirmations dans l'onglet historique", async () => {
    server.use(
      http.get("/api/documents/:id/type-changes", () =>
        HttpResponse.json({
          items: [
            {
              revision: 3,
              kind: "CONFIRMATION",
              typeBefore: "CIN",
              typeAfter: "CIN",
              sensitivityBefore: "SENSITIVE",
              sensitivityAfter: "SENSITIVE",
              reason: null,
              author: "T00002",
              changedAt: "2026-12-17T10:00:00Z",
            },
            {
              revision: 2,
              kind: "CHANGE",
              typeBefore: "PASSPORT",
              typeAfter: "CIN",
              sensitivityBefore: "SENSITIVE",
              sensitivityAfter: "SENSITIVE",
              reason: "Pièce mal classée",
              author: "T00001",
              changedAt: "2026-12-16T10:00:00Z",
            },
          ],
        }),
      ),
    );
    renderAt(TO_VERIFY);
    const user = userEvent.setup();
    await user.click(await screen.findByRole("tab", { name: "Versions et historique" }));

    const table = await screen.findByRole("table", { name: "Changements de type" });
    const rows = within(table).getAllByRole("row").slice(1);
    expect(rows).toHaveLength(2);
    expect(rows[0]).toHaveTextContent("Confirmation");
    expect(rows[0]).toHaveTextContent("T00002");
    expect(rows[1]).toHaveTextContent("Changement");
    expect(rows[1]).toHaveTextContent("Pièce mal classée");
  });

  it("dit qu'aucun changement de type n'a eu lieu", async () => {
    renderAt(TO_VERIFY);
    const user = userEvent.setup();
    await user.click(await screen.findByRole("tab", { name: "Versions et historique" }));

    expect(await screen.findByText("Le type n'a jamais été changé ni confirmé.")).toBeVisible();
  });
});
