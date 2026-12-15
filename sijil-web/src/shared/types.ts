import type { Schemas } from "@/shared/api";

export type PartyType = Schemas["Level"];
export type PartyRole = Schemas["Party"]["role"];
export type Party = Schemas["Party"];

export type DocumentView = Schemas["Document"];
export type DocumentPage = Schemas["DocumentPage"];
export type FullTextItem = Schemas["SearchDocument"];
export type FullTextPage = Schemas["SearchResponse"];
export type Version = Schemas["Version"];
export type MetadataRevision = Schemas["MetadataRevision"];
export type Usage = Schemas["UsagePage"]["items"][number];
export type Reception = Schemas["Reception"];
export type TypeSummary = Schemas["TypeSummary"];
export type UploadSession = Schemas["UploadSession"];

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

export interface TypeDefinition {
  labels?: { fr?: string };
  formats?: string[];
  maxSizeMb?: number;
  origins?: { channels?: string[] };
  parties?: { roles?: PartyRole[] };
  metadataSchema?: MetadataSchema;
  processing?: {
    ocr?: boolean;
    extraction?: string;
    prefill?: Record<string, string>;
  };
}

export type PublishedType = Omit<Schemas["TypeVersion"], "definition"> & {
  definition: TypeDefinition;
};
