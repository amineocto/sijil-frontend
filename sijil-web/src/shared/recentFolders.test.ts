import { forgetRecentFolders, recentFolders, rememberFolder } from "@/shared/recentFolders";

describe("Dossiers récemment ouverts", () => {
  afterEach(() => {
    sessionStorage.clear();
    localStorage.clear();
  });

  it("ne montre à un utilisateur que les dossiers qu'il a ouverts lui-même", () => {
    rememberFolder("T00002", "CUSTOMER", "C123456");
    rememberFolder("T00009", "ACCOUNT", "CPT-7");

    expect(recentFolders("T00002").map((r) => r.id)).toEqual(["C123456"]);
    expect(recentFolders("T00009").map((r) => r.id)).toEqual(["CPT-7"]);
  });

  it("ne retient rien tant que l'utilisateur n'est pas connu", () => {
    rememberFolder(undefined, "CUSTOMER", "C123456");

    expect(recentFolders(undefined)).toEqual([]);
    expect(sessionStorage).toHaveLength(0);
  });

  it("garde les six derniers, le plus récent d'abord, sans doublon", () => {
    for (const id of ["1", "2", "3", "4", "5", "6", "7", "3"]) {
      rememberFolder("T00002", "CUSTOMER", id);
    }

    expect(recentFolders("T00002").map((r) => r.id)).toEqual(["3", "7", "6", "5", "4", "2"]);
  });

  it("ne garde rien après la fermeture du navigateur ni dans le stockage partagé", () => {
    localStorage.setItem("sijil-recent-folders", JSON.stringify([{ type: "CUSTOMER", id: "X" }]));

    rememberFolder("T00002", "CUSTOMER", "C123456");

    expect(localStorage.getItem("sijil-recent-folders")).toBeNull();
    expect(Object.keys(localStorage)).toEqual([]);
  });

  it("oublie tous les dossiers à la déconnexion", () => {
    rememberFolder("T00002", "CUSTOMER", "C123456");
    rememberFolder("T00009", "ACCOUNT", "CPT-7");

    forgetRecentFolders();

    expect(recentFolders("T00002")).toEqual([]);
    expect(recentFolders("T00009")).toEqual([]);
  });

  it("ignore un contenu illisible ou étranger", () => {
    sessionStorage.setItem("sijil-recent-folders:T00002", "{pas du json");
    expect(recentFolders("T00002")).toEqual([]);

    sessionStorage.setItem(
      "sijil-recent-folders:T00002",
      JSON.stringify([{ type: "OTHER", id: "1" }, "texte", { type: "CUSTOMER", id: "C1" }]),
    );
    expect(recentFolders("T00002").map((r) => r.id)).toEqual(["C1"]);
  });
});
