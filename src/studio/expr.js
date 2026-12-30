/**
 * Safe Parametric Expression & Sizing-Rule Engine for Generator Studio
 * Pure ES module (Node + browser compatible, zero DOM dependencies, zero eval()).
 *
 * Supports:
 * - Arithmetic: +, -, *, /, unary +/-, parentheses
 * - Packaging math helpers: min(...), max(...), round(x), floor(x), ceil(x), abs(x), clamp(x, lo, hi)
 * - 3 designer-friendly rule modes:
 *     1. fixed:   { mode: 'fixed', value: 15 }
 *     2. formula: { mode: 'formula', expr: '0.5 * W + 7.5', minExpr: '', maxExpr: '0.5 * L' }
 *     3. tiers:   { mode: 'tiers', param: 'L', tiers: [{ max: 95, expr: '13' }], elseExpr: '20', minExpr: '', maxExpr: '' }
 */

import { roundHalfUp, round3 } from '../primitives.js';

export const ALLOWED_FUNCS = {
  min: { minArgs: 1, maxArgs: 16 },
  max: { minArgs: 1, maxArgs: 16 },
  round: { minArgs: 1, maxArgs: 1 },
  floor: { minArgs: 1, maxArgs: 1 },
  ceil: { minArgs: 1, maxArgs: 1 },
  abs: { minArgs: 1, maxArgs: 1 },
  clamp: { minArgs: 3, maxArgs: 3 },
  sqrt: { minArgs: 1, maxArgs: 1 },
  hypot: { minArgs: 2, maxArgs: 4 },
  pow: { minArgs: 2, maxArgs: 2 },
  sin: { minArgs: 1, maxArgs: 1 },
  cos: { minArgs: 1, maxArgs: 1 },
  tan: { minArgs: 1, maxArgs: 1 },
  asin: { minArgs: 1, maxArgs: 1 },
  acos: { minArgs: 1, maxArgs: 1 },
  atan: { minArgs: 1, maxArgs: 1 },
  atan2: { minArgs: 2, maxArgs: 2 },
  sind: { minArgs: 1, maxArgs: 1 },
  cosd: { minArgs: 1, maxArgs: 1 },
  tand: { minArgs: 1, maxArgs: 1 },
  asind: { minArgs: 1, maxArgs: 1 },
  acosd: { minArgs: 1, maxArgs: 1 },
  atand: { minArgs: 1, maxArgs: 1 },
  atan2d: { minArgs: 2, maxArgs: 2 },
  deg: { minArgs: 1, maxArgs: 1 },
  rad: { minArgs: 1, maxArgs: 1 },
  ifgt: { minArgs: 4, maxArgs: 4 },
  ifge: { minArgs: 4, maxArgs: 4 },
  iflt: { minArgs: 4, maxArgs: 4 },
  ifle: { minArgs: 4, maxArgs: 4 },
  ifeq: { minArgs: 4, maxArgs: 4 }
};

export const BUILTIN_CONSTANTS = {
  PI: Math.PI,
  pi: Math.PI
};

function sanitizeExprText(raw) {
  return String(raw ?? '')
    .replace(/×/g, '*')
    .replace(/÷/g, '/')
    .replace(/−/g, '-')
    .trim();
}

/**
 * Tokenize an arithmetic expression into typed tokens.
 */
export function tokenizeExpr(raw) {
  const src = sanitizeExprText(raw);
  const tokens = [];
  let i = 0;

  while (i < src.length) {
    const ch = src[i];
    if (/\s/.test(ch)) {
      i++;
      continue;
    }

    if (ch === '+' || ch === '-' || ch === '*' || ch === '/') {
      tokens.push({ type: 'op', value: ch, pos: i });
      i++;
      continue;
    }

    if (ch === '(' || ch === ')' || ch === ',') {
      tokens.push({ type: 'punct', value: ch, pos: i });
      i++;
      continue;
    }

    if ((ch >= '0' && ch <= '9') || ch === '.') {
      let start = i;
      let dotCount = 0;
      while (i < src.length && ((src[i] >= '0' && src[i] <= '9') || src[i] === '.')) {
        if (src[i] === '.') dotCount++;
        i++;
      }
      const numStr = src.slice(start, i);
      if (dotCount > 1 || numStr === '.') {
        return { ok: false, tokens: [], error: `Angka tidak valid "${numStr}" pada posisi ${start + 1}` };
      }
      const val = Number(numStr);
      if (!Number.isFinite(val)) {
        return { ok: false, tokens: [], error: `Angka di luar batas "${numStr}"` };
      }
      tokens.push({ type: 'num', value: val, pos: start });
      continue;
    }

    if ((ch >= 'a' && ch <= 'z') || (ch >= 'A' && ch <= 'Z') || ch === '_') {
      let start = i;
      while (
        i < src.length &&
        ((src[i] >= 'a' && src[i] <= 'z') ||
          (src[i] >= 'A' && src[i] <= 'Z') ||
          (src[i] >= '0' && src[i] <= '9') ||
          src[i] === '_')
      ) {
        i++;
      }
      const ident = src.slice(start, i);
      tokens.push({ type: 'ident', value: ident, pos: start });
      continue;
    }

    return { ok: false, tokens: [], error: `Karakter tidak dikenali "${ch}" pada posisi ${i + 1}` };
  }

  return { ok: true, tokens, error: null };
}

/**
 * Parse expression string into a safe AST.
 * @param {string} raw
 * @returns {{ ok: boolean, ast: Object|null, vars: Array<string>, error: string|null }}
 */
export function parseExpr(raw) {
  const cleaned = sanitizeExprText(raw);
  if (!cleaned) {
    return { ok: false, ast: null, vars: [], error: 'Rumus tidak boleh kosong' };
  }

  const tokRes = tokenizeExpr(cleaned);
  if (!tokRes.ok) {
    return { ok: false, ast: null, vars: [], error: tokRes.error };
  }

  const tokens = tokRes.tokens;
  if (tokens.length === 0) {
    return { ok: false, ast: null, vars: [], error: 'Rumus tidak boleh kosong' };
  }

  let idx = 0;
  const usedVars = new Set();

  const peek = () => tokens[idx] || null;
  const consume = () => tokens[idx++] || null;

  function parseAddSub() {
    let left = parseMulDiv();
    while (peek() && peek().type === 'op' && (peek().value === '+' || peek().value === '-')) {
      const op = consume().value;
      const right = parseMulDiv();
      left = { kind: 'binary', op, left, right };
    }
    return left;
  }

  function parseMulDiv() {
    let left = parseUnary();
    while (peek() && peek().type === 'op' && (peek().value === '*' || peek().value === '/')) {
      const op = consume().value;
      const right = parseUnary();
      left = { kind: 'binary', op, left, right };
    }
    return left;
  }

  function parseUnary() {
    const t = peek();
    if (t && t.type === 'op' && (t.value === '+' || t.value === '-')) {
      consume();
      const arg = parseUnary();
      return t.value === '-' ? { kind: 'unary', op: '-', arg } : arg;
    }
    return parsePrimary();
  }

  function parsePrimary() {
    const t = peek();
    if (!t) {
      throw new Error('Rumus belum selesai di akhir teks');
    }

    if (t.type === 'num') {
      consume();
      return { kind: 'num', value: t.value };
    }

    if (t.type === 'ident') {
      consume();
      const next = peek();
      if (next && next.type === 'punct' && next.value === '(') {
        consume(); // '('
        const fnName = t.value.toLowerCase();
        const spec = ALLOWED_FUNCS[fnName];
        if (!spec) {
          throw new Error(`Fungsi "${t.value}" tidak didukung (gunakan min, max, round, floor, ceil, abs, clamp, sqrt, hypot, pow, sin/cos/tan/atan/atan2, sind/cosd/tand/atand/atan2d, deg, rad, ifgt, ifge, iflt, ifle, ifeq)`);
        }
        const args = [];
        if (peek() && !(peek().type === 'punct' && peek().value === ')')) {
          args.push(parseAddSub());
          while (peek() && peek().type === 'punct' && peek().value === ',') {
            consume();
            args.push(parseAddSub());
          }
        }
        const closeTok = consume();
        if (!closeTok || closeTok.type !== 'punct' || closeTok.value !== ')') {
          throw new Error(`Kurung tutup ")" kurang pada fungsi ${t.value}(...)`);
        }
        if (args.length < spec.minArgs || args.length > spec.maxArgs) {
          throw new Error(`Fungsi ${fnName}() membutuhkan ${spec.minArgs === spec.maxArgs ? spec.minArgs : `${spec.minArgs}..${spec.maxArgs}`} argumen`);
        }
        return { kind: 'call', name: fnName, args };
      }

      usedVars.add(t.value);
      return { kind: 'var', name: t.value };
    }

    if (t.type === 'punct' && t.value === '(') {
      consume();
      const inner = parseAddSub();
      const closeTok = consume();
      if (!closeTok || closeTok.type !== 'punct' || closeTok.value !== ')') {
        throw new Error('Kurung tutup ")" belum lengkap');
      }
      return inner;
    }

    throw new Error(`Token tidak terduga "${t.value}" pada posisi ${(t.pos ?? 0) + 1}`);
  }

  try {
    const ast = parseAddSub();
    if (idx < tokens.length) {
      const rem = tokens[idx];
      return {
        ok: false,
        ast: null,
        vars: [],
        error: `Bagian "${rem.value}" tidak memiliki operator penghubung pada posisi ${(rem.pos ?? 0) + 1}`
      };
    }
    return { ok: true, ast, vars: Array.from(usedVars), error: null };
  } catch (err) {
    return { ok: false, ast: null, vars: [], error: err.message || 'Rumus tidak valid' };
  }
}

/**
 * Evaluate a parsed AST with variable scope.
 */
export function evalAst(ast, scope = {}) {
  if (!ast) return 0;
  switch (ast.kind) {
    case 'num':
      return ast.value;
    case 'var': {
      if (Object.hasOwn(BUILTIN_CONSTANTS, ast.name)) {
        return BUILTIN_CONSTANTS[ast.name];
      }
      const val = Number(scope[ast.name]);
      return Number.isFinite(val) ? val : 0;
    }
    case 'unary': {
      const v = evalAst(ast.arg, scope);
      return ast.op === '-' ? -v : v;
    }
    case 'binary': {
      const l = evalAst(ast.left, scope);
      const r = evalAst(ast.right, scope);
      if (ast.op === '+') return l + r;
      if (ast.op === '-') return l - r;
      if (ast.op === '*') return l * r;
      if (ast.op === '/') return Math.abs(r) < 1e-12 ? 0 : l / r;
      return 0;
    }
    case 'call': {
      const vals = ast.args.map(a => evalAst(a, scope));
      const toRad = d => (d * Math.PI) / 180;
      const toDeg = r => (r * 180) / Math.PI;
      const clamp1 = x => Math.max(-1, Math.min(1, x));
      switch (ast.name) {
        case 'min': return Math.min(...vals);
        case 'max': return Math.max(...vals);
        case 'round': return roundHalfUp(vals[0]);
        case 'floor': return Math.floor(vals[0]);
        case 'ceil': return Math.ceil(vals[0]);
        case 'abs': return Math.abs(vals[0]);
        case 'clamp': return Math.max(vals[1], Math.min(vals[2], vals[0]));
        case 'sqrt': return Math.sqrt(Math.max(0, vals[0]));
        case 'hypot': return Math.hypot(...vals);
        case 'pow': return Math.pow(vals[0], vals[1]);
        case 'sin': return Math.sin(vals[0]);
        case 'cos': return Math.cos(vals[0]);
        case 'tan': return Math.tan(vals[0]);
        case 'asin': return Math.asin(clamp1(vals[0]));
        case 'acos': return Math.acos(clamp1(vals[0]));
        case 'atan': return Math.atan(vals[0]);
        case 'atan2': return Math.atan2(vals[0], vals[1]);
        case 'sind': return Math.sin(toRad(vals[0]));
        case 'cosd': return Math.cos(toRad(vals[0]));
        case 'tand': return Math.tan(toRad(vals[0]));
        case 'asind': return toDeg(Math.asin(clamp1(vals[0])));
        case 'acosd': return toDeg(Math.acos(clamp1(vals[0])));
        case 'atand': return toDeg(Math.atan(vals[0]));
        case 'atan2d': return toDeg(Math.atan2(vals[0], vals[1]));
        case 'deg': return toDeg(vals[0]);
        case 'rad': return toRad(vals[0]);
        case 'ifgt': return vals[0] > vals[1] ? vals[2] : vals[3];
        case 'ifge': return vals[0] >= vals[1] ? vals[2] : vals[3];
        case 'iflt': return vals[0] < vals[1] ? vals[2] : vals[3];
        case 'ifle': return vals[0] <= vals[1] ? vals[2] : vals[3];
        case 'ifeq': return Math.abs(vals[0] - vals[1]) < 1e-9 ? vals[2] : vals[3];
        default: return 0;
      }
    }
    default:
      return 0;
  }
}

/**
 * Evaluate an expression string safely, returning fallback on error or non-finite result.
 */
export function evalExpr(exprStr, scope = {}, fallback = 0) {
  if (typeof exprStr === 'number') {
    return Number.isFinite(exprStr) ? exprStr : fallback;
  }
  const parsed = parseExpr(exprStr);
  if (!parsed.ok) return fallback;
  const val = evalAst(parsed.ast, scope);
  return Number.isFinite(val) ? val : fallback;
}

/**
 * Normalize shorthand (number / string / partial object) into canonical rule object.
 */
export function normalizeRule(rule, fallback = 0) {
  if (typeof rule === 'number') {
    return { mode: 'fixed', value: Number.isFinite(rule) ? rule : fallback };
  }
  if (typeof rule === 'string') {
    const trimmed = sanitizeExprText(rule);
    if (!trimmed) return { mode: 'fixed', value: fallback };
    if (/^[+-]?(?:\d+\.?\d*|\.\d+)$/.test(trimmed)) {
      return { mode: 'fixed', value: Number(trimmed) };
    }
    return { mode: 'formula', expr: trimmed, minExpr: '', maxExpr: '' };
  }
  if (!rule || typeof rule !== 'object') {
    return { mode: 'fixed', value: fallback };
  }

  if (rule.mode === 'tiers') {
    const tiers = Array.isArray(rule.tiers)
      ? rule.tiers
          .map(t => ({
            max: Number.isFinite(Number(t?.max)) ? Number(t.max) : 100,
            expr: sanitizeExprText(t?.expr ?? fallback) || String(fallback)
          }))
          .sort((a, b) => a.max - b.max)
      : [];
    return {
      mode: 'tiers',
      param: String(rule.param || 'L').trim() || 'L',
      tiers,
      elseExpr: sanitizeExprText(rule.elseExpr ?? fallback) || String(fallback),
      minExpr: sanitizeExprText(rule.minExpr ?? ''),
      maxExpr: sanitizeExprText(rule.maxExpr ?? '')
    };
  }

  if (rule.mode === 'formula') {
    return {
      mode: 'formula',
      expr: sanitizeExprText(rule.expr ?? fallback) || String(fallback),
      minExpr: sanitizeExprText(rule.minExpr ?? ''),
      maxExpr: sanitizeExprText(rule.maxExpr ?? '')
    };
  }

  const numVal = Number(rule.value);
  return {
    mode: 'fixed',
    value: Number.isFinite(numVal) ? numVal : fallback
  };
}

/**
 * Apply optional minExpr / maxExpr clamps to a raw evaluated value.
 */
function applyRuleClamps(val, norm, scope) {
  let out = val;
  if (norm.minExpr) {
    const lo = evalExpr(norm.minExpr, scope, NaN);
    if (Number.isFinite(lo)) out = Math.max(lo, out);
  }
  if (norm.maxExpr) {
    const hi = evalExpr(norm.maxExpr, scope, NaN);
    if (Number.isFinite(hi)) out = Math.min(hi, out);
  }
  return out;
}

/**
 * Evaluate any normalized or raw sizing rule with scope.
 */
export function evalRule(rule, scope = {}, fallback = 0) {
  const norm = normalizeRule(rule, fallback);
  if (norm.mode === 'fixed') {
    return Number.isFinite(norm.value) ? norm.value : fallback;
  }

  if (norm.mode === 'formula') {
    const raw = evalExpr(norm.expr, scope, fallback);
    const clamped = applyRuleClamps(raw, norm, scope);
    return Number.isFinite(clamped) ? clamped : fallback;
  }

  if (norm.mode === 'tiers') {
    const paramVal = Number(scope[norm.param] ?? 0);
    let chosenExpr = norm.elseExpr;
    for (const tier of norm.tiers) {
      if (paramVal <= tier.max) {
        chosenExpr = tier.expr;
        break;
      }
    }
    const raw = evalExpr(chosenExpr, scope, fallback);
    const clamped = applyRuleClamps(raw, norm, scope);
    return Number.isFinite(clamped) ? clamped : fallback;
  }

  return fallback;
}

/**
 * Validate an expression string and optionally check referenced variable names.
 */
export function validateExpr(exprStr, allowedVars = null) {
  const parsed = parseExpr(exprStr);
  if (!parsed.ok) return { ok: false, error: parsed.error, vars: [] };
  if (allowedVars) {
    const allowSet = allowedVars instanceof Set ? allowedVars : new Set(allowedVars);
    for (const v of parsed.vars) {
      if (Object.hasOwn(BUILTIN_CONSTANTS, v)) continue;
      if (!allowSet.has(v)) {
        return {
          ok: false,
          error: `Variabel "${v}" tidak dikenal. Variabel tersedia: ${Array.from(allowSet).join(', ')}`,
          vars: parsed.vars
        };
      }
    }
  }
  return { ok: true, error: null, vars: parsed.vars };
}

/**
 * Validate a sizing rule object.
 */
export function validateRule(rule, allowedVars = null) {
  const norm = normalizeRule(rule, 0);
  if (norm.mode === 'fixed') {
    if (!Number.isFinite(norm.value)) {
      return { ok: false, error: 'Nilai angka tetap tidak valid' };
    }
    return { ok: true, error: null };
  }

  const checkClamp = () => {
    if (norm.minExpr) {
      const rMin = validateExpr(norm.minExpr, allowedVars);
      if (!rMin.ok) return { ok: false, error: `Batas Min: ${rMin.error}` };
    }
    if (norm.maxExpr) {
      const rMax = validateExpr(norm.maxExpr, allowedVars);
      if (!rMax.ok) return { ok: false, error: `Batas Maks: ${rMax.error}` };
    }
    return { ok: true, error: null };
  };

  if (norm.mode === 'formula') {
    const res = validateExpr(norm.expr, allowedVars);
    if (!res.ok) return res;
    return checkClamp();
  }

  if (norm.mode === 'tiers') {
    if (allowedVars) {
      const allowSet = allowedVars instanceof Set ? allowedVars : new Set(allowedVars);
      if (!allowSet.has(norm.param)) {
        return { ok: false, error: `Parameter tabel "${norm.param}" tidak dikenal` };
      }
    }
    for (let i = 0; i < norm.tiers.length; i++) {
      const t = norm.tiers[i];
      if (!Number.isFinite(t.max)) {
        return { ok: false, error: `Batas ukuran baris ke-${i + 1} tidak valid` };
      }
      const rTier = validateExpr(t.expr, allowedVars);
      if (!rTier.ok) return { ok: false, error: `Baris tabel ke-${i + 1}: ${rTier.error}` };
    }
    const rElse = validateExpr(norm.elseExpr, allowedVars);
    if (!rElse.ok) return { ok: false, error: `Nilai default tabel: ${rElse.error}` };
    return checkClamp();
  }

  return { ok: true, error: null };
}

const PRECEDENCE = { '+': 1, '-': 1, '*': 2, '/': 2 };

function astToJS(ast, scopePrefix = '', parentPrec = 0, isRightChild = false) {
  if (!ast) return '0';
  switch (ast.kind) {
    case 'num':
      return String(ast.value);
    case 'var':
      if (Object.hasOwn(BUILTIN_CONSTANTS, ast.name)) return 'Math.PI';
      return scopePrefix ? `${scopePrefix}.${ast.name}` : ast.name;
    case 'unary':
      return `-${astToJS(ast.arg, scopePrefix, 3)}`;
    case 'binary': {
      const prec = PRECEDENCE[ast.op] || 1;
      const l = astToJS(ast.left, scopePrefix, prec, false);
      const r = astToJS(ast.right, scopePrefix, prec, true);
      const expr = `${l} ${ast.op} ${r}`;
      const needParens =
        prec < parentPrec ||
        (prec === parentPrec && isRightChild && (ast.op === '-' || ast.op === '/'));
      return needParens ? `(${expr})` : expr;
    }
    case 'call': {
      const args = ast.args.map(a => astToJS(a, scopePrefix, 0));
      switch (ast.name) {
        case 'min': return `Math.min(${args.join(', ')})`;
        case 'max': return `Math.max(${args.join(', ')})`;
        case 'round': return `Math.floor((${args[0]}) + 0.5)`;
        case 'floor': return `Math.floor(${args[0]})`;
        case 'ceil': return `Math.ceil(${args[0]})`;
        case 'abs': return `Math.abs(${args[0]})`;
        case 'clamp': return `Math.max(${args[1]}, Math.min(${args[2]}, ${args[0]}))`;
        case 'sqrt': return `Math.sqrt(Math.max(0, ${args[0]}))`;
        case 'hypot': return `Math.hypot(${args.join(', ')})`;
        case 'pow': return `Math.pow(${args[0]}, ${args[1]})`;
        case 'sin': return `Math.sin(${args[0]})`;
        case 'cos': return `Math.cos(${args[0]})`;
        case 'tan': return `Math.tan(${args[0]})`;
        case 'asin': return `Math.asin(Math.max(-1, Math.min(1, ${args[0]})))`;
        case 'acos': return `Math.acos(Math.max(-1, Math.min(1, ${args[0]})))`;
        case 'atan': return `Math.atan(${args[0]})`;
        case 'atan2': return `Math.atan2(${args[0]}, ${args[1]})`;
        case 'sind': return `Math.sin((${args[0]}) * Math.PI / 180)`;
        case 'cosd': return `Math.cos((${args[0]}) * Math.PI / 180)`;
        case 'tand': return `Math.tan((${args[0]}) * Math.PI / 180)`;
        case 'asind': return `(Math.asin(Math.max(-1, Math.min(1, ${args[0]}))) * 180 / Math.PI)`;
        case 'acosd': return `(Math.acos(Math.max(-1, Math.min(1, ${args[0]}))) * 180 / Math.PI)`;
        case 'atand': return `(Math.atan(${args[0]}) * 180 / Math.PI)`;
        case 'atan2d': return `(Math.atan2(${args[0]}, ${args[1]}) * 180 / Math.PI)`;
        case 'deg': return `((${args[0]}) * 180 / Math.PI)`;
        case 'rad': return `((${args[0]}) * Math.PI / 180)`;
        case 'ifgt': return `((${args[0]}) > (${args[1]}) ? (${args[2]}) : (${args[3]}))`;
        case 'ifge': return `((${args[0]}) >= (${args[1]}) ? (${args[2]}) : (${args[3]}))`;
        case 'iflt': return `((${args[0]}) < (${args[1]}) ? (${args[2]}) : (${args[3]}))`;
        case 'ifle': return `((${args[0]}) <= (${args[1]}) ? (${args[2]}) : (${args[3]}))`;
        case 'ifeq': return `(Math.abs((${args[0]}) - (${args[1]})) < 1e-9 ? (${args[2]}) : (${args[3]}))`;
        default: return '0';
      }
    }
    default:
      return '0';
  }
}

/**
 * Compile an expression string into clean readable JavaScript code.
 */
export function compileExprToJS(exprStr, scopePrefix = '') {
  const parsed = parseExpr(exprStr);
  if (!parsed.ok) return '0';
  return astToJS(parsed.ast, scopePrefix);
}

/**
 * Compile any rule object into clean readable JavaScript code.
 */
export function compileRuleToJS(rule, scopePrefix = '') {
  const norm = normalizeRule(rule, 0);
  let core = '0';

  if (norm.mode === 'fixed') {
    return String(round3(norm.value));
  }

  if (norm.mode === 'formula') {
    core = compileExprToJS(norm.expr, scopePrefix);
  } else if (norm.mode === 'tiers') {
    const pRef = scopePrefix ? `${scopePrefix}.${norm.param}` : norm.param;
    let acc = compileExprToJS(norm.elseExpr, scopePrefix);
    for (let i = norm.tiers.length - 1; i >= 0; i--) {
      const t = norm.tiers[i];
      const tJS = compileExprToJS(t.expr, scopePrefix);
      acc = `(${pRef} <= ${t.max} ? ${tJS} : ${acc})`;
    }
    core = acc;
  }

  if (norm.minExpr) {
    core = `Math.max(${compileExprToJS(norm.minExpr, scopePrefix)}, ${core})`;
  }
  if (norm.maxExpr) {
    core = `Math.min(${compileExprToJS(norm.maxExpr, scopePrefix)}, ${core})`;
  }
  return core;
}

/**
 * Short human-readable summary of a rule for UI labels/badges.
 */
export function describeRuleHuman(rule) {
  const norm = normalizeRule(rule, 0);
  if (norm.mode === 'fixed') {
    return `${round3(norm.value)} mm`;
  }
  const bounds = [];
  if (norm.minExpr) bounds.push(`min ${norm.minExpr}`);
  if (norm.maxExpr) bounds.push(`maks ${norm.maxExpr}`);
  const boundSuffix = bounds.length ? ` (${bounds.join(', ')})` : '';

  if (norm.mode === 'formula') {
    return `${norm.expr}${boundSuffix}`;
  }
  if (norm.mode === 'tiers') {
    const parts = norm.tiers.map(t => `${norm.param}≤${t.max}→${t.expr}`);
    parts.push(`lainnya→${norm.elseExpr}`);
    return `[${parts.join('; ')}]${boundSuffix}`;
  }
  return '';
}

/**
 * Safely evaluate a boolean condition string (zero eval()) against a numeric scope.
 * Supports `||`, `&&`, leading `!`, and binary comparisons (`>=`, `<=`, `!=`, `==`, `>`, `<`)
 * between arithmetic expressions, or truthy numeric expressions (`val > 0`).
 */
export function evalCondition(cond, scope = {}) {
  if (cond === undefined || cond === null || cond === '' || cond === true) return true;
  if (cond === false) return false;
  if (typeof cond === 'number') return Number.isFinite(cond) && Math.abs(cond) > 1e-9;

  const str = String(cond).trim();
  if (!str) return true;
  if (str === 'true') return true;
  if (str === 'false') return false;

  const orClauses = str.split('||');
  for (const orPart of orClauses) {
    const andClauses = orPart.split('&&');
    let andOk = true;
    for (const rawAtom of andClauses) {
      let atom = rawAtom.trim();
      if (!atom) continue;
      let negate = false;
      while (atom.startsWith('!') && !atom.startsWith('!=')) {
        negate = !negate;
        atom = atom.slice(1).trim();
      }
      const cmpMatch = atom.match(/^(.*?)(>=|<=|!=|==|>|<)(.*)$/);
      let res = false;
      if (cmpMatch) {
        const lhs = evalExpr(cmpMatch[1].trim(), scope, 0);
        const op = cmpMatch[2];
        const rhs = evalExpr(cmpMatch[3].trim(), scope, 0);
        if (op === '>') res = lhs > rhs;
        else if (op === '>=') res = lhs >= rhs;
        else if (op === '<') res = lhs < rhs;
        else if (op === '<=') res = lhs <= rhs;
        else if (op === '==') res = Math.abs(lhs - rhs) < 1e-9;
        else if (op === '!=') res = Math.abs(lhs - rhs) >= 1e-9;
      } else {
        const val = evalExpr(atom, scope, 0);
        res = Number.isFinite(val) && Math.abs(val) > 1e-9;
      }
      if (negate) res = !res;
      if (!res) {
        andOk = false;
        break;
      }
    }
    if (andOk) return true;
  }
  return false;
}

/**
 * Validate a boolean condition string using the exact clause grammar of evalCondition().
 * @returns {{ ok: boolean, error: string|null }}
 */
export function validateCondition(cond, allowedVars = null) {
  if (cond === undefined || cond === null || cond === '' || cond === true || cond === false) {
    return { ok: true, error: null };
  }
  if (typeof cond === 'number') {
    return Number.isFinite(cond)
      ? { ok: true, error: null }
      : { ok: false, error: 'Kondisi angka tidak valid' };
  }

  const str = String(cond).trim();
  if (!str || str === 'true' || str === 'false') {
    return { ok: true, error: null };
  }

  const orClauses = str.split('||');
  for (const orPart of orClauses) {
    if (!orPart.trim()) {
      return { ok: false, error: 'Kondisi sebelum/sesudah "||" tidak boleh kosong' };
    }
    const andClauses = orPart.split('&&');
    for (const rawAtom of andClauses) {
      let atom = rawAtom.trim();
      if (!atom) {
        return { ok: false, error: 'Kondisi sebelum/sesudah "&&" tidak boleh kosong' };
      }
      while (atom.startsWith('!') && !atom.startsWith('!=')) {
        atom = atom.slice(1).trim();
      }
      if (!atom) {
        return { ok: false, error: 'Kondisi tidak boleh kosong' };
      }
      const cmpMatch = atom.match(/^(.*?)(>=|<=|!=|==|>|<)(.*)$/);
      if (cmpMatch) {
        const lhs = cmpMatch[1].trim();
        const rhs = cmpMatch[3].trim();
        if (!lhs || !rhs) {
          return { ok: false, error: `Perbandingan "${cmpMatch[2]}" belum lengkap` };
        }
        const rLhs = validateExpr(lhs, allowedVars);
        if (!rLhs.ok) return { ok: false, error: rLhs.error };
        const rRhs = validateExpr(rhs, allowedVars);
        if (!rRhs.ok) return { ok: false, error: rRhs.error };
      } else {
        const res = validateExpr(atom, allowedVars);
        if (!res.ok) return { ok: false, error: res.error };
      }
    }
  }

  return { ok: true, error: null };
}
