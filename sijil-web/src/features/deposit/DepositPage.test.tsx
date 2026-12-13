import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { http, HttpResponse } from "msw";
import { READER } from "@/mocks/data";
import { typePage } from "@/test/typePage";
import { renderAt, seriousViolations } from "@/test/render";
import { receptionFollow } from "./ReceptionFollow";
import { server, stub } from "@/test/setup";

type User = ReturnType<typeof userEvent.setup>;

const PDF = () => new File(["%PDF-1.7 cin"], "cin.pdf", { type: "application/pdf" });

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
}

async function chooseFile(user: User, file = PDF()) {
  await screen.findByRole("heading", { name: /Étape 2 sur 4/ });
  const input = document.querySelector<HTMLInputElement>('input[type="file"]');
  if (!input) throw new Error("champ fichier absent");
  await user.upload(input, file);
  await next(user);
}

async function fillInformation(user: User, documentNumber: string) {
  if (documentNumber)
    await user.type(await screen.findByRole("textbox", { name: /Numéro/ }), documentNumber);
  await user.type(screen.getByRole("textbox", { name: /Identifiant du titulaire/ }), "CLI-42");
  await next(user);
}

async function depositUpToReview(user: User, documentNumber: string) {
  await chooseCin(user);
  await chooseFile(user);
  await fillInformation(user, documentNumber);
  await screen.findByRole("heading", { name: /Étape 4 sur 4/ });
}

function refusal(errors: { field: string; code: string }[]) {
  return http.post("/api/documents", () =>
    HttpResponse.json(
      { title: "Règle métier non respectée", status: 422, detail: "Dépôt non conforme.", errors },
      { status: 422, headers: { "Content-Type": "application/problem+json" } },
    ),
  );
}

describe("Dépôt", () => {
  it("propose les types publiés du catalogue, page après page", async () => {
    const asked: URLSearchParams[] = [];
    server.use(
      http.get("/api/document-types", ({ request }) => {
        const query = new URL(request.url).searchParams;
        asked.push(query);
        return HttpResponse.json(
          query.get("cursor") === "page-2"
            ? typePage([{ code: "RIB", label: "Relevé d'identité bancaire", family: "ACCOUNT" }])
            : typePage([{ code: "PASSPORT", label: "Passeport", family: "IDENTITY" }], "page-2"),
        );
      }),
    );
    renderAt("/depot");
    expect(await screen.findByRole("option", { name: "Relevé d'identité bancaire" })).toBeVisible();
    expect(screen.getByRole("option", { name: "Passeport" })).toBeVisible();
    expect(asked.map((query) => query.get("status"))).toEqual(["PUBLISHED", "PUBLISHED"]);
    expect(asked.map((query) => query.get("cursor"))).toEqual([null, "page-2"]);
  });

  it("regroupe les types par famille, triés par libellé, sans jargon", async () => {
    server.use(
      http.get("/api/document-types", () =>
        HttpResponse.json(
          typePage([
            { code: "RIB", label: "Relevé d'identité bancaire", family: "ACCOUNT" },
            { code: "PASSPORT", label: "Passeport", family: "IDENTITY" },
            { code: "CIN", label: "Carte d'identité nationale", family: "IDENTITY" },
            { code: "NOTE", label: "Note libre", family: null },
          ]),
        ),
      ),
    );
    renderAt("/depot");
    const select = await screen.findByRole("combobox", { name: /Type de document/ });
    await screen.findByRole("option", { name: "Passeport" });
    const groups = [...select.querySelectorAll("optgroup")].map((g) => ({
      label: g.label,
      options: [...g.querySelectorAll("option")].map((o) => o.textContent),
    }));
    expect(groups).toEqual([
      { label: "Identité", options: ["Carte d'identité nationale", "Passeport"] },
      { label: "Compte", options: ["Relevé d'identité bancaire"] },
      { label: "Autres", options: ["Note libre"] },
    ]);
    expect(screen.getByRole("option", { name: "Choisir un type de document" })).toBeVisible();
    expect(screen.queryByText(/type publié/i)).not.toBeInTheDocument();
  });

  it("dépose en quatre étapes, envoie le fichier et suit le contrôle jusqu'à l'admission", async () => {
    let parties: unknown;
    server.events.on("request:start", ({ request }) => {
      if (request.method === "POST" && new URL(request.url).pathname === "/api/documents") {
        void request
          .clone()
          .json()
          .then((body: { parties: unknown }) => {
            parties = body.parties;
          });
      }
    });
    const { container } = renderAt("/depot");
    const user = userEvent.setup();
    await chooseCin(user);
    await chooseFile(user);
    expect(await screen.findByRole("textbox", { name: /Numéro/ })).toBeRequired();
    expect(await seriousViolations(container)).toEqual([]);
    await fillInformation(user, "EE123456");

    const review = await screen.findByRole("form", { name: "Dépôt : Relecture et confirmation" });
    expect(review).toHaveTextContent("cin.pdf");
    expect(review).toHaveTextContent("EE123456");
    expect(review).toHaveTextContent("Client CLI-42");
    expect(await seriousViolations(container)).toEqual([]);
    await user.click(within(review).getByRole("button", { name: "Déposer" }));

    expect(await screen.findByText("Document reçu : contrôle en cours…")).toBeInTheDocument();
    expect(
      await screen.findByRole("link", { name: "Ouvrir le document" }, { timeout: 5000 }),
    ).toBeInTheDocument();
    expect(stub.documents.at(-1)?.metadata).toEqual({ documentNumber: "EE123456" });
    expect(parties).toEqual([{ kind: "CUSTOMER", id: "CLI-42", role: "HOLDER" }]);
    server.events.removeAllListeners();
  });

  it("porte le focus sur le titre de chaque étape, et marque l'étape en cours", async () => {
    renderAt("/depot");
    const user = userEvent.setup();
    await chooseCin(user);
    const heading = await screen.findByRole("heading", { name: "Étape 2 sur 4 · Fichier" });
    await waitFor(() => {
      expect(heading).toHaveFocus();
    });
    const steps = screen.getByRole("navigation", { name: "Étapes du dépôt" });
    expect(within(steps).getByText("2 · Fichier").closest("li")).toHaveAttribute(
      "aria-current",
      "step",
    );
    await user.click(screen.getByRole("button", { name: "Précédent" }));
    await waitFor(() => {
      expect(
        screen.getByRole("heading", { name: "Étape 1 sur 4 · Type de document" }),
      ).toHaveFocus();
    });
  });

  it("contrôle chaque étape avant de passer à la suivante, sans rien envoyer", async () => {
    let sessions = 0;
    server.use(
      http.post("/api/upload-sessions", () => {
        sessions++;
        return HttpResponse.json({ title: "Inattendu", status: 500 }, { status: 500 });
      }),
    );
    renderAt("/depot");
    const user = userEvent.setup();
    await screen.findByRole("option", { name: "Carte d'identité nationale" });
    await next(user);
    expect(screen.getByText("Choisissez un type de document")).toBeVisible();
    expect(screen.getByRole("combobox", { name: /Type de document/ })).toHaveFocus();

    await chooseCin(user);
    await screen.findByRole("heading", { name: /Étape 2 sur 4/ });
    await next(user);
    expect(screen.getByText("Choisissez un fichier")).toBeVisible();
    expect(screen.getByRole("alert")).toHaveTextContent("1 champ à corriger");

    await chooseFile(user);
    await fillInformation(user, "h338225");
    expect(screen.getByText("Lettres en majuscules attendues : H338225")).toBeVisible();
    expect(screen.getByRole("textbox", { name: /Numéro/ })).toHaveFocus();
    expect(sessions).toBe(0);
  });

  it("revient en arrière sans perdre la saisie, fichier compris", async () => {
    renderAt("/depot");
    const user = userEvent.setup();
    await chooseCin(user);
    await chooseFile(user);
    await user.type(await screen.findByRole("textbox", { name: /Numéro/ }), "EE123456");
    await user.click(
      screen.getByRole("button", { name: "Revenir à l'étape 1 : Type de document" }),
    );
    expect(await screen.findByRole("combobox", { name: /Type de document/ })).toHaveValue("CIN");
    await next(user);
    expect(await screen.findByText(/Fichier choisi : cin\.pdf/)).toBeVisible();
    await next(user);
    expect(await screen.findByRole("textbox", { name: /Numéro/ })).toHaveValue("EE123456");
    await user.type(screen.getByRole("textbox", { name: /Identifiant du titulaire/ }), "CLI-42");
    await next(user);
    await user.click(await screen.findByRole("button", { name: "Modifier : Informations" }));
    expect(await screen.findByRole("textbox", { name: /Identifiant du titulaire/ })).toHaveValue(
      "CLI-42",
    );
  });

  it("ramène à l'étape des informations un refus du serveur sur une métadonnée", async () => {
    server.use(refusal([{ field: "metadata/documentNumber", code: "PATTERN" }]));
    renderAt("/depot");
    const user = userEvent.setup();
    await depositUpToReview(user, "EE1");
    await user.click(screen.getByRole("button", { name: "Déposer" }));

    expect(await screen.findByText("Format incorrect pour ce champ")).toBeVisible();
    expect(screen.getByRole("heading", { name: /Étape 3 sur 4/ })).toBeInTheDocument();
    await waitFor(() => {
      expect(screen.getByRole("textbox", { name: /Numéro/ })).toHaveFocus();
    });
    expect(screen.getByRole("alert")).toHaveTextContent("Les champs concernés sont signalés.");
  });

  it("ramène chaque refus du serveur à son étape : fichier, type, ou relecture", async () => {
    server.use(refusal([{ field: "mediaType", code: "UNSUPPORTED" }]));
    renderAt("/depot");
    const user = userEvent.setup();
    await depositUpToReview(user, "EE1");
    await user.click(screen.getByRole("button", { name: "Déposer" }));
    expect(
      await screen.findByText("Format de fichier non pris en charge par la plateforme"),
    ).toBeVisible();
    expect(screen.getByRole("heading", { name: /Étape 2 sur 4/ })).toBeInTheDocument();

    server.use(refusal([{ field: "documentType", code: "NOT_IN_FORCE" }]));
    await user.click(
      screen.getByRole("button", { name: "Revenir à l'étape 1 : Type de document" }),
    );
    await next(user);
    await next(user);
    await next(user);
    await user.click(await screen.findByRole("button", { name: "Déposer" }));
    expect(
      await screen.findByText("ce type n'est plus en vigueur, rechargez la page"),
    ).toBeVisible();
    expect(screen.getByRole("heading", { name: /Étape 1 sur 4/ })).toBeInTheDocument();

    server.use(refusal([{ field: "folder", code: "REQUIRED" }]));
    await next(user);
    await next(user);
    await next(user);
    await user.click(await screen.findByRole("button", { name: "Déposer" }));
    expect(await screen.findByText(/Autre information/)).toBeVisible();
    expect(screen.getByRole("heading", { name: /Étape 4 sur 4/ })).toBeInTheDocument();
  });

  it("garde la clé d'un fichier d'un essai à l'autre, et en change avec le fichier", async () => {
    const keys: (string | null)[] = [];
    server.use(
      http.post("/api/documents", ({ request }) => {
        keys.push(request.headers.get("Idempotency-Key"));
        return HttpResponse.json({ title: "Indisponible", status: 503 }, { status: 503 });
      }),
    );
    renderAt("/depot");
    const user = userEvent.setup();
    await depositUpToReview(user, "EE1");
    await user.click(screen.getByRole("button", { name: "Déposer" }));
    await screen.findByText("Dépôt refusé");
    await user.click(screen.getByRole("button", { name: "Déposer" }));
    await waitFor(() => {
      expect(keys).toHaveLength(2);
    });
    await user.click(screen.getByRole("button", { name: "Modifier : Fichier" }));
    await chooseFile(user, new File(["%PDF-1.7 autre"], "autre.pdf", { type: "application/pdf" }));
    await next(user);
    await user.click(await screen.findByRole("button", { name: "Déposer" }));
    await waitFor(() => {
      expect(keys).toHaveLength(3);
    });
    expect(keys[0]).toBe(keys[1]);
    expect(keys[2]).not.toBe(keys[0]);
  });

  it("signale un rejet au contrôle", async () => {
    server.use(
      http.get("/api/documents/:id/reception", ({ params }) =>
        HttpResponse.json({
          id: params["id"],
          status: "TECHNICALLY_REJECTED",
          lastVersion: 1,
          pendingVersion: false,
          revision: 2,
        }),
      ),
    );
    renderAt("/depot");
    const user = userEvent.setup();
    await depositUpToReview(user, "EE1");
    await user.click(screen.getByRole("button", { name: "Déposer" }));
    expect(await screen.findByText(/n'a pas passé le contrôle/)).toBeInTheDocument();
  });

  it("propose de vérifier à nouveau quand le contrôle dure au-delà du suivi automatique", async () => {
    const maxPolls = receptionFollow.maxPolls;
    receptionFollow.maxPolls = 1;
    let calls = 0;
    server.use(
      http.get("/api/documents/:id/reception", ({ params }) => {
        calls += 1;
        return HttpResponse.json({
          id: params["id"],
          status: calls > 1 ? "ACTIVE" : "QUARANTINED",
          lastVersion: 1,
          pendingVersion: false,
          revision: calls,
        });
      }),
    );
    try {
      renderAt("/depot");
      const user = userEvent.setup();
      await depositUpToReview(user, "EE123456");
      await user.click(screen.getByRole("button", { name: "Déposer" }));

      expect(await screen.findByText("Contrôle plus long que prévu")).toBeInTheDocument();
      expect(screen.getByRole("link", { name: "Ouvrir la fiche" })).toBeInTheDocument();
      await user.click(screen.getByRole("button", { name: "Vérifier à nouveau" }));
      expect(await screen.findByRole("link", { name: "Ouvrir le document" })).toBeInTheDocument();
    } finally {
      receptionFollow.maxPolls = maxPolls;
    }
  });

  it("refuse un fichier trop volumineux ou d'un format non admis pour le type", async () => {
    renderAt("/depot");
    const user = userEvent.setup({ applyAccept: false });
    await chooseCin(user);
    const big = new File(["x"], "gros.pdf", { type: "application/pdf" });
    Object.defineProperty(big, "size", { value: 6 * 1024 * 1024 });
    await chooseFile(user, big);
    expect(await screen.findByText(/Fichier trop volumineux : \d+ Mo au plus/)).toBeInTheDocument();
    await chooseFile(user, new File(["x"], "note.txt", { type: "text/plain" }));
    expect(await screen.findByText(/Format non admis pour ce type/)).toBeInTheDocument();
  });

  it("est réservé aux contributeurs", async () => {
    stub.session = READER;
    renderAt("/depot");
    expect(await screen.findByText("Dépôt réservé aux contributeurs")).toBeInTheDocument();
    await waitFor(() => {
      expect(screen.queryByRole("link", { name: "Déposer un document" })).not.toBeInTheDocument();
    });
  });
});
