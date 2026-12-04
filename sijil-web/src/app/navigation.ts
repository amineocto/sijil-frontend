import { type ComponentType, type SVGProps } from "react";
import {
  canAdministerSharing,
  canContribute,
  canReadDocuments,
  canReview,
  canSeeCatalogue,
  type Session,
} from "@/shared/session";
import {
  CatalogueIcon,
  ChecklistIcon,
  DictionaryIcon,
  ReviewIcon,
  SearchIcon,
  ShareIcon,
  UploadIcon,
} from "@/shared/ui/icons";

export interface NavItem {
  to: string;
  label: string;
  icon: ComponentType<SVGProps<SVGSVGElement>>;
  tour: string;
  end?: boolean;
  visible: (session: Session | undefined) => boolean;
}

export const NAV: NavItem[] = [
  {
    to: "/",
    label: "Recherche",
    icon: SearchIcon,
    tour: "nav-search",
    end: true,
    visible: (s) => canReadDocuments(s),
  },
  {
    to: "/depot",
    label: "Déposer un document",
    icon: UploadIcon,
    tour: "nav-deposit",
    visible: (s) => canContribute(s),
  },
  {
    to: "/catalogue",
    label: "Catalogue",
    icon: CatalogueIcon,
    tour: "nav-catalogue",
    end: true,
    visible: (s) => canSeeCatalogue(s),
  },
  {
    to: "/catalogue/exigences",
    label: "Exigences",
    icon: ChecklistIcon,
    tour: "nav-requirements",
    visible: (s) => canSeeCatalogue(s),
  },
  {
    to: "/catalogue/dictionnaire",
    label: "Dictionnaire",
    icon: DictionaryIcon,
    tour: "nav-dictionary",
    visible: (s) => canSeeCatalogue(s),
  },
  {
    to: "/catalogue/revues",
    label: "File de revue",
    icon: ReviewIcon,
    tour: "nav-reviews",
    visible: (s) => canReview(s),
  },
  {
    to: "/catalogue/partage",
    label: "Partage 360",
    icon: ShareIcon,
    tour: "nav-sharing",
    visible: (s) => canAdministerSharing(s),
  },
];
