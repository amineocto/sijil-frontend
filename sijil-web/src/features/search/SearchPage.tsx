import { useLocation } from "react-router";
import { CompletenessPanel } from "@/features/completeness/CompletenessPanel";
import { FullTextSearch } from "@/features/search/FullTextSearch";
import { searchedText } from "@/features/search/GlobalSearch";
import { Page } from "@/shared/ui/page";

export function FullTextSearchPage() {
  const location = useLocation();
  return (
    <Page title="Recherche" width="wide">
      <FullTextSearch key={location.key} text={searchedText(location.state)} />
    </Page>
  );
}

export function CompletenessSearchPage() {
  return (
    <Page title="Complétude d'un dossier" width="wide">
      <CompletenessPanel />
    </Page>
  );
}
