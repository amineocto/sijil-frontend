import { useQuery } from "@tanstack/react-query";
import { api, call, type Schemas } from "@/shared/api";
import { noteSignedInUser } from "@/shared/storedWork";

export type Session = Schemas["Session"];

export function useSession() {
  return useQuery({
    queryKey: ["session"],
    queryFn: async () => {
      const session = await call(api.GET("/api/session"));
      noteSignedInUser(session.user);
      return session;
    },
    staleTime: Infinity,
  });
}

const DOCUMENT_READER_ROLES = ["sijil-reader", "sijil-contributor", "sijil-admin"];

export function canReadDocuments(session: Session | undefined): boolean {
  return session?.roles.some((role) => DOCUMENT_READER_ROLES.includes(role)) ?? false;
}

export function canContribute(session: Session | undefined, domain?: string): boolean {
  if (!session?.roles.includes("sijil-contributor")) return false;
  return domain === undefined || session.domains.includes(domain);
}

export function isVipDomainMember(session: Session | undefined): boolean {
  return session?.vipDomainMember === true;
}

export function canChangeVipMarker(session: Session | undefined): boolean {
  return isVipDomainMember(session) && canContribute(session);
}

export function canBreakGlass(session: Session | undefined): boolean {
  return session?.roles.includes("sijil-break-glass") ?? false;
}

export function canSeeCatalogue(session: Session | undefined): boolean {
  return session?.roles.some((role) => role.startsWith("catalogue-")) ?? false;
}

export function canContributeToCatalogue(session: Session | undefined, domain?: string): boolean {
  if (!session?.roles.includes("catalogue-contributor")) return false;
  return domain === undefined || session.domains.includes(domain);
}

export function canAdministerSharing(session: Session | undefined): boolean {
  return session?.roles.includes("catalogue-domain-admin") ?? false;
}

export function canGovernDictionary(session: Session | undefined): boolean {
  return session?.roles.includes("catalogue-data-office") ?? false;
}

export function canReview(session: Session | undefined): boolean {
  return session?.roles.includes("catalogue-reviewer") ?? false;
}
