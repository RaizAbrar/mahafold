/**
 * Linear Inequality Constraints Engine for Dieline Parameters
 * Pure logic module (no DOM dependencies, Node-testable).
 *
 * Canonical Rule Format:
 *   sum(terms[p] * value[p]) <op> rhs
 * Example:
 *   { id: 'h-max', terms: { H: 1, W: -0.5 }, op: '<=', rhs: 0,
 *     severity: 'error', message: 'Height must be at most half the width' }
 */

export const EPS = 1e-6;

/**
 * Normalize legacy { type: 'ratio' | 'range' } rules into canonical linear inequality rules
 * so built-in boxes and custom boxes share a single solver.
 * @param {Array} rules
 * @returns {Array}
 */
export function normalizeRules(rules) {
  if (!Array.isArray(rules)) return [];
  const out = [];

  rules.forEach((r, idx) => {
    if (!r || typeof r !== 'object') return;

    // Already in canonical linear inequality format
    if (r.terms && typeof r.terms === 'object' && (r.op === '<=' || r.op === '>=')) {
      out.push({
        id: r.id || `rule-${idx}`,
        terms: { ...r.terms },
        op: r.op,
        rhs: Number(r.rhs ?? 0),
        severity: r.severity === 'warn' ? 'warn' : 'error',
        message: r.message || '',
        group: r.group
      });
      return;
    }

    // Legacy ratio rule: min <= num / den <= max
    if (r.type === 'ratio' && r.num && r.den) {
      const grp = r.id || `ratio-${r.num}-${r.den}-${idx}`;
      if (r.min !== undefined && r.min !== null && isFinite(Number(r.min))) {
        out.push({
          id: `${grp}-min`,
          terms: { [r.num]: 1, [r.den]: -Number(r.min) },
          op: '>=',
          rhs: 0,
          severity: r.severity || 'error',
          message: r.message || `${r.num} >= ${r.min} x ${r.den}`,
          group: grp
        });
      }
      if (r.max !== undefined && r.max !== null && isFinite(Number(r.max))) {
        out.push({
          id: `${grp}-max`,
          terms: { [r.num]: 1, [r.den]: -Number(r.max) },
          op: '<=',
          rhs: 0,
          severity: r.severity || 'error',
          message: r.message || `${r.num} <= ${r.max} x ${r.den}`,
          group: grp
        });
      }
      return;
    }

    // Legacy range rule: min <= param <= max
    if (r.type === 'range' && r.param) {
      const grp = r.id || `range-${r.param}-${idx}`;
      if (r.min !== undefined && r.min !== null && isFinite(Number(r.min))) {
        out.push({
          id: `${grp}-min`,
          terms: { [r.param]: 1 },
          op: '>=',
          rhs: Number(r.min),
          severity: r.severity || 'warn',
          message: r.message || `${r.param} >= ${r.min} mm`,
          group: grp
        });
      }
      if (r.max !== undefined && r.max !== null && isFinite(Number(r.max))) {
        out.push({
          id: `${grp}-max`,
          terms: { [r.param]: 1 },
          op: '<=',
          rhs: Number(r.max),
          severity: r.severity || 'warn',
          message: r.message || `${r.param} <= ${r.max} mm`,
          group: grp
        });
      }
    }
  });

  return out;
}

/**
 * Generate a human-readable description of a rule.
 * Examples:
 *   { terms: { H: 1, W: -0.5 }, op: '<=', rhs: 0 } -> "H <= 0.5 x W"
 *   { terms: { W: 1, H: -1.5 }, op: '>=', rhs: 0 } -> "W >= 1.5 x H"
 *   { terms: { L: 1 }, op: '>=', rhs: 60 }          -> "L >= 60 mm"
 *   { terms: { W: 1, H: -1 }, op: '>=', rhs: 20 }   -> "W - H >= 20 mm"
 */
export function describe(rule) {
  if (!rule || !rule.terms) return '';
  const entries = Object.entries(rule.terms).filter(([, c]) => Math.abs(Number(c)) > EPS);
  const op = rule.op || '<=';
  const rhs = Number(rule.rhs ?? 0);

  if (entries.length === 1) {
    const [p, c] = entries[0];
    const coef = Number(c);
    if (Math.abs(coef - 1) <= EPS) {
      return `${p} ${op} ${roundClean(rhs)} mm`;
    }
    return `${roundClean(coef)} x ${p} ${op} ${roundClean(rhs)} mm`;
  }

  if (entries.length === 2) {
    const [p1, c1Raw] = entries[0];
    const [p2, c2Raw] = entries[1];
    const c1 = Number(c1Raw);
    const c2 = Number(c2Raw);

    // Pure ratio: 1 * P1 - factor * P2 <op> 0
    if (Math.abs(c1 - 1) <= EPS && c2 < 0 && Math.abs(rhs) <= EPS) {
      const factor = roundClean(-c2);
      return factor === 1 ? `${p1} ${op} ${p2}` : `${p1} ${op} ${factor} x ${p2}`;
    }

    // Difference offset: 1 * P1 - 1 * P2 <op> rhs
    if (Math.abs(c1 - 1) <= EPS && Math.abs(c2 + 1) <= EPS && Math.abs(rhs) > EPS) {
      return `${p1} - ${p2} ${op} ${roundClean(rhs)} mm`;
    }

    // Sum: 1 * P1 + 1 * P2 <op> rhs
    if (Math.abs(c1 - 1) <= EPS && Math.abs(c2 - 1) <= EPS) {
      return `${p1} + ${p2} ${op} ${roundClean(rhs)} mm`;
    }
  }

  // Fallback general linear format
  const lhs = entries
    .map(([p, c], i) => {
      const n = Number(c);
      const sign = n < 0 ? (i === 0 ? '-' : ' - ') : (i === 0 ? '' : ' + ');
      const abs = roundClean(Math.abs(n));
      return `${sign}${abs === 1 ? p : `${abs} x ${p}`}`;
    })
    .join('');

  return `${lhs} ${op} ${roundClean(rhs)}${Math.abs(rhs) > EPS ? ' mm' : ''}`;
}

function roundClean(num) {
  return Number(Number(num).toFixed(4));
}

function dedupByGroup(items) {
  const seenGroups = new Set();
  const deduped = [];
  for (const item of items) {
    const grp = item.rule?.group;
    if (grp) {
      if (seenGroups.has(grp)) continue;
      seenGroups.add(grp);
    }
    deduped.push(item);
  }
  return deduped;
}

/**
 * Evaluate all rules against parameter values.
 * Supports both check(values, rules) and check(rules, values).
 * Returns an Array of rule results with attached .ok, .errors, and .warnings properties
 * so both array-iterating callers and object-property callers work seamlessly.
 */
export function check(arg1, arg2) {
  const isFirstRules = Array.isArray(arg1);
  const rawRules = isFirstRules ? arg1 : arg2;
  const values = (isFirstRules ? arg2 : arg1) || {};

  const rules = normalizeRules(rawRules);
  const results = rules.map(rule => {
    let sum = 0;
    const params = [];
    for (const [p, coef] of Object.entries(rule.terms)) {
      const c = Number(coef);
      if (Math.abs(c) > EPS) params.push(p);
      sum += c * Number(values[p] ?? 0);
    }
    const diff = sum - Number(rule.rhs ?? 0);
    const ok = rule.op === '<=' ? diff <= EPS : diff >= -EPS;

    return {
      rule,
      ok,
      value: Number(sum.toFixed(4)),
      severity: rule.severity || 'error',
      message: (rule.message && rule.message.trim()) ? rule.message : describe(rule),
      params
    };
  });

  const failed = results.filter(r => !r.ok);
  const errors = dedupByGroup(failed.filter(r => r.severity !== 'warn'));
  const warnings = dedupByGroup(failed.filter(r => r.severity === 'warn'));

  Object.defineProperties(results, {
    ok: { value: errors.length === 0, enumerable: false },
    errors: { value: errors, enumerable: false },
    warnings: { value: warnings, enumerable: false }
  });

  return results;
}

/**
 * Convenience helper returning only violated rules (deduplicated by group if needed).
 * Compatible with existing ui.js calls: checkConstraints(constraints, values)
 */
export function checkConstraints(constraints, values) {
  const results = check(values, constraints);
  const failed = results.filter(r => !r.ok);
  return dedupByGroup(failed);
}

/**
 * Compute valid [min, max] range for target `param` holding other parameter values fixed.
 * Supports both rangeFor(param, values, rules, bounds) and legacy rangeFor(param, rules, values, bounds).
 *
 * Math:
 *   Turn every `>=` into `<=` by negating terms and rhs.
 *   For sum(c_i * v_i) <= rhs, let r = rhs - sum(c_i * v_i, i != param).
 *   If c_p > 0 => max = min(max, r / c_p)
 *   If c_p < 0 => min = max(min, r / c_p)
 *   If c_p == 0 and r < -EPS => range is empty.
 */
export function rangeFor(param, arg2, arg3, bounds = {}) {
  const isSecondRules = Array.isArray(arg2);
  const rawRules = isSecondRules ? arg2 : arg3;
  const values = (isSecondRules ? arg3 : arg2) || {};

  // Allow bounds to be either { min, max } or { [param]: { min, max } }
  const paramBounds = (bounds && bounds[param] && typeof bounds[param] === 'object')
    ? bounds[param]
    : (bounds || {});

  let min = paramBounds.min !== undefined && isFinite(Number(paramBounds.min))
    ? Number(paramBounds.min)
    : -Infinity;
  let max = paramBounds.max !== undefined && isFinite(Number(paramBounds.max))
    ? Number(paramBounds.max)
    : Infinity;

  const rules = normalizeRules(rawRules);

  for (const rule of rules) {
    const mult = rule.op === '<=' ? 1 : -1;
    const rawCp = Number(rule.terms?.[param] ?? 0);
    const cp = rawCp * mult;

    // Ignore rules that do not reference `param` so violations between other
    // parameters never poison `param` with `empty: true`.
    if (Math.abs(cp) <= EPS) {
      continue;
    }

    let otherSum = 0;
    for (const [k, coef] of Object.entries(rule.terms || {})) {
      if (k !== param) {
        otherSum += Number(coef) * mult * Number(values[k] ?? 0);
      }
    }

    const r = Number(rule.rhs ?? 0) * mult - otherSum;

    const bound = r / cp;
    if (cp > 0) {
      max = Math.min(max, bound);
    } else {
      min = Math.max(min, bound);
    }
  }

  const empty = min > max + EPS;
  return {
    min: isFinite(min) ? roundClean(min) : min,
    max: isFinite(max) ? roundClean(max) : max,
    empty
  };
}

/**
 * Validate a rule set for structural errors:
 * - unknown parameter keys
 * - NaN / non-finite numbers
 * - empty or all-zero terms
 */
export function validateRules(rules, paramKeys = ['L', 'W', 'H']) {
  const errors = [];
  if (!Array.isArray(rules)) {
    return { ok: false, errors: ['Rules must be an array'] };
  }

  const allowed = new Set(paramKeys);

  rules.forEach((rule, idx) => {
    const label = rule?.id || `Rule #${idx + 1}`;
    if (!rule || typeof rule !== 'object') {
      errors.push(`${label}: invalid rule object`);
      return;
    }
    if (rule.op !== '<=' && rule.op !== '>=') {
      errors.push(`${label}: operator must be '<=' or '>='`);
    }
    if (typeof rule.rhs !== 'number' || !isFinite(rule.rhs)) {
      errors.push(`${label}: right-hand side (rhs) must be a finite number`);
    }
    if (!rule.terms || typeof rule.terms !== 'object') {
      errors.push(`${label}: missing terms`);
      return;
    }

    const keys = Object.keys(rule.terms);
    if (keys.length === 0) {
      errors.push(`${label}: terms cannot be empty`);
      return;
    }

    let hasNonZero = false;
    for (const k of keys) {
      if (!allowed.has(k)) {
        errors.push(`${label}: unknown parameter "${k}"`);
      }
      const val = rule.terms[k];
      if (typeof val !== 'number' || !isFinite(val)) {
        errors.push(`${label}: coefficient for "${k}" must be a finite number`);
      } else if (Math.abs(val) > EPS) {
        hasNonZero = true;
      }
    }

    if (!hasNonZero) {
      errors.push(`${label}: all parameter coefficients are zero`);
    }
  });

  return { ok: errors.length === 0, errors };
}

/**
 * Return true if the rule set is feasible at the given parameter values / parameter definitions.
 * Supports both isFeasible(values, rules) and isFeasible(rules, paramsArray).
 */
export function isFeasible(arg1, arg2, bounds = {}) {
  let rawRules;
  let values = {};
  const paramBounds = { ...bounds };

  if (Array.isArray(arg1) && Array.isArray(arg2)) {
    rawRules = arg1;
    arg2.forEach(p => {
      if (p && p.key) {
        values[p.key] = Number(p.def ?? p.min ?? 100);
        paramBounds[p.key] = { min: p.min, max: p.max };
      }
    });
  } else {
    const isFirstRules = Array.isArray(arg1);
    rawRules = isFirstRules ? arg1 : arg2;
    values = (isFirstRules ? arg2 : arg1) || {};
  }

  const rules = normalizeRules(rawRules);
  const errorRules = rules.filter(r => r.severity !== 'warn');
  const keys = new Set(['L', 'W', 'H', ...Object.keys(values)]);
  for (const k of keys) {
    const r = rangeFor(k, errorRules, values, paramBounds[k] || paramBounds);
    if (r.empty) return false;
  }

  const results = check(errorRules, values);
  return results.every(r => r.ok);
}

/**
 * Snap a parameter's value to the nearest valid value within rangeFor(param).
 * Supports both snapToValidRange(param, curVal, rules, values, bounds)
 * and snapToValidRange(param, values, rules, bounds).
 * Returns null if the range is empty.
 */
export function snapToValidRange(param, arg2, arg3, arg4, arg5) {
  let cur, rules, values, bounds;
  if (typeof arg2 === 'number') {
    cur = arg2;
    rules = Array.isArray(arg3) ? arg3 : arg4;
    values = (Array.isArray(arg3) ? arg4 : arg3) || {};
    bounds = arg5 || {};
  } else {
    const isSecondRules = Array.isArray(arg2);
    rules = isSecondRules ? arg2 : arg3;
    values = (isSecondRules ? arg3 : arg2) || {};
    bounds = arg4 || {};
    cur = Number(values[param] ?? 0);
  }

  const r = rangeFor(param, values, rules, bounds);
  if (r.empty) return null;
  if (cur < r.min) return Math.ceil(r.min * 10) / 10;
  if (cur > r.max) return Math.floor(r.max * 10) / 10;
  return cur;
}
