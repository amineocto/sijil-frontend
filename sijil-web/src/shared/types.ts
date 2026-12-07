/** Formes rendues par le BFF, reprises de `contracts/sijil-api.yaml` et `sijil-catalogue.yaml`. */

export type PartyType = "CUSTOMER" | "PERSON" | "ACCOUNT";
export type PartyRole =
  "HOLDER" | "CO_HOLDER" | "GUARANTOR" | "PROXY" | "LEGAL_REPRESENTATIVE" | "OTHER";

export interface Party {
  type: PartyType;
  id: string;
  role: PartyRole;
}

export interface DocumentView {
  id: string;
  documentType: string;
  typeVersion: number;
  domain: string;
  status: string;
  sensitivity: "STANDARD" | "SENSITIVE" | "RESTRICTED";
  currentVersion: number;
  createdAt: string;
  parties: Party[];
  metadata: Record<string, unknown>;
  content: { mediaType: string; size: number; sha256: string };
  /** Écart entre le type déclaré et le type détecté par les traitements (lot 5). */
  verification?: { status: "TO_VERIFY"; detectedType?: string };
  /** Restitué dans le portefeuille client 360 (ADR 0025) ; fiche seulement. */
  sharedInPortfolio?: boolean;
}

/** Document trouvé en plein texte (forme `Document` de la façade, source Sijil). */
export interface FullTextItem {
  id: string;
  type: { code: string; label: string };
  parties?: { kind: PartyType; externalId: string; role: string }[];
  createdAt: string;
  expiresAt?: string | null;
  status?: "VALID" | "EXPIRED" | "TO_VERIFY" | "REJECTED";
  sensitivity: string;
  version?: number;
  source: { system: string; sijilId?: string };
}

export interface FullTextPage {
  items: FullTextItem[];
  page: { size: number; nextCursor?: string | null; hasMore: boolean; total?: number };
}

export interface DocumentPage {
  items: DocumentView[];
  page: { size: number; nextCursor?: string | null; hasMore: boolean };
}

export interface Version {
  number: number;
  receivedAt: string;
  status: "QUARANTINED" | "ACTIVE" | "TECHNICALLY_REJECTED";
  current: boolean;
  mediaType: string;
  size: number;
}

export interface MetadataRevision {
  number: number;
  metadata: Record<string, unknown>;
  reason?: string | null;
  author: string;
  revisedAt: string;
}

export interface Usage {
  domain: string;
  purpose: string;
  day: string;
  clientId: string;
}

export interface Items<T> {
  items: T[];
}

export interface Reception {
  id: string;
  status: string;
  lastVersion: number;
  pendingVersion: boolean;
  revision: number;
}

export interface TypeSummary {
  code: string;
  label?: string | null;
  family?: string | null;
}

/** Propriété du schéma de métadonnées d'un type (JSON Schema, sous-ensemble affiché). */
export interface MetadataProperty {
  type?: string;
  format?: string;
  title?: string;
  enum?: string[];
  maxLength?: number;
  minLength?: number;
  pattern?: string;
  minimum?: number;
  maximum?: number;
}

export interface MetadataSchema {
  required?: string[];
  properties?: Record<string, MetadataProperty>;
}

export interface TypeVersion {
  code: string;
  version: number;
  definition: {
    labels?: { fr?: string };
    formats?: string[];
    maxSizeMb?: number;
    origins?: { channels?: string[] };
    parties?: { roles?: PartyRole[] };
    metadataSchema?: MetadataSchema;
  };
}

export interface UploadSession {
  id: string;
  upload: { method: "PUT"; url: string; headers: Record<string, string> };
}
