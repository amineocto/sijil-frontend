import type { ComponentType, SVGProps } from "react";
import { Link, Navigate } from "react-router";
import { folderPath } from "@/features/folder/paths";
import { formatDate, PARTY_TYPE_LABELS } from "@/shared/labels";
import { recentFolders } from "@/shared/recentFolders";
import {
  canContribute,
  canReadDocuments,
  canSeeCatalogue,
  useSession,
  type Session,
} from "@/shared/session";
import { CatalogueIcon, ChecklistIcon, UploadIcon } from "@/shared/ui/icons";
import { Page } from "@/shared/ui/page";
import { PartyAvatar } from "@/shared/ui/PartyAvatar";

const CARD =
  "flex items-center gap-3 rounded-xl border border-gray-200 bg-white p-4 shadow-xs transition-all hover:border-orange-300 hover:shadow-md focus-visible:ring-2 focus-visible:ring-orange-700 focus-visible:outline-none";

interface Shortcut {
  to: string;
  title: string;
  detail: string;
  icon: ComponentType<SVGProps<SVGSVGElement>>;
}

export function HomePage() {
  const session = useSession();
  if (session.isPending) return null;
  if (!canReadDocuments(session.data) && canSeeCatalogue(session.data)) {
    return <Navigate to="/catalogue" replace />;
  }
  return (
    <Page
      title="Accueil"
      subtitle="Cherchez un client, un compte, un numéro de pièce ou un texte dans le champ en haut de l'écran."
      width="wide"
    >
      <Shortcuts session={session.data} />
      <RecentFolders user={session.data?.user} />
    </Page>
  );
}

function Shortcuts({ session }: { session: Session | undefined }) {
  const shortcuts: Shortcut[] = [
    ...(canContribute(session)
      ? [
          {
            to: "/depot",
            title: "Déposer un document",
            detail: "Client, personne ou compte",
            icon: UploadIcon,
          },
        ]
      : []),
    {
      to: "/recherche/completude",
      title: "Complétude d'un dossier",
      detail: "Pièces manquantes d'un dossier",
      icon: ChecklistIcon,
    },
    ...(canSeeCatalogue(session)
      ? [
          {
            to: "/catalogue",
            title: "Catalogue des types",
            detail: "Types de document",
            icon: CatalogueIcon,
          },
        ]
      : []),
  ];
  return (
    <section aria-labelledby="home-shortcuts">
      <h2
        id="home-shortcuts"
        className="mb-3 text-xs font-bold tracking-wide text-gray-600 uppercase"
      >
        Actions
      </h2>
      <ul className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
        {shortcuts.map(({ to, title, detail, icon: Icon }) => (
          <li key={to}>
            <Link to={to} className={CARD}>
              <span className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-orange-50 text-orange-700">
                <Icon className="size-5" />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block truncate font-semibold text-gray-900">{title}</span>{" "}
                <span className="block truncate text-sm text-gray-600">{detail}</span>
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}

function RecentFolders({ user }: { user: string | undefined }) {
  const recents = recentFolders(user);
  return (
    <section aria-labelledby="recent-folders">
      <h2
        id="recent-folders"
        className="mb-3 text-xs font-bold tracking-wide text-gray-600 uppercase"
      >
        Dossiers récemment ouverts
      </h2>
      {recents.length === 0 ? (
        <p className="rounded-xl border border-dashed border-gray-300 bg-white p-6 text-sm text-gray-600">
          Aucun dossier ouvert récemment. Les dossiers que vous ouvrez depuis la recherche
          apparaîtront ici.
        </p>
      ) : (
        <ul className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {recents.map((r) => {
            const name = `${PARTY_TYPE_LABELS[r.type] ?? r.type} ${r.id}`;
            return (
              <li key={`${r.type}-${r.id}`}>
                <Link to={folderPath(r.type, r.id)} className={CARD}>
                  <PartyAvatar type={r.type} size="md" />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate font-semibold text-gray-900">{name}</span>{" "}
                    <span className="block truncate text-sm text-gray-600">
                      Ouvert le {formatDate(r.openedAt)}
                    </span>
                  </span>
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
