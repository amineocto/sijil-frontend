import { createElement, forwardRef, type ReactNode } from "react";
import {
  Archive,
  ArrowDown,
  ArrowUp,
  Ban,
  Banknote,
  BookOpen,
  BookUser,
  Building2,
  CalendarCheck,
  CalendarRange,
  ChevronDown,
  ChevronLeft,
  ChevronsLeft,
  ChevronsRight,
  CircleCheck,
  CircleX,
  ClipboardCheck,
  Compass,
  Contact,
  Database,
  Eye,
  FileBadge,
  FileSignature,
  FileSpreadsheet,
  FileText,
  Gavel,
  HandCoins,
  Hourglass,
  House,
  IdCard,
  Landmark,
  Link,
  ListChecks,
  Lock,
  LogOut,
  MapPinHouse,
  Pencil,
  PencilLine,
  Plus,
  ReceiptText,
  ScanText,
  Search,
  Send,
  Share2,
  Shield,
  ShieldAlert,
  ShieldCheck,
  ShieldQuestion,
  Snowflake,
  Tags,
  Trash2,
  TriangleAlert,
  Upload,
  User,
  UserCheck,
  Wallet,
  X,
  type LucideIcon,
  type LucideProps,
} from "lucide-react";

export type { LucideIcon };

function sized(Icon: LucideIcon): LucideIcon {
  const Sized = forwardRef<SVGSVGElement, LucideProps>((props, ref) => (
    <Icon ref={ref} size={20} {...props} />
  ));
  Sized.displayName = Icon.displayName;
  return Sized as LucideIcon;
}

export const SearchIcon = sized(Search);
export const HomeIcon = sized(House);
export const ClientIcon = sized(User);
export const UploadIcon = sized(Upload);
export const CatalogueIcon = sized(FileText);
export const DictionaryIcon = sized(BookOpen);
export const ChecklistIcon = sized(ListChecks);
export const ReviewIcon = sized(ClipboardCheck);
export const ShareIcon = sized(Share2);
export const DocumentIcon = sized(FileText);
export const CompassIcon = sized(Compass);
export const LogoutIcon = sized(LogOut);
export const CollapseIcon = sized(ChevronsLeft);
export const ExpandIcon = sized(ChevronsRight);
export const CloseIcon = sized(X);
export const ChevronIcon = sized(ChevronLeft);

export const EditIcon = Pencil;
export const ViewIcon = Eye;
export const DeleteIcon = Trash2;
export const AddIcon = Plus;
export const MoveUpIcon = ArrowUp;
export const MoveDownIcon = ArrowDown;

export const RUBRIC_ICONS: Record<string, LucideIcon> = {
  identity: IdCard,
  metadata: Tags,
  validity: CalendarCheck,
  retention: Hourglass,
  storage: Database,
  processing: ScanText,
  sensitivity: ShieldCheck,
  filenet: Link,
};

export const TYPE_STATUS_ICONS: Record<string, LucideIcon> = {
  BROUILLON: PencilLine,
  SOUMIS: Send,
  IN_REVIEW: Eye,
  PUBLIE: CircleCheck,
  DEPRECIE: TriangleAlert,
  RETIRE: Ban,
};

export const SENSITIVITY_ICONS: Record<string, LucideIcon> = {
  STANDARD: Shield,
  SENSIBLE: ShieldAlert,
  RESTREINT: Lock,
};

export const FAMILY_ICONS: Record<string, LucideIcon> = {
  IDENTITY: IdCard,
  INCOME: Wallet,
  ACCOUNT: Landmark,
  CREDIT: HandCoins,
  CONTRACT: FileSignature,
  COLLATERAL: House,
  COMPANY: Building2,
  MANDATE: UserCheck,
  LITIGATION: Gavel,
};

export const TYPE_ICONS: Record<string, LucideIcon> = {
  CIN: IdCard,
  PASSPORT: BookUser,
  RESIDENCE_PERMIT: Contact,
  PROOF_OF_ADDRESS: MapPinHouse,
  PAYSLIP: Banknote,
  SALARY_CERTIFICATE: FileBadge,
  TAX_NOTICE: ReceiptText,
  RIB: Landmark,
  ACCOUNT_STATEMENT: FileSpreadsheet,
  ACCOUNT_AGREEMENT: FileSignature,
  LOAN_OFFER: HandCoins,
  AMORTIZATION_SCHEDULE: CalendarRange,
  LAND_TITLE: House,
  TRADE_REGISTER_EXTRACT: Building2,
  POWER_OF_ATTORNEY: UserCheck,
  LITIGATION_FILE: Gavel,
};

export function typeIcon(code: string, family: string | null | undefined): LucideIcon {
  return TYPE_ICONS[code] ?? (family ? FAMILY_ICONS[family] : undefined) ?? FileText;
}

export function TypeIcon({
  code,
  family,
  className = "size-5 shrink-0",
}: {
  code: string;
  family?: string | null;
  className?: string;
}) {
  return createElement(typeIcon(code, family), { className });
}

export const PARTY_ICONS: Record<string, LucideIcon> = {
  CUSTOMER: User,
  PERSON: Contact,
  ACCOUNT: Wallet,
};

export const LIFECYCLE_ICONS: Record<string, LucideIcon> = {
  QUARANTINED: ShieldQuestion,
  ACTIVE: CircleCheck,
  TECHNICALLY_REJECTED: CircleX,
  SOFT_DELETED: Trash2,
  DELETED: Trash2,
  COLD_ARCHIVED: Snowflake,
  RESTORING: Archive,
  TEMPORARILY_ACTIVE: Archive,
  RETENTION_EXPIRED: Hourglass,
};

export function CodeIcon({
  icons,
  code,
  className = "size-3.5 shrink-0",
}: {
  icons: Record<string, LucideIcon>;
  code: string | null | undefined;
  className?: string;
}) {
  const Icon = code ? icons[code] : undefined;
  return Icon ? <Icon className={className} /> : null;
}

export function Chevron({ className = "end-3" }: { className?: string }) {
  return (
    <ChevronDown
      className={`pointer-events-none absolute top-1/2 size-4 -translate-y-1/2 text-gray-500 ${className}`}
    />
  );
}

export function Labelled({
  icons,
  code,
  children,
}: {
  icons: Record<string, LucideIcon>;
  code: string | null | undefined;
  children: ReactNode;
}) {
  return (
    <span className="inline-flex items-center gap-1.5">
      <CodeIcon icons={icons} code={code} />
      {children}
    </span>
  );
}
