import { Navigate } from "react-router";
import { SearchPage } from "@/features/search/SearchPage";
import { canReadDocuments, canSeeCatalogue, useSession } from "@/shared/session";

export function HomePage() {
  const session = useSession();
  if (session.isPending) return null;
  if (!canReadDocuments(session.data) && canSeeCatalogue(session.data)) {
    return <Navigate to="/catalogue" replace />;
  }
  return <SearchPage />;
}
