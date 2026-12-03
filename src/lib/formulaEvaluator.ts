import { FormulaValidationResult } from "../types/reportTemplate";

export interface CodeOption {
  code: string;
  label: string;
  rowType: "HEAD" | "SUBHEAD";
}

/**
 * Tokenizes formula into words (codes), numbers, operators, and parentheses
 */
export function tokenizeFormula(formula: string): { type: string; value: string; pos: number }[] {
  const tokens: { type: string; value: string; pos: number }[] = [];
  let i = 0;
  const n = formula.length;

  while (i < n) {
    const ch = formula[i];
    if (/\s/.test(ch)) {
      i++;
      continue;
    }

    const start = i;
    if (ch === "+" || ch === "-" || ch === "*" || ch === "/") {
      tokens.push({ type: "OP", value: ch, pos: start });
      i++;
    } else if (ch === "(" || ch === ")") {
      tokens.push({ type: "PAREN", value: ch, pos: start });
      i++;
    } else if (/[a-zA-Z]/.test(ch)) {
      while (i < n && /[a-zA-Z0-9_]/.test(formula[i])) {
        i++;
      }
      tokens.push({ type: "CODE", value: formula.slice(start, i), pos: start });
    } else if (/[0-9]/.test(ch)) {
      while (i < n && /[0-9.]/.test(formula[i])) {
        i++;
      }
      tokens.push({ type: "CODE", value: formula.slice(start, i), pos: start });
    } else {
      tokens.push({ type: "UNKNOWN", value: ch, pos: start });
      i++;
    }
  }

  return tokens;
}

/**
 * Extracts all unique codes referenced in formula
 */
export function extractDependencies(formula: string): string[] {
  if (!formula || !formula.trim()) return [];
  const tokens = tokenizeFormula(formula);
  const deps: string[] = [];
  const seen = new Set<string>();

  for (const t of tokens) {
    if (t.type === "CODE" && !seen.has(t.value)) {
      seen.add(t.value);
      deps.push(t.value);
    }
  }
  return deps;
}

/**
 * Real-time formula syntax & reference validator
 */
export function validateFormula(
  formula: string,
  availableCodes?: Set<string>,
  parentHeadCode?: string
): FormulaValidationResult {
  const trimmed = formula.trim();
  if (!trimmed) {
    return { isValid: true, dependencies: [] };
  }

  const tokens = tokenizeFormula(trimmed);

  // Check for unknown characters
  const unknownTok = tokens.find((t) => t.type === "UNKNOWN");
  if (unknownTok) {
    return {
      isValid: false,
      error: `Invalid character '${unknownTok.value}' at position ${unknownTok.pos + 1}`,
      dependencies: [],
    };
  }

  // Parentheses balance check
  let parenDepth = 0;
  for (const t of tokens) {
    if (t.value === "(") parenDepth++;
    if (t.value === ")") {
      parenDepth--;
      if (parenDepth < 0) {
        return {
          isValid: false,
          error: "Unbalanced parentheses: extra closing ')'",
          dependencies: [],
        };
      }
    }
  }
  if (parenDepth !== 0) {
    return {
      isValid: false,
      error: "Unbalanced parentheses: missing closing ')'",
      dependencies: [],
    };
  }

  // Check operator placements
  let expectOperand = true;
  for (let idx = 0; idx < tokens.length; idx++) {
    const t = tokens[idx];
    if (t.type === "OP") {
      if (t.value === "-" && expectOperand) {
        // unary minus allowed
        continue;
      }
      if (expectOperand) {
        return {
          isValid: false,
          error: `Unexpected operator '${t.value}' at position ${t.pos + 1}`,
          dependencies: [],
        };
      }
      expectOperand = true;
    } else if (t.type === "CODE") {
      if (!expectOperand) {
        return {
          isValid: false,
          error: `Missing operator before code '${t.value}'`,
          dependencies: [],
        };
      }
      expectOperand = false;
    } else if (t.value === "(") {
      if (!expectOperand) {
        return {
          isValid: false,
          error: `Missing operator before '(' at position ${t.pos + 1}`,
          dependencies: [],
        };
      }
      expectOperand = true;
    } else if (t.value === ")") {
      if (expectOperand) {
        return {
          isValid: false,
          error: `Unexpected ')' at position ${t.pos + 1}`,
          dependencies: [],
        };
      }
      expectOperand = false;
    }
  }

  if (expectOperand) {
    return {
      isValid: false,
      error: "Incomplete formula: trailing operator or missing operand",
      dependencies: [],
    };
  }

  // Check dependencies exist
  const deps = extractDependencies(formula);
  if (availableCodes && availableCodes.size > 0) {
    for (const dep of deps) {
      if (!availableCodes.has(dep)) {
        return {
          isValid: false,
          error: `Unknown code reference '${dep}'`,
          dependencies: deps,
        };
      }
      // Self reference check
      if (parentHeadCode && dep.toUpperCase() === parentHeadCode.toUpperCase()) {
        return {
          isValid: false,
          error: `Circular reference: Head ${parentHeadCode} cannot reference itself`,
          dependencies: deps,
        };
      }
    }
  }

  return { isValid: true, dependencies: deps };
}

/**
 * Detects circular references across all heads
 */
export function detectCircularReferences(depsMap: Record<string, string[]>): {
  hasCycle: boolean;
  message?: string;
} {
  const white = 0;
  const gray = 1;
  const black = 2;

  const state: Record<string, number> = {};
  const path: string[] = [];

  for (const node of Object.keys(depsMap)) {
    state[node] = white;
  }

  function dfs(u: string): { hasCycle: boolean; message?: string } {
    state[u] = gray;
    path.push(u);

    const neighbors = depsMap[u] || [];
    for (const v of neighbors) {
      if (state[v] === gray) {
        const cycleIdx = path.indexOf(v);
        const cycleNodes = path.slice(cycleIdx).concat(v);
        return {
          hasCycle: true,
          message: `Circular reference detected: ${cycleNodes.join(" -> ")}`,
        };
      }
      if (state[v] === white) {
        const res = dfs(v);
        if (res.hasCycle) return res;
      }
    }

    path.pop();
    state[u] = black;
    return { hasCycle: false };
  }

  for (const node of Object.keys(depsMap)) {
    if (state[node] === white) {
      const res = dfs(node);
      if (res.hasCycle) return res;
    }
  }

  return { hasCycle: false };
}

/**
 * Formats expression badge string e.g. "(A)", "(C+D-E)", "(1+2+3)"
 */
export function formatExpressionBadge(formula?: string): string {
  if (!formula || !formula.trim()) return "";
  const clean = formula.replace(/\s+/g, "");
  if (clean.startsWith("(") && clean.endsWith(")")) return clean;
  return `(${clean})`;
}

/**
 * Evaluates formula with map of values
 */
export function evaluateFormula(formula: string, values: Record<string, number>): number {
  const trimmed = formula.trim();
  if (!trimmed) return 0;

  // Replace codes with values or 0
  const tokens = tokenizeFormula(trimmed);
  let expr = "";
  for (const t of tokens) {
    if (t.type === "CODE") {
      const val = values[t.value] !== undefined ? values[t.value] : (values[t.value.toUpperCase()] || 0);
      expr += String(val);
    } else {
      expr += t.value;
    }
  }

  try {
    // Safe evaluation of sanitized arithmetic expression (only numbers, operators, parens)
    if (!/^[\d\s+\-*/().]+$/.test(expr)) {
      return 0;
    }
    // eslint-disable-next-line no-new-func
    const fn = new Function(`return (${expr});`);
    const res = fn();
    return typeof res === "number" && !isNaN(res) ? res : 0;
  } catch {
    return 0;
  }
}
