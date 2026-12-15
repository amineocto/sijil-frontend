import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { http, HttpResponse } from "msw";
import { CONTRIBUTOR } from "@/mocks/data";
import { renderAt, seriousViolations } from "@/test/render";
import { server, stub } from "@/test/setup";

const OWN = "/documents/2f1c2a54-7c1e-4a3b-9d55-0b2f5e9b1a11";
const OTHER = "/documents/7b0e9f3a-1c2d-4e5f-8a9b-0c1d2e3f4a5b";

function joinVipDomain() {
  stub.session = { ...CONTRIBUTOR, vipDomainMember: true };
}

type User = ReturnType<typeof userEvent.setup>;

beforeEach(() => {
  URL.createObjectURL = vi.fn(() => "blob:apercu");
  URL.revokeObjectURL = vi.fn();
});

function markFirstDocumentVip() {
  const own = stub.documents[0];
  if (!own) throw new Error("document de démonstration absent");
  stub.documents[0] = { ...own, vip: true };
}

async function openMetadataForm(user: User) {
  await user.click(await screen.findByRole("button", { name: "Modifier les métadonnées" }));
  const form = await screen.findByRole("form", { name: "Modifier les métadonnées" });
  await within(form).findByRole("textbox", { name: /Numéro/ });
  return form;
}

function captureRevisions() {
  const bodies: unknown[] = [];
  server.events.on("request:start", ({ request }) => {
    if (request.method === "POST" && request.url.endsWith("/metadata-revisions")) {
      void request
        .clone()
        .json()
        .then((body: unknown) => bodies.push(body));
    }
  });
  return bodies;
}

describe("Documents VIP (ADR 0060)", () => {
  afterEach(() => {
    server.events.removeAllListeners();
  });

  it("porte l'étiquette VIP sur la fiche d'un document VIP, et seulement sur lui", async () => {
    joinVipDomain();
    const first = renderAt(OWN);
    expect(await screen.findByRole("table", { name: "Métadonnées" })).toBeInTheDocument();
    expect(screen.queryByText("VIP", { exact: true })).not.toBeInTheDocument();
    first.unmount();

    markFirstDocumentVip();
    const { container } = renderAt(OWN);
    expect(await screen.findByText("VIP", { exact: true })).toBeVisible();
    expect(await seriousViolations(container)).toEqual([]);
  });

  it("ne montre pas le marqueur à qui n'est pas du parcours VIP, et ne l'envoie pas", async () => {
    const bodies = captureRevisions();
    renderAt(OWN);
    const user = userEvent.setup();
    const form = await openMetadataForm(user);

    expect(within(form).queryByRole("checkbox", { name: "Document VIP" })).not.toBeInTheDocument();
    await user.type(within(form).getByRole("textbox", { name: /Motif/ }), "Correction de saisie");
    await user.click(within(form).getByRole("button", { name: "Enregistrer" }));

    expect(await screen.findByText("Métadonnées enregistrées.")).toBeVisible();
    await waitFor(() => {
      expect(bodies).toHaveLength(1);
    });
    expect(bodies[0]).not.toHaveProperty("vip");
  });

  it("montre le marqueur au parcours VIP, et ne l'envoie pas s'il ne change pas", async () => {
    joinVipDomain();
    const bodies = captureRevisions();
    renderAt(OWN);
    const user = userEvent.setup();
    const form = await openMetadataForm(user);

    expect(within(form).getByRole("checkbox", { name: "Document VIP" })).not.toBeChecked();
    await user.type(within(form).getByRole("textbox", { name: /Motif/ }), "Correction de saisie");
    await user.click(within(form).getByRole("button", { name: "Enregistrer" }));

    expect(await screen.findByText("Métadonnées enregistrées.")).toBeVisible();
    await waitFor(() => {
      expect(bodies).toHaveLength(1);
    });
    expect(bodies[0]).not.toHaveProperty("vip");
  });

  it("change le marqueur par une révision motivée, pour le parcours VIP", async () => {
    joinVipDomain();
    const bodies = captureRevisions();
    const { container } = renderAt(OWN);
    const user = userEvent.setup();
    const form = await openMetadataForm(user);

    await user.click(within(form).getByRole("checkbox", { name: "Document VIP" }));
    await user.type(
      within(form).getByRole("textbox", { name: /Motif/ }),
      "Client de la banque privée",
    );
    expect(await seriousViolations(container)).toEqual([]);
    await user.click(within(form).getByRole("button", { name: "Enregistrer" }));

    expect(await screen.findByText("Métadonnées enregistrées.")).toBeVisible();
    await waitFor(() => {
      expect(bodies[0]).toMatchObject({ vip: true, reason: "Client de la banque privée" });
    });
    expect(await screen.findByText("VIP", { exact: true })).toBeVisible();
  });

  it("dit en clair que seul le parcours VIP change le marqueur (403 vip-change-forbidden)", async () => {
    joinVipDomain();
    server.use(
      http.post("/api/documents/:id/metadata-revisions", () =>
        HttpResponse.json(
          { title: "Refus", status: 403, code: "vip-change-forbidden" },
          { status: 403, headers: { "Content-Type": "application/problem+json" } },
        ),
      ),
    );
    renderAt(OWN);
    const user = userEvent.setup();
    const form = await openMetadataForm(user);

    await user.click(within(form).getByRole("checkbox", { name: "Document VIP" }));
    await user.type(
      within(form).getByRole("textbox", { name: /Motif/ }),
      "Client de la banque privée",
    );
    await user.click(within(form).getByRole("button", { name: "Enregistrer" }));

    expect(
      await within(form).findByText(
        "Seul le parcours VIP peut changer le marqueur VIP d'un document.",
      ),
    ).toBeVisible();
    expect(stub.documents[0]?.vip).toBe(false);
  });

  it("dit en clair qu'un motif est obligatoire pour changer le marqueur (400 vip-change-reason-required)", async () => {
    server.use(
      http.post("/api/documents/:id/metadata-revisions", () =>
        HttpResponse.json(
          {
            type: "https://errors.sijil/validation",
            title: "Requête invalide",
            status: 400,
            code: "vip-change-reason-required",
            detail: "Reason required.",
            errors: [{ field: "reason", code: "REQUIRED" }],
          },
          { status: 400, headers: { "Content-Type": "application/problem+json" } },
        ),
      ),
    );
    joinVipDomain();
    renderAt(OWN);
    const user = userEvent.setup();
    const form = await openMetadataForm(user);

    await user.click(within(form).getByRole("checkbox", { name: "Document VIP" }));
    await user.type(within(form).getByRole("textbox", { name: /Motif/ }), "Client privé");
    await user.click(within(form).getByRole("button", { name: "Enregistrer" }));

    await waitFor(() => {
      expect(
        within(form).getByText("Un motif est obligatoire pour changer le marqueur VIP."),
      ).toBeVisible();
    });
  });

  it("laisse le parcours VIP changer le seul marqueur d'un document d'un autre parcours", async () => {
    joinVipDomain();
    const bodies = captureRevisions();
    const { container } = renderAt(OTHER);
    const user = userEvent.setup();
    await user.type(await screen.findByRole("textbox", { name: /Finalité/ }), "Banque privée");
    await user.click(screen.getByRole("button", { name: "Consulter avec ce motif" }));
    await screen.findByRole("table", { name: "Métadonnées" });

    expect(screen.queryByRole("button", { name: "Modifier les métadonnées" })).toBeNull();
    expect(screen.queryByRole("button", { name: "Supprimer" })).toBeNull();
    await user.click(screen.getByRole("button", { name: "Changer le marqueur VIP" }));
    const form = screen.getByRole("form", { name: "Changer le marqueur VIP" });
    expect(within(form).queryByRole("textbox", { name: /Numéro/ })).toBeNull();
    await user.click(within(form).getByRole("checkbox", { name: "Document VIP" }));
    await user.type(within(form).getByRole("textbox", { name: /Motif/ }), "Client privé");
    expect(await seriousViolations(container)).toEqual([]);
    await user.click(within(form).getByRole("button", { name: "Enregistrer" }));

    expect(await screen.findByText("Marqueur VIP enregistré.")).toBeVisible();
    await waitFor(() => {
      expect(bodies[0]).toEqual({ metadata: {}, vip: true, reason: "Client privé" });
    });
    expect(stub.documents[1]?.vip).toBe(true);
  });

  it("exige un motif avant de changer le seul marqueur", async () => {
    joinVipDomain();
    const bodies = captureRevisions();
    renderAt(OTHER);
    const user = userEvent.setup();
    await user.type(await screen.findByRole("textbox", { name: /Finalité/ }), "Banque privée");
    await user.click(screen.getByRole("button", { name: "Consulter avec ce motif" }));
    await user.click(await screen.findByRole("button", { name: "Changer le marqueur VIP" }));
    const form = screen.getByRole("form", { name: "Changer le marqueur VIP" });
    await user.click(within(form).getByRole("checkbox", { name: "Document VIP" }));
    await user.click(within(form).getByRole("button", { name: "Enregistrer" }));

    expect(within(form).getByRole("textbox", { name: /Motif/ })).toHaveAccessibleDescription(
      /obligatoire|caractères/i,
    );
    expect(bodies).toHaveLength(0);
  });

  it("ne propose rien sur le document d'un autre parcours hors du parcours VIP", async () => {
    renderAt(OTHER);
    const user = userEvent.setup();
    await user.type(await screen.findByRole("textbox", { name: /Finalité/ }), "Contrôle");
    await user.click(screen.getByRole("button", { name: "Consulter avec ce motif" }));
    await screen.findByRole("table", { name: "Métadonnées" });
    expect(screen.queryByRole("button", { name: "Changer le marqueur VIP" })).toBeNull();
  });
});
