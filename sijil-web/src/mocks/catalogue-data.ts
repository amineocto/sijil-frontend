import type { Definition, Schemas, TypeStatus } from "@/shared/api";

export interface MockVersion {
  version: number;
  status: TypeStatus;
  effectiveFrom: string | null;
  submittedBy: string | null;
  reviewedBy: string | null;
  reviewReason: string | null;
  definition: Definition;
  revision: number;
}

export interface MockType {
  code: string;
  family: string | null;
  ownerDomain: string;
  referentDomain: string;
  versions: MockVersion[];
  reuses: Schemas["Reuse"][];
}

export const SESSION: Schemas["Session"] = {
  user: "contributeur.demo",
  roles: ["catalogue-reader", "catalogue-contributor"],
  domains: ["eer"],
  vipDomainMember: false,
};

export const REVIEWER: Schemas["Session"] = {
  user: "reviseur.demo",
  roles: ["catalogue-reader", "catalogue-reviewer"],
  domains: [],
  vipDomainMember: false,
};

export const DOMAIN_ADMIN: Schemas["Session"] = {
  user: "admin-domaine.demo",
  roles: ["catalogue-reader", "catalogue-domain-admin"],
  domains: ["eer"],
  vipDomainMember: false,
};

export const DATA_OFFICE: Schemas["Session"] = {
  user: "data-office.demo",
  roles: ["catalogue-reader", "catalogue-data-office"],
  domains: [],
  vipDomainMember: false,
};

type Term = Schemas["MetadataTerm"];

function term(code: string, labelFr: string, terms: Partial<Term> = {}): Term {
  return {
    code,
    labelFr,
    labelAr: null,
    labelEn: null,
    definition: null,
    format: "TEXT",
    maxLength: null,
    pattern: null,
    values: [],
    minimum: null,
    maximum: null,
    personalData: "NONE",
    filenetProperty: null,
    status: "ACTIVE",
    revision: 0,
    updatedBy: "seed-adr-0038",
    updatedAt: "2026-11-25T10:00:00Z",
    ...terms,
  };
}

export function initialTerms(): Term[] {
  return [
    term("expirationDate", "Date d'expiration", {
      format: "DATE",
      definition: "Date au-delà de laquelle la pièce n'est plus valable.",
    }),
    term("endDate", "Date de fin", { format: "DATE", status: "DEPRECATED" }),
    term("amount", "Montant", { format: "NUMBER", minimum: 0 }),
    term("documentNumber", "Numéro de la pièce", { maxLength: 200, personalData: "PERSONAL" }),
    term("cinNumber", "Numéro de CIN", {
      pattern: "^[A-Z]{1,2}[0-9]{1,6}$",
      personalData: "PERSONAL",
    }),
    term("issuingCountry", "Pays d'émission", { format: "ENUM", values: ["MAR", "FRA", "ESP"] }),
    term("salaried", "Salarié", { format: "BOOLEAN" }),
  ];
}

export function initialSharing(): Schemas["TypeSharing"][] {
  return [
    {
      typeCode: "CIN",
      shared: true,
      decidedBy: "admin-domaine.demo",
      decidedAt: "2026-11-20T09:00:00Z",
      reason: "Pièce d'identité du portefeuille",
    },
    { typeCode: "RIB", shared: false, decidedBy: null, decidedAt: null, reason: null },
  ];
}

export const DOMAIN: Schemas["Domain"][] = [
  {
    code: "eer",
    label: "Entrée en relation",
    team: "Équipe EER",
    active: true,
  },
  {
    code: "home-loan",
    label: "Crédit immobilier",
    team: "Équipe crédit",
    active: true,
  },
];

export const COMPLETE_DEFINITION: Definition = {
  labels: { fr: "Carte d'identité nationale", ar: "البطاقة الوطنية للتعريف" },
  family: "IDENTITY",
  level: "PERSON",
  parties: { roles: ["HOLDER"] },
  metadataSchema: {
    type: "object",
    required: ["documentNumber"],
    properties: {
      documentNumber: { type: "string", title: "Numéro" },
      expirationDate: {
        type: "string",
        format: "date",
        title: "Date d'expiration",
      },
    },
  },
  validity: { expiresAt: "FROM_METADATA", field: "expirationDate" },
  retention: { startEvent: "END_OF_RELATIONSHIP", duration: "P10Y", onExpiry: "NONE" },
  storage: { bucket: "eer", lossyRecompression: false },
  versioning: { allowed: true, max: 20 },
  formats: ["application/pdf", "image/jpeg"],
  maxSizeMb: 10,
  origins: { channels: ["BRANCH"], domains: ["eer"] },
  processing: { ocr: true },
  sensitivity: "SENSITIVE",
  visibility: { portfolio: true, subsidiaries: false },
  reuse: { allowed: true },
  filenet: { documentClass: "EER_PER_DOC", typeValue: "CIN" },
};

export const REQUIRED_FOR_SUBMISSION = [
  "labels",
  "family",
  "level",
  "metadataSchema",
  "retention",
  "storage",
  "formats",
  "origins",
  "sensitivity",
] as const;

export function pendingChecksOf(
  definition: Record<string, unknown>,
): { field: string; code: string }[] {
  const missing = REQUIRED_FOR_SUBMISSION.filter((key) => !(key in definition)).map((key) => ({
    field: `definition/${key}`,
    code: "REQUIRED",
  }));
  const origins = definition["origins"] as Record<string, unknown> | undefined;
  const nested = origins
    ? (["channels", "domains"] as const)
        .filter((key) => !(key in origins))
        .map((key) => ({ field: `definition/origins/${key}`, code: "REQUIRED" }))
    : [];
  return [...missing, ...nested];
}

export function initialTypes(): MockType[] {
  const published: MockVersion = {
    version: 1,
    status: "PUBLISHED",
    effectiveFrom: "2026-01-01",
    submittedBy: "contributeur.demo",
    reviewedBy: "reviseur.demo",
    reviewReason: null,
    definition: COMPLETE_DEFINITION,
    revision: 3,
  };
  return [
    {
      code: "CIN",
      family: "IDENTITY",
      ownerDomain: "eer",
      referentDomain: "eer",
      versions: [
        {
          ...published,
          version: 2,
          status: "DRAFT",
          effectiveFrom: null,
          reviewedBy: null,
          reviewReason: "Préciser la base légale de la rétention.",
          definition: { ...COMPLETE_DEFINITION, maxSizeMb: 15 },
          revision: 1,
        },
        published,
      ],
      reuses: [
        {
          domain: "home-loan",
          purpose: "Pièce d'identité de l'emprunteur",
          declaredBy: "contributeur.credit",
          declaredAt: "2026-02-01T09:00:00Z",
        },
      ],
    },
    {
      code: "SALARY_CERTIFICATE",
      family: "INCOME",
      ownerDomain: "home-loan",
      referentDomain: "home-loan",
      versions: [
        {
          ...published,
          version: 2,
          status: "IN_REVIEW",
          effectiveFrom: null,
          submittedBy: "contributeur.credit",
          reviewedBy: null,
          definition: {
            ...COMPLETE_DEFINITION,
            labels: { fr: "Attestation de salaire" },
            family: "INCOME",
            maxSizeMb: 5,
          },
          revision: 2,
        },
        {
          ...published,
          definition: {
            ...COMPLETE_DEFINITION,
            labels: { fr: "Attestation de salaire" },
            family: "INCOME",
          },
        },
      ],
      reuses: [],
    },
    {
      code: "LOAN_OFFER",
      family: "CREDIT",
      ownerDomain: "home-loan",
      referentDomain: "home-loan",
      versions: [
        {
          ...published,
          definition: {
            ...COMPLETE_DEFINITION,
            labels: { fr: "Offre de prêt" },
            family: "CREDIT",
          },
        },
      ],
      reuses: [],
    },
    {
      code: "RIB",
      family: null,
      ownerDomain: "eer",
      referentDomain: "eer",
      versions: [
        {
          version: 1,
          status: "DRAFT",
          effectiveFrom: null,
          submittedBy: null,
          reviewedBy: null,
          reviewReason: null,
          definition: { labels: { fr: "Relevé d'identité bancaire" } },
          revision: 0,
        },
      ],
      reuses: [],
    },
  ];
}

export function initialRequirementSets(): Schemas["RequirementSet"][] {
  return [
    {
      code: "HOME_LOAN_INDIVIDUAL",
      version: 1,
      domain: "home-loan",
      status: "PUBLISHED",
      definition: {
        label: "Crédit immobilier particulier",
        requirements: [
          {
            id: "identite",
            label: "Pièce d'identité",
            anyOf: ["CIN", "PASSPORT"],
            for: { roles: ["HOLDER", "CO_HOLDER"] },
            freshness: "VALID_ON_DATE",
            minAssurance: "AUTO_CHECKED",
          },
        ],
      },
      draftedBy: "C0042",
      draftedAt: "2026-11-20T10:00:00Z",
      publishedBy: "R0007",
      publishedAt: "2026-11-21T10:00:00Z",
      etag: '"1-0"',
    },
    {
      code: "EER_OPENING",
      version: 1,
      domain: "eer",
      status: "DRAFT",
      definition: {
        label: "Ouverture de compte",
        requirements: [{ id: "identite", anyOf: ["CIN"], freshness: "VALID_ON_DATE" }],
      },
      draftedBy: "contributeur.demo",
      draftedAt: "2026-11-22T09:00:00Z",
      publishedBy: null,
      publishedAt: null,
      etag: '"1-0"',
    },
  ];
}

export function initialRetentionPolicies(): Schemas["RetentionPolicy"][] {
  const drafted = { draftedBy: "conformite.demo", draftedAt: "2026-11-20T10:00:00Z" };
  return [
    {
      code: "KYC_10Y",
      version: 2,
      status: "VALIDATED",
      startEvent: "END_OF_RELATIONSHIP",
      duration: "P10Y",
      coldAfter: "P2Y",
      onExpiry: "NONE",
      legalBasis: "Loi 43-05 relative à la lutte contre le blanchiment",
      ...drafted,
      validatedBy: "conformite.chef",
      validatedAt: "2026-11-21T10:00:00Z",
    },
    {
      code: "CREDIT_5Y",
      version: 1,
      status: "DRAFT",
      startEvent: "CONTRACT_END",
      duration: "P5Y",
      onExpiry: "NONE",
      legalBasis: "Projet en cours de rédaction",
      ...drafted,
    },
  ];
}
