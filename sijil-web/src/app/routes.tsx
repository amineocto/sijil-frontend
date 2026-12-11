import type { RouteObject } from "react-router";
import { Layout } from "@/app/Layout";
import { NotFoundPage } from "@/app/NotFoundPage";
import { RouteError } from "@/app/RouteError";

const screens: RouteObject[] = [
  {
    index: true,
    lazy: async () => ({
      Component: (await import("@/app/HomePage")).HomePage,
    }),
  },
  {
    path: "recherche",
    lazy: async () => ({
      Component: (await import("@/features/search/SearchPage")).FullTextSearchPage,
    }),
  },
  {
    path: "recherche/plein-texte",
    lazy: async () => ({
      Component: (await import("@/features/search/SearchPage")).FullTextSearchPage,
    }),
  },
  {
    path: "recherche/completude",
    lazy: async () => ({
      Component: (await import("@/features/search/SearchPage")).CompletenessSearchPage,
    }),
  },
  {
    path: "dossiers/:partyType/:partyId",
    lazy: async () => ({
      Component: (await import("@/features/folder/FolderPage")).FolderPage,
    }),
  },
  {
    path: "dossiers/:partyType/:partyId/completude",
    lazy: async () => ({
      Component: (await import("@/features/folder/FolderPage")).FolderCompletenessPage,
    }),
  },
  {
    path: "dossiers/:partyType/:partyId/supprimes",
    lazy: async () => ({
      Component: (await import("@/features/folder/FolderPage")).FolderDeletedPage,
    }),
  },
  {
    path: "depot",
    lazy: async () => ({
      Component: (await import("@/features/deposit/DepositPage")).DepositPage,
    }),
  },
  {
    path: "documents/:id",
    lazy: async () => ({
      Component: (await import("@/features/document/DocumentPage")).DocumentPage,
    }),
  },
  {
    path: "catalogue",
    lazy: async () => ({
      Component: (await import("@/features/catalogue/types-list/TypesListPage")).TypesListPage,
    }),
  },
  {
    path: "catalogue/types/nouveau",
    lazy: async () => ({
      Component: (await import("@/features/catalogue/draft-editor/NewTypePage")).NewTypePage,
    }),
  },
  {
    path: "catalogue/types/:code",
    lazy: async () => ({
      Component: (await import("@/features/catalogue/type-sheet/TypeSheetPage")).TypeSheetPage,
    }),
  },
  {
    path: "catalogue/types/:code/brouillon",
    lazy: async () => ({
      Component: (await import("@/features/catalogue/draft-editor/EditorPage")).EditorPage,
    }),
  },
  {
    path: "catalogue/types/:code/soumission",
    lazy: async () => ({
      Component: (await import("@/features/catalogue/submission/SubmissionPage")).SubmissionPage,
    }),
  },
  {
    path: "catalogue/exigences",
    lazy: async () => ({
      Component: (await import("@/features/catalogue/requirements/RequirementSetsPage"))
        .RequirementSetsPage,
    }),
  },
  {
    path: "catalogue/exigences/nouveau",
    lazy: async () => ({
      Component: (await import("@/features/catalogue/requirements/RequirementSetEditorPage"))
        .NewRequirementSetPage,
    }),
  },
  {
    path: "catalogue/exigences/:code/versions/:version",
    lazy: async () => ({
      Component: (await import("@/features/catalogue/requirements/RequirementSetEditorPage"))
        .RequirementSetEditorPage,
    }),
  },
  {
    path: "catalogue/dictionnaire",
    lazy: async () => ({
      Component: (await import("@/features/catalogue/dictionary/DictionaryPage")).DictionaryPage,
    }),
  },
  {
    path: "catalogue/partage",
    lazy: async () => ({
      Component: (await import("@/features/catalogue/sharing/SharingPage")).SharingPage,
    }),
  },
  {
    path: "catalogue/revues",
    lazy: async () => ({
      Component: (await import("@/features/catalogue/review/ReviewQueuePage")).ReviewQueuePage,
    }),
  },
  {
    path: "catalogue/types/:code/versions/:version/revue",
    lazy: async () => ({
      Component: (await import("@/features/catalogue/review/ReviewPage")).ReviewPage,
    }),
  },
  { path: "*", element: <NotFoundPage /> },
];

export const routes: RouteObject[] = [
  {
    path: "/",
    element: <Layout />,
    errorElement: <RouteError />,
    children: [
      {
        errorElement: <RouteError />,
        children: screens,
      },
    ],
  },
];
