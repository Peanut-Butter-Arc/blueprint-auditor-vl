/**
 * Fast iterative S-Expression parser for KiCad 6/7/8/9/10 `.kicad_pcb` files.
 * Avoids recursion limits and fragile multiline regexes on real-world boards.
 */

export type SExpr = string | SExpr[];

export function parseSExpr(source: string): SExpr[] {
  const root: SExpr[] = [];
  const stack: SExpr[][] = [root];
  const len = source.length;
  let i = 0;

  while (i < len) {
    const ch = source.charCodeAt(i);

    // Skip whitespace
    if (ch <= 32) {
      i++;
      continue;
    }

    // Open list '('
    if (ch === 40) {
      const list: SExpr[] = [];
      stack[stack.length - 1].push(list);
      stack.push(list);
      i++;
      continue;
    }

    // Close list ')'
    if (ch === 41) {
      if (stack.length > 1) {
        stack.pop();
      }
      i++;
      continue;
    }

    // Quoted string '"'
    if (ch === 34) {
      i++;
      let str = "";
      let start = i;
      while (i < len) {
        const c = source.charCodeAt(i);
        if (c === 92 && i + 1 < len) {
          // Backslash escape
          str += source.slice(start, i);
          const next = source[i + 1];
          if (next === "n") str += "\n";
          else if (next === "r") str += "\r";
          else if (next === "t") str += "\t";
          else str += next;
          i += 2;
          start = i;
          continue;
        }
        if (c === 34) {
          str += source.slice(start, i);
          i++;
          break;
        }
        i++;
      }
      stack[stack.length - 1].push(str);
      continue;
    }

    // Bare atom
    const start = i;
    while (i < len) {
      const c = source.charCodeAt(i);
      if (c <= 32 || c === 40 || c === 41 || c === 34) break;
      i++;
    }
    if (i > start) {
      stack[stack.length - 1].push(source.slice(start, i));
    }
  }

  return root;
}

export function isList(node: SExpr | undefined): node is SExpr[] {
  return Array.isArray(node);
}

export function tagOf(node: SExpr | undefined): string {
  return Array.isArray(node) && typeof node[0] === "string" ? node[0] : "";
}

export function findChild(list: SExpr[], tag: string): SExpr[] | undefined {
  for (let i = 1; i < list.length; i++) {
    const item = list[i];
    if (Array.isArray(item) && item[0] === tag) {
      return item;
    }
  }
  return undefined;
}

export function findChildren(list: SExpr[], tag: string): SExpr[][] {
  const out: SExpr[][] = [];
  for (let i = 1; i < list.length; i++) {
    const item = list[i];
    if (Array.isArray(item) && item[0] === tag) {
      out.push(item);
    }
  }
  return out;
}

export function numAt(list: SExpr[] | undefined, idx: number, fallback = 0): number {
  if (!list || idx >= list.length || typeof list[idx] !== "string") return fallback;
  const n = Number(list[idx]);
  return Number.isFinite(n) ? n : fallback;
}

export function strAt(list: SExpr[] | undefined, idx: number, fallback = ""): string {
  if (!list || idx >= list.length || typeof list[idx] !== "string") return fallback;
  return list[idx];
}
