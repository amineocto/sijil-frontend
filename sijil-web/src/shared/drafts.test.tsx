import { render } from "@testing-library/react";
import { http, HttpResponse } from "msw";
import { navigation, redirectToLogin, takeReturnPath } from "@/shared/api";
import { takeDraft, useDraftKeeper } from "@/shared/drafts";
import { logout } from "@/shared/logout";
import { keepStoredWorkOf, noteSignedInUser } from "@/shared/storedWork";
import { server } from "@/test/setup";

function Form({ value }: { value: string }) {
  useDraftKeeper("essai", () => ({ value }));
  return null;
}

describe("Brouillons gardés à l'expiration de la session", () => {
  afterEach(() => {
    sessionStorage.clear();
    vi.restoreAllMocks();
  });

  it("sauve la saisie en cours avant la redirection vers la connexion, une seule fois", () => {
    vi.spyOn(navigation, "assign").mockImplementation(() => undefined);
    const { rerender, unmount } = render(<Form value="avant" />);
    rerender(<Form value="saisie" />);
    redirectToLogin();
    unmount();

    expect(takeDraft("essai")).toEqual({ value: "saisie" });
    expect(takeDraft("essai")).toBeUndefined();
  });

  it("ne garde rien d'un formulaire fermé", () => {
    vi.spyOn(navigation, "assign").mockImplementation(() => undefined);
    const { unmount } = render(<Form value="saisie" />);
    unmount();
    redirectToLogin();

    expect(takeDraft("essai")).toBeUndefined();
  });
});

describe("Brouillons et retour liés à l'agent qui les a laissés", () => {
  beforeEach(() => {
    vi.spyOn(navigation, "assign").mockImplementation(() => undefined);
    globalThis.history.replaceState(null, "", "/dossiers/client/CLI-42");
  });
  afterEach(() => {
    sessionStorage.clear();
    noteSignedInUser(undefined);
    globalThis.history.replaceState(null, "", "/");
    vi.restoreAllMocks();
  });

  function leaveWorkAs(user: string) {
    noteSignedInUser(user);
    const { unmount } = render(<Form value="saisie" />);
    redirectToLogin();
    unmount();
  }

  it("ne rend ni la saisie ni l'adresse de retour à un autre agent", async () => {
    leaveWorkAs("agent-a");

    await keepStoredWorkOf(() => Promise.resolve("agent-b"));

    expect(takeDraft("essai")).toBeUndefined();
    expect(takeReturnPath()).toBeNull();
  });

  it("les rend à l'agent qui les a laissées", async () => {
    leaveWorkAs("agent-a");

    await keepStoredWorkOf(() => Promise.resolve("agent-a"));

    expect(takeDraft("essai")).toEqual({ value: "saisie" });
    expect(takeReturnPath()).toBe("/dossiers/client/CLI-42");
  });

  it("ne demande pas qui est connecté quand rien n'a été laissé", async () => {
    const signedIn = vi.fn(() => Promise.resolve("agent-a"));

    await keepStoredWorkOf(signedIn);

    expect(signedIn).not.toHaveBeenCalled();
  });

  it("efface la saisie laissée quand l'agent se déconnecte", async () => {
    leaveWorkAs("agent-a");
    server.use(http.post("/logout", () => HttpResponse.json({})));

    await logout();

    expect(takeDraft("essai")).toBeUndefined();
    expect(takeReturnPath()).toBeNull();
  });
});
