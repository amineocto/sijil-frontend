import { type ComponentType, type SVGProps } from "react";
import {
  canAdministerSharing,
  canContribute,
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
    tour: "nav-recherche",
    end: true,
    visible: () => true,
  },
  {
    to: "/depot",
    label: "Déposer un document",
    icon: UploadIcon,
    tour: "nav-depot",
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
    tour: "nav-exigences",
    visible: (s) => canSeeCatalogue(s),
  },
  {
    to: "/catalogue/dictionnaire",
    label: "Dictionnaire",
    icon: DictionaryIcon,
    tour: "nav-dictionnaire",
    visible: (s) => canSeeCatalogue(s),
  },
  {
    to: "/catalogue/revues",
    label: "File de revue",
    icon: ReviewIcon,
    tour: "nav-revues",
    visible: (s) => canReview(s),
  },
  {
    to: "/catalogue/partage",
    label: "Partage 360",
    icon: ShareIcon,
    tour: "nav-partage",
    visible: (s) => canAdministerSharing(s),
  },
];
