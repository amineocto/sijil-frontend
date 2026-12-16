import type { Session } from "@/shared/session";
import type { DocumentView, PublishedType } from "@/shared/types";

export const CONTRIBUTOR: Session = {
  user: "T00002",
  profileCode: "ADVISOR",
  domains: ["eer"],
  roles: ["catalogue-contributor", "catalogue-reader", "sijil-contributor"],
  vipDomainMember: false,
};

export const READER: Session = {
  user: "L0001",
  profileCode: null,
  domains: [],
  roles: ["catalogue-reader", "sijil-reader"],
  vipDomainMember: false,
};

export const CIN: PublishedType = {
  code: "CIN",
  version: 2,
  status: "PUBLISHED",
  family: "IDENTITY",
  ownerDomain: "eer",
  referentDomain: "eer",
  definition: {
    labels: { fr: "Carte d'identité nationale" },
    formats: ["application/pdf", "image/png", "image/jpeg"],
    maxSizeMb: 5,
    origins: { channels: ["BRANCH"] },
    parties: { roles: ["HOLDER"] },
    metadataSchema: {
      required: ["documentNumber"],
      properties: {
        documentNumber: {
          type: "string",
          title: "Numéro",
          maxLength: 20,
          pattern: "^[A-Z]{1,2}[0-9]{1,6}$",
        },
        expirationDate: { type: "string", format: "date", title: "Date d'expiration" },
        nationality: { type: "string", title: "Nationalité", enum: ["MA", "FR", "ES"] },
        pages: { type: "integer", title: "Nombre de pages" },
        recto: { type: "boolean", title: "Recto seulement" },
      },
    },
  },
};

export function initialDocuments(): DocumentView[] {
  return [
    {
      ...document("2f1c2a54-7c1e-4a3b-9d55-0b2f5e9b1a11", "eer", "SENSITIVE", {
        documentNumber: "AB12345",
      }),
      validityStatus: "TO_VERIFY",
      verification: { status: "TO_VERIFY", detectedType: "PASSPORT" },
      sharedInPortfolio: false,
    },
    {
      ...document("7b0e9f3a-1c2d-4e5f-8a9b-0c1d2e3f4a5b", "home-loan", "STANDARD", {
        documentNumber: "CD67890",
      }),
      sharedInPortfolio: true,
    },
    {
      ...document("4d2e8c16-3a5b-4f7c-9e1d-2b3c4d5e6f70", "eer", "STANDARD", {
        documentNumber: "EF24680",
        expirationDate: "2025-06-30",
      }),
      validityStatus: "EXPIRED",
      parties: [{ kind: "CUSTOMER", id: "CLI-77", role: "HOLDER" }],
    },
    {
      ...document("9a8b7c6d-5e4f-4a3b-8c2d-1e0f9a8b7c6d", "eer", "STANDARD", {
        documentNumber: "GH13579",
      }),
      validityStatus: "REJECTED",
      parties: [{ kind: "CUSTOMER", id: "CLI-77", role: "HOLDER" }],
    },
  ];
}

export function document(
  id: string,
  domain: string,
  sensitivity: DocumentView["sensitivity"],
  metadata: Record<string, unknown>,
): DocumentView {
  return {
    id,
    documentType: { code: "CIN", label: "Carte d'identité nationale" },
    typeVersion: 2,
    domain,
    lifecycleStatus: "ACTIVE",
    validityStatus: "VALID",
    ...dueDate(metadata),
    sensitivity,
    currentVersion: 1,
    createdAt: "2026-11-12T09:30:00Z",
    parties: [{ kind: "CUSTOMER", id: "CLI-42", role: "HOLDER" }],
    metadata,
    content: { mediaType: "application/pdf", size: 48_213, sha256: "0".repeat(64) },
    vip: false,
  };
}

export function dueDate(metadata: Record<string, unknown>): { expiresAt?: string } {
  const value = metadata["expirationDate"];
  return typeof value === "string" && /^\d{4}-\d{2}-\d{2}$/.test(value) ? { expiresAt: value } : {};
}
