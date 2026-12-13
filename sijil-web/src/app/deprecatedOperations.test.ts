import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";

const CONTRACT = "../contracts/admin-channel.yaml";
const SOURCES = "src";
const METHODS = ["get", "put", "post", "delete", "patch"];

interface Operation {
  method: string;
  path: string;
}

function deprecatedOperations(contract: string): Operation[] {
  const found: Operation[] = [];
  let path = "";
  let method = "";
  for (const line of contract.split("\n")) {
    const pathLine = /^ {2}(\/\S+):\s*$/.exec(line);
    if (pathLine?.[1]) path = pathLine[1];
    const methodLine = /^ {4}(\w+):\s*$/.exec(line);
    if (methodLine?.[1] && METHODS.includes(methodLine[1])) method = methodLine[1];
    if (/^ {6}deprecated:\s*true\s*$/.test(line)) {
      found.push({ method: method.toUpperCase(), path });
    }
  }
  return found;
}

function sourceFiles(directory: string): string[] {
  return readdirSync(directory, { withFileTypes: true }).flatMap((entry) => {
    const full = join(directory, entry.name);
    if (entry.isDirectory()) return sourceFiles(full);
    return /\.tsx?$/.test(entry.name) && !entry.name.endsWith(".d.ts") ? [full] : [];
  });
}

function callsOf(operation: Operation): RegExp {
  const path = operation.path.replace(/[{}]/g, "\\$&");
  return new RegExp(`api\\.${operation.method}\\(\\s*["'\`]${path}["'\`]`);
}

function mockedBy(operation: Operation): RegExp {
  const path = operation.path.replace(/\{[^}]+\}/g, ":[a-zA-Z]+");
  return new RegExp(`http\\.${operation.method.toLowerCase()}\\(\\s*["'\`]${path}["'\`]`);
}

describe("Opérations dépréciées du contrat du BFF", () => {
  const deprecated = deprecatedOperations(readFileSync(CONTRACT, "utf8"));

  it("lit les opérations marquées dépréciées", () => {
    const sample = [
      "paths:",
      "  /api/documents/{id}:",
      "    get:",
      "      operationId: getDocument",
      "    patch:",
      "      deprecated: true",
    ].join("\n");
    expect(deprecatedOperations(sample)).toEqual([
      { method: "PATCH", path: "/api/documents/{id}" },
    ]);
  });

  it("ne garde plus PATCH ni DELETE sur un document (3.0.0)", () => {
    const contract = readFileSync(CONTRACT, "utf8");
    const document = contract.slice(
      contract.indexOf("  /api/documents/{id}:\n"),
      contract.indexOf("  /api/documents/{id}/deletions:"),
    );
    expect(document).not.toMatch(/^ {4}(patch|delete):/m);
  });

  it("n'appelle ni ne simule aucune opération dépréciée", () => {
    const offenders = sourceFiles(SOURCES).flatMap((file) => {
      const code = readFileSync(file, "utf8");
      return deprecated
        .filter((operation) => callsOf(operation).test(code) || mockedBy(operation).test(code))
        .map((operation) => `${file} : ${operation.method} ${operation.path}`);
    });
    expect(offenders).toEqual([]);
  });
});
