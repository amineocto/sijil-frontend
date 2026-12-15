import { act, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { http, HttpResponse } from "msw";
import { CIN, CONTRIBUTOR } from "@/mocks/data";
import { UPLOAD_CORS, UPLOAD_URL } from "@/mocks/handlers";
import { navigation, redirectToLogin } from "@/shared/api";
import { typePage } from "@/test/typePage";
import { renderAt, seriousViolations } from "@/test/render";
import { server, stub } from "@/test/setup";

type User = ReturnType<typeof userEvent.setup>;

function next(user: User) {
  return user.click(screen.getByRole("button", { name: "Suivant" }));
}

async function chooseCin(user: User) {
  const select = await screen.findByRole("combobox", { name: /Type de document/ });
  await user.selectOptions(
    select,
    await screen.findByRole("option", { name: "Carte d'identité nationale" }),
  );
  await next(user);
  await screen.findByRole("heading", { name: /Étape 2 sur 4/ });
}

async function chooseFile(user: User) {
  const input = document.querySelector<HTMLInputElement>('input[type="file"]');
  if (!input) throw new Error("champ fichier absent");
  await user.upload(input, new File(["%PDF-1.7 cin"], "cin.pdf", { type: "application/pdf" }));
  await next(user);
}

async function fill(user: User) {
  await chooseFile(user);
  await user.type(await screen.findByRole("textbox", { name: /Numéro/ }), "EE123456");
  await user.type(screen.getByRole("textbox", { name: /Identifiant du titulaire/ }), "CLI-42");
  await next(user);
  await screen.findByRole("heading", { name: /Étape 4 sur 4/ });
}

function receptionIs(status: string) {
  server.use(
    http.get("/api/documents/:id/reception", ({ params }) =>
      HttpResponse.json({
        id: params["id"],
        status,
        lastVersion: 1,
        pendingVersion: false,
        revision: 2,
      }),
    ),
  );
}

describe("Parcours de dépôt", () => {
  afterEach(() => {
    sessionStorage.clear();
    vi.restoreAllMocks();
  });

  it("filtre la liste des types par libellé ou famille", async () => {
    server.use(
      http.get("/api/document-types", () =>
        HttpResponse.json(
          typePage([
            { code: "RIB", label: "Relevé d'identité bancaire", family: "ACCOUNT" },
            { code: "PASSPORT", label: "Passeport", family: "IDENTITY" },
            { code: "CIN", label: "Carte d'identité nationale", family: "IDENTITY" },
          ]),
        ),
      ),
    );
    renderAt("/depot");
    const user = userEvent.setup();
    await screen.findByRole("option", { name: "Passeport" });

    await user.type(screen.getByRole("searchbox", { name: "Chercher un type" }), "pass");
    expect(screen.getByRole("option", { name: "Passeport" })).toBeInTheDocument();
    expect(screen.queryByRole("option", { name: "Relevé d'identité bancaire" })).toBeNull();

    await user.clear(screen.getByRole("searchbox", { name: "Chercher un type" }));
    await user.type(screen.getByRole("searchbox", { name: "Chercher un type" }), "compte");
    expect(screen.getByRole("option", { name: "Relevé d'identité bancaire" })).toBeInTheDocument();
    expect(screen.queryByRole("option", { name: "Passeport" })).toBeNull();
  });

  it("après l'admission, propose une autre pièce pour ce titulaire et le dossier", async () => {
    receptionIs("ACTIVE");
    const { router } = renderAt("/depot");
    const user = userEvent.setup();
    await chooseCin(user);
    await fill(user);
    await user.click(screen.getByRole("button", { name: "Déposer" }));

    expect(await screen.findByRole("link", { name: "Voir le dossier" })).toHaveAttribute(
      "href",
      "/dossiers/client/CLI-42",
    );
    await user.click(
      screen.getByRole("link", { name: "Déposer une autre pièce pour ce titulaire" }),
    );

    await waitFor(() => {
      expect(router.state.location.search).toBe("?partyType=CUSTOMER&partie=CLI-42");
    });
    expect(await screen.findByRole("combobox", { name: /Type de document/ })).toHaveValue("");
    await chooseCin(user);
    await chooseFile(user);
    expect(await screen.findByRole("textbox", { name: /Identifiant du titulaire/ })).toHaveValue(
      "CLI-42",
    );
  });

  it("après un rejet au contrôle, redemande le fichier sans perdre la saisie", async () => {
    receptionIs("TECHNICALLY_REJECTED");
    renderAt("/depot");
    const user = userEvent.setup();
    await chooseCin(user);
    await fill(user);
    await user.click(screen.getByRole("button", { name: "Déposer" }));

    await user.click(await screen.findByRole("button", { name: "Reprendre la saisie" }));
    expect(await screen.findByRole("heading", { name: /Étape 2 sur 4/ })).toBeInTheDocument();
    expect(screen.queryByText(/Fichier choisi/)).not.toBeInTheDocument();
    await chooseFile(user);
    expect(await screen.findByRole("textbox", { name: /Numéro/ })).toHaveValue("EE123456");
    expect(screen.getByRole("textbox", { name: /Identifiant du titulaire/ })).toHaveValue("CLI-42");
  });

  it("dit pourquoi l'envoi du fichier a échoué, puis réessaie avec une nouvelle adresse d'envoi", async () => {
    const sessionKeys: (string | null)[] = [];
    let puts = 0;
    server.use(
      http.post("/api/upload-sessions", ({ request }) => {
        sessionKeys.push(request.headers.get("Idempotency-Key"));
        return undefined;
      }),
      http.put(UPLOAD_URL, () => {
        puts++;
        return new HttpResponse(null, { status: puts === 1 ? 403 : 200, headers: UPLOAD_CORS });
      }),
    );
    renderAt("/depot");
    const user = userEvent.setup();
    await chooseCin(user);
    await fill(user);
    await user.click(screen.getByRole("button", { name: "Déposer" }));

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Envoi refusé par le stockage (403).",
    );
    await user.click(screen.getByRole("button", { name: "Déposer" }));
    await waitFor(() => {
      expect(puts).toBe(2);
    });
    expect(sessionKeys).toHaveLength(2);
    expect(sessionKeys[0]).not.toBe(sessionKeys[1]);
  });

  it("fait choisir le canal quand le type en admet plusieurs", async () => {
    server.use(
      http.get("/api/document-types/:code", () =>
        HttpResponse.json({
          ...CIN,
          definition: { ...CIN.definition, origins: { channels: ["BRANCH", "ONLINE"] } },
        }),
      ),
    );
    let channel: unknown;
    server.use(
      http.post("/api/upload-sessions", async ({ request }) => {
        channel = ((await request.json()) as { channel: unknown }).channel;
        return undefined;
      }),
    );
    renderAt("/depot");
    const user = userEvent.setup();
    await chooseCin(user);
    await user.selectOptions(
      await screen.findByRole("combobox", { name: "Canal de réception" }),
      "En ligne",
    );
    await fill(user);
    await user.click(screen.getByRole("button", { name: "Déposer" }));
    await waitFor(() => {
      expect(channel).toBe("ONLINE");
    });
  });

  it("garde la saisie quand la session expire et la rend au retour", async () => {
    vi.spyOn(navigation, "assign").mockImplementation(() => undefined);
    const first = renderAt("/depot");
    const user = userEvent.setup();
    await chooseCin(user);
    await chooseFile(user);
    await user.type(await screen.findByRole("textbox", { name: /Numéro/ }), "EE123456");
    await user.type(screen.getByRole("textbox", { name: /Identifiant du titulaire/ }), "CLI-42");
    act(() => {
      redirectToLogin();
    });
    first.unmount();

    renderAt("/depot");
    expect(await screen.findByRole("textbox", { name: /Numéro/ })).toHaveValue("EE123456");
    expect(screen.getByRole("textbox", { name: /Identifiant du titulaire/ })).toHaveValue("CLI-42");
  });

  it("ne propose « Document VIP » qu'aux membres du parcours VIP : les autres déposent un document ordinaire", async () => {
    receptionIs("ACTIVE");
    const bodies: unknown[] = [];
    server.use(
      http.post("/api/documents", async ({ request }) => {
        bodies.push(await request.clone().json());
        return undefined;
      }),
    );
    renderAt("/depot");
    const user = userEvent.setup();
    await chooseCin(user);
    await chooseFile(user);
    await user.type(await screen.findByRole("textbox", { name: /Numéro/ }), "EE123456");
    expect(screen.queryByRole("checkbox", { name: "Document VIP" })).not.toBeInTheDocument();
    await user.type(screen.getByRole("textbox", { name: /Identifiant du titulaire/ }), "CLI-42");
    await next(user);
    await screen.findByRole("heading", { name: /Étape 4 sur 4/ });
    expect(screen.queryByText("Document VIP")).not.toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Déposer" }));

    expect(await screen.findByRole("link", { name: "Voir le dossier" })).toBeVisible();
    expect(bodies[0]).not.toHaveProperty("vip");
    expect(stub.documents.at(-1)?.vip).toBe(false);
  });

  it("dépose un document VIP quand la case est cochée, et le redit à la relecture", async () => {
    receptionIs("ACTIVE");
    stub.session = { ...CONTRIBUTOR, vipDomainMember: true };
    const { container } = renderAt("/depot");
    const user = userEvent.setup();
    await chooseCin(user);
    await chooseFile(user);
    expect(await screen.findByRole("checkbox", { name: "Document VIP" })).not.toBeChecked();
    await user.click(screen.getByRole("checkbox", { name: "Document VIP" }));
    expect(screen.getByText(/lisible seulement par le parcours VIP/)).toBeVisible();
    expect(await seriousViolations(container)).toEqual([]);
    await user.type(screen.getByRole("textbox", { name: /Numéro/ }), "EE123456");
    await user.type(screen.getByRole("textbox", { name: /Identifiant du titulaire/ }), "CLI-42");
    await next(user);
    await screen.findByRole("heading", { name: /Étape 4 sur 4/ });

    const informations = screen.getByRole("heading", { name: "Informations" }).parentElement
      ?.parentElement;
    if (!informations) throw new Error("bloc Informations absent");
    expect(within(informations).getByText("Document VIP").nextElementSibling).toHaveTextContent(
      "Oui",
    );
    await user.click(screen.getByRole("button", { name: "Déposer" }));

    expect(await screen.findByRole("link", { name: "Voir le dossier" })).toBeVisible();
    expect(stub.documents.at(-1)?.vip).toBe(true);
  });

  it("parle de contrôle, sans jargon, et place le bouton d'envoi au début", async () => {
    renderAt("/depot");
    const user = userEvent.setup();
    await chooseCin(user);
    await fill(user);
    const form = screen.getByRole("form", { name: "Dépôt : Relecture et confirmation" });
    expect(document.body).not.toHaveTextContent(/quarantaine|empreinte/i);
    const submit = within(form).getByRole("button", { name: "Déposer" });
    expect(submit.parentElement?.firstElementChild).toBe(submit);
  });
});
