import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { initialDocuments } from "@/mocks/data";
import { SijilStub } from "@/mocks/handlers";

const CONTRACT = readFileSync("../contracts/admin-channel.yaml", "utf8");
const METHODS = ["get", "put", "post", "delete", "patch"];

function contractOperations(): Set<string> {
  const found = new Set<string>();
  let path = "";
  for (const line of CONTRACT.split("\n")) {
    const pathLine = /^ {2}(\/\S+):\s*$/.exec(line);
    if (pathLine?.[1]) path = pathLine[1];
    const methodLine = /^ {4}(\w+):\s*$/.exec(line);
    if (methodLine?.[1] && METHODS.includes(methodLine[1])) {
      found.add(`${methodLine[1].toUpperCase()} ${path}`);
    }
  }
  return found;
}

function mockedOperations(): string[] {
  return new SijilStub()
    .handlers()
    .map((handler) => handler.info)
    .filter((info) => typeof info.path === "string" && info.path.startsWith("/api/"))
    .map((info) => `${String(info.method)} ${String(info.path).replace(/:(\w+)/g, "{$1}")}`);
}

function validityStatuses(): string[] {
  const line = /validityStatus: \{ enum: \[([^\]]+)\] \}/.exec(CONTRACT);
  return (line?.[1] ?? "").split(",").map((value) => value.trim());
}

describe("bouchons MSW et contrat admin-channel", () => {
  it("chaque route simulée est une opération du contrat", () => {
    const contract = contractOperations();

    expect(mockedOperations().filter((operation) => !contract.has(operation))).toEqual([]);
  });

  it("les documents d'essai couvrent chaque statut de validité du contrat", () => {
    const covered = new Set<string>(initialDocuments().map((document) => document.validityStatus));

    expect(validityStatuses().filter((status) => !covered.has(status))).toEqual([]);
  });
});
