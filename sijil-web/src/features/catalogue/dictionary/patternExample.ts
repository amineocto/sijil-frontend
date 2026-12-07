interface Piece {
  sample: (position: number) => string;
  count: number;
}

const LONGEST_SAMPLE = 8;
const OPEN_ENDED = { "+": 3, "*": 2, "?": 1 } as const;

function rangeSample(first: string, last: string): (position: number) => string {
  const start = first.charCodeAt(0);
  const span = last.charCodeAt(0) - start + 1;
  const offset = first === "0" ? 1 : 0;
  return (position) => String.fromCharCode(start + ((position + offset) % span));
}

function classSample(body: string): ((position: number) => string) | undefined {
  if (body.startsWith("^") || body === "") return undefined;
  const range = /^(.)-(.)/.exec(body);
  if (range) return rangeSample(range[1] ?? "", range[2] ?? "");
  if (body.startsWith("\\d")) return rangeSample("0", "9");
  const first = body.startsWith("\\") ? body.charAt(1) : body.charAt(0);
  return () => first;
}

function readAtom(
  pattern: string,
  at: number,
): { sample: Piece["sample"]; next: number } | undefined {
  const char = pattern.charAt(at);
  if ("()|".includes(char)) return undefined;
  if (char === "[") {
    const end = pattern.indexOf("]", at + 1);
    if (end < 0) return undefined;
    const sample = classSample(pattern.slice(at + 1, end));
    return sample && { sample, next: end + 1 };
  }
  if (char === "\\") {
    const escaped = pattern.charAt(at + 1);
    if (escaped === "d") return { sample: rangeSample("0", "9"), next: at + 2 };
    if (escaped === "w") return { sample: rangeSample("a", "z"), next: at + 2 };
    if (/[A-Za-z0-9]/.test(escaped)) return undefined;
    return { sample: () => escaped, next: at + 2 };
  }
  if (char === ".") return { sample: () => "x", next: at + 1 };
  return { sample: () => char, next: at + 1 };
}

function readCount(pattern: string, at: number): { count: number; next: number } {
  const char = pattern.charAt(at);
  if (char === "+" || char === "*" || char === "?") {
    return { count: OPEN_ENDED[char], next: at + 1 };
  }
  const braces = /^\{(\d+)(,(\d*))?\}/.exec(pattern.slice(at));
  if (!braces) return { count: 1, next: at };
  const least = Number(braces[1]);
  const most = braces[3] ? Number(braces[3]) : braces[2] ? least + 2 : least;
  return { count: Math.max(least, Math.min(most, LONGEST_SAMPLE)), next: at + braces[0].length };
}

function piecesOf(pattern: string): Piece[] | undefined {
  const pieces: Piece[] = [];
  let at = 0;
  while (at < pattern.length) {
    const atom = readAtom(pattern, at);
    if (!atom) return undefined;
    const { count, next } = readCount(pattern, atom.next);
    pieces.push({ sample: atom.sample, count });
    at = next;
  }
  return pieces;
}

export function patternExample(pattern: string): string | undefined {
  const body = pattern.replace(/^\^/, "").replace(/\$$/, "");
  const pieces = piecesOf(body);
  if (!pieces || pieces.length === 0) return undefined;
  const example = pieces
    .map(({ sample, count }) => Array.from({ length: count }, (_, i) => sample(i)).join(""))
    .join("");
  try {
    return new RegExp(pattern).test(example) ? example : undefined;
  } catch {
    return undefined;
  }
}
