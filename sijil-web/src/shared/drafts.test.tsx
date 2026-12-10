import { render } from "@testing-library/react";
import { navigation, redirectToLogin } from "@/shared/api";
import { takeDraft, useDraftKeeper } from "@/shared/drafts";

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
