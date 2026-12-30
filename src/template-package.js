/**
 * MAHAFOLD Template Package (.mahafold.json) — Schema v1
 *
 * Self-contained, declarative packaging template package format designed for
 * safe sharing and importing into MAHAFOLD without executing arbitrary JS.
 */

import { evaluateBlueprint } from './studio/blueprint.js';
import {
  BUILTIN_DESCRIPTORS,
  CATALOG_CATEGORIES,
  DEFAULT_FILING_META,
  allBoxes,
  getBoxCategoryGroup,
  getCustomBox,
  saveCustomBox
} from './registry.js';
import { saveFold3DConfig, getFold3DConfig } from './viewer3d/fold3d-store.js';
import { normalizeThemeIconSvg } from './icon-utils.js';

export const PACKAGE_FORMAT = 'mahafold-template';
export const PACKAGE_SCHEMA_VERSION = 1;
export const PACKAGE_EXT = '.mahafold.json';
export const MAX_PACKAGE_BYTES = 524288;
export const MAX_ICON_BYTES = 65536;
const MAX_FOLD3D_BYTES = 32768;

const VALID_ID_RE = /^[a-zA-Z0-9][a-zA-Z0-9_-]{0,63}$/;
const VALID_NODE_KEY_RE = /^[a-zA-Z0-9_.:-]{1,96}$/;

function utf8ByteLength(str) {
  if (typeof TextEncoder !== 'undefined') {
    return new TextEncoder().encode(str).byteLength;
  }
  return Buffer.byteLength(str, 'utf8');
}

function cleanStr(val, maxLen = 80, fallback = '') {
  if (typeof val !== 'string') return fallback;
  const trimmed = val.trim();
  if (!trimmed) return fallback;
  return trimmed.slice(0, maxLen);
}

export function sanitizePackageId(raw) {
  if (typeof raw !== 'string') return null;
  const trimmed = raw.trim();
  if (!VALID_ID_RE.test(trimmed)) return null;
  return trimmed;
}

export function makeUniquePackageId(baseId, existingIds = new Set()) {
  const taken = existingIds instanceof Set ? existingIds : new Set(existingIds);
  const cleanBase = sanitizePackageId(baseId) || 'imported_template';
  if (!taken.has(cleanBase)) return cleanBase;
  for (let i = 2; i <= 999; i++) {
    const suffix = `_${i}`;
    const candidate = cleanBase.slice(0, 64 - suffix.length) + suffix;
    if (!taken.has(candidate)) return candidate;
  }
  return `${cleanBase.slice(0, 52)}_${Date.now().toString(36).slice(-8)}`;
}

export function isSafePackageIconSvg(svg) {
  if (typeof svg !== 'string') return false;
  const trimmed = svg.trim();
  if (!trimmed || utf8ByteLength(trimmed) > MAX_ICON_BYTES) return false;
  if (!/<svg[\s>]/i.test(trimmed) || !/<\/svg>/i.test(trimmed)) return false;
  if (/<script\b|<foreignObject\b|<iframe\b|<object\b|<embed\b/i.test(trimmed)) return false;
  if (/\son[a-z]+\s*=/i.test(trimmed) || /javascript\s*:/i.test(trimmed)) return false;
  return true;
}

export function sanitizeFold3DConfig(raw) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
  let serialized = '';
  try {
    serialized = JSON.stringify(raw);
  } catch {
    return null;
  }
  if (utf8ByteLength(serialized) > MAX_FOLD3D_BYTES) return null;

  const out = {};
  if (raw.rigMode === 'legacy' || raw.rigMode === 'auto') out.rigMode = raw.rigMode;
  if (typeof raw.rootPanelId === 'string' && VALID_NODE_KEY_RE.test(raw.rootPanelId.trim())) {
    out.rootPanelId = raw.rootPanelId.trim();
  }
  if (raw.orientation === 'flat' || raw.orientation === 'upright') {
    out.orientation = raw.orientation;
  }
  if (raw.overrides && typeof raw.overrides === 'object' && !Array.isArray(raw.overrides)) {
    const cleanOv = {};
    for (const [key, val] of Object.entries(raw.overrides)) {
      const ck = typeof key === 'string' ? key.trim() : '';
      if (!VALID_NODE_KEY_RE.test(ck) || !val || typeof val !== 'object' || Array.isArray(val)) continue;
      const nodeOut = {};
      if (typeof val.enabled === 'boolean') nodeOut.enabled = val.enabled;
      if (typeof val.angleDeg === 'number' && Number.isFinite(val.angleDeg)) {
        nodeOut.angleDeg = Math.max(-180, Math.min(180, val.angleDeg));
      }
      if (
        Array.isArray(val.stage) && val.stage.length === 2 &&
        typeof val.stage[0] === 'number' && Number.isFinite(val.stage[0]) &&
        typeof val.stage[1] === 'number' && Number.isFinite(val.stage[1])
      ) {
        const t0 = Math.max(0, Math.min(0.95, val.stage[0]));
        const t1 = Math.max(t0 + 0.05, Math.min(1, val.stage[1]));
        nodeOut.stage = [Number(t0.toFixed(3)), Number(t1.toFixed(3))];
      }
      if (typeof val.zOffset === 'number' && Number.isFinite(val.zOffset)) {
        nodeOut.zOffset = Math.max(-20, Math.min(20, val.zOffset));
      }
      if (typeof val.skipClash === 'boolean') nodeOut.skipClash = val.skipClash;
      if (Object.keys(nodeOut).length > 0) cleanOv[ck] = nodeOut;
    }
    if (Object.keys(cleanOv).length > 0) out.overrides = cleanOv;
  }
  return Object.keys(out).length > 0 ? out : null;
}

function normalizeCategory(rawCat) {
  const up = typeof rawCat === 'string' ? rawCat.trim().toUpperCase() : '';
  if (CATALOG_CATEGORIES.includes(up)) return up;
  return 'CUSTOM';
}

function buildDefaultValues(params = []) {
  const vals = {};
  for (const p of params) {
    if (!p || !p.key) continue;
    const n = Number(p.def);
    if (Number.isFinite(n)) vals[p.key] = n;
    else if (p.def !== undefined) vals[p.key] = p.def;
  }
  return vals;
}

/**
 * Validate a parsed object or raw JSON string as a MAHAFOLD template package.
 * @param {string|object} input
 * @returns {{ ok: boolean, pkg?: object, error?: string }}
 */
export function validateTemplatePackage(input) {
  let raw = input;
  if (typeof input === 'string') {
    if (!input.trim()) {
      return { ok: false, error: 'Template file is empty.' };
    }
    if (utf8ByteLength(input) > MAX_PACKAGE_BYTES) {
      return { ok: false, error: 'Template package exceeds maximum size (512 KB).' };
    }
    try {
      raw = JSON.parse(input);
    } catch {
      return { ok: false, error: 'Invalid JSON syntax.' };
    }
  } else if (raw && typeof raw === 'object') {
    try {
      if (utf8ByteLength(JSON.stringify(raw)) > MAX_PACKAGE_BYTES) {
        return { ok: false, error: 'Template package exceeds maximum size (512 KB).' };
      }
    } catch {
      return { ok: false, error: 'Template package is not serializable JSON.' };
    }
  } else {
    return { ok: false, error: 'Template package must be a JSON object.' };
  }

  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return { ok: false, error: 'Template package must be a JSON object.' };
  }
  if (raw.format !== PACKAGE_FORMAT) {
    return { ok: false, error: `Invalid package format. Expected "${PACKAGE_FORMAT}".` };
  }
  if (raw.schemaVersion !== PACKAGE_SCHEMA_VERSION) {
    return { ok: false, error: `Unsupported schemaVersion. Expected ${PACKAGE_SCHEMA_VERSION}.` };
  }

  const id = sanitizePackageId(raw.id);
  if (!id) {
    return { ok: false, error: 'Invalid template id (use letters, numbers, "_" or "-", max 64 chars).' };
  }

  const label = cleanStr(raw.label, 80, '');
  if (!label) {
    return { ok: false, error: 'Template package requires a non-empty "label".' };
  }

  if (!raw.blueprint || typeof raw.blueprint !== 'object' || Array.isArray(raw.blueprint)) {
    return { ok: false, error: 'Template package requires a valid "blueprint" object.' };
  }

  const params = Array.isArray(raw.params)
    ? raw.params
    : (Array.isArray(raw.blueprint.params) ? raw.blueprint.params : []);
  const features = Array.isArray(raw.features)
    ? raw.features
    : (Array.isArray(raw.blueprint.features) ? raw.blueprint.features : []);
  const constraints = Array.isArray(raw.constraints)
    ? raw.constraints
    : (Array.isArray(raw.blueprint.constraints) ? raw.blueprint.constraints : []);

  let icon = '';
  if (raw.icon !== undefined && raw.icon !== null && String(raw.icon).trim() !== '') {
    if (!isSafePackageIconSvg(raw.icon)) {
      return { ok: false, error: 'Template SVG icon is invalid or contains unsafe markup.' };
    }
    icon = String(raw.icon).trim();
  }

  // Smoke-evaluate blueprint geometry at default values before accepting
  let geom;
  try {
    const defaults = buildDefaultValues(params);
    geom = evaluateBlueprint(raw.blueprint, defaults);
  } catch (err) {
    return { ok: false, error: `Blueprint evaluation failed: ${err?.message || String(err)}` };
  }
  if (!geom || !Number.isFinite(geom.w) || !Number.isFinite(geom.h) || geom.w <= 0 || geom.h <= 0) {
    return { ok: false, error: 'Blueprint produced invalid (zero or non-finite) dimensions.' };
  }

  const fold3d = sanitizeFold3DConfig(raw.fold3d || raw.blueprint.fold3d);

  const pkg = {
    format: PACKAGE_FORMAT,
    schemaVersion: PACKAGE_SCHEMA_VERSION,
    id,
    code: cleanStr(raw.code, 32, ''),
    customId: cleanStr(raw.customId, 48, id),
    category: normalizeCategory(raw.category),
    label,
    labelId: cleanStr(raw.labelId, 80, ''),
    role: cleanStr(raw.role, 40, 'CUSTOM / SPEC'),
    roleId: cleanStr(raw.roleId, 40, ''),
    keywords: cleanStr(raw.keywords, 240, ''),
    bleedMode: raw.bleedMode === 'bbox' ? 'bbox' : 'offset',
    ...(icon ? { icon } : {}),
    params,
    features,
    constraints,
    blueprint: raw.blueprint,
    ...(fold3d ? { fold3d } : {})
  };

  return { ok: true, pkg };
}

/**
 * Build a portable .mahafold.json v1 package from a descriptor or Studio blueprint.
 */
export function exportTemplatePackage(source, options = {}) {
  if (!source || typeof source !== 'object') {
    throw new Error('Cannot export empty template source.');
  }

  const isDescriptor = Boolean(source.blueprint && typeof source.blueprint === 'object');
  const bp = isDescriptor ? source.blueprint : source;
  const rawId = source.id || bp.id || 'custom_template';
  const id = sanitizePackageId(rawId) || String(rawId).toLowerCase().replace(/[^a-z0-9_-]+/g, '_').replace(/^_+|_+$/g, '').slice(0, 64) || 'custom_template';
  const meta = DEFAULT_FILING_META[id] || {};
  const category = isDescriptor ? getBoxCategoryGroup(source) : normalizeCategory(bp.category);

  const iconRaw = typeof source.icon === 'string' && source.icon.trim()
    ? source.icon.trim()
    : (typeof bp.icon === 'string' ? bp.icon.trim() : '');
  const icon = iconRaw && isSafePackageIconSvg(iconRaw) ? iconRaw : '';

  const fold3dInput = options.fold3d
    || source.fold3d
    || bp.fold3d
    || (typeof getFold3DConfig === 'function' ? getFold3DConfig(id) : null);
  const fold3d = sanitizeFold3DConfig(fold3dInput);

  return {
    format: PACKAGE_FORMAT,
    schemaVersion: PACKAGE_SCHEMA_VERSION,
    id,
    code: cleanStr(source.code || bp.code || meta.code, 32, ''),
    customId: cleanStr(source.customId || meta.customId, 48, id),
    category,
    label: cleanStr(source.label || bp.label, 80, id),
    labelId: cleanStr(source.labelId || bp.labelId || meta.labelId, 80, ''),
    role: cleanStr(source.role || bp.role || meta.role, 40, 'CUSTOM / SPEC'),
    roleId: cleanStr(source.roleId || bp.roleId || meta.roleId, 40, ''),
    keywords: cleanStr(source.keywords || bp.keywords, 240, ''),
    bleedMode: (source.bleedMode || bp.bleedMode) === 'bbox' ? 'bbox' : 'offset',
    ...(icon ? { icon } : {}),
    params: Array.isArray(source.params) ? source.params : (Array.isArray(bp.params) ? bp.params : []),
    features: Array.isArray(source.features) ? source.features : (Array.isArray(bp.features) ? bp.features : []),
    constraints: Array.isArray(source.constraints) ? source.constraints : (Array.isArray(bp.constraints) ? bp.constraints : []),
    blueprint: bp,
    ...(fold3d ? { fold3d } : {})
  };
}

/**
 * Trigger a browser download of `<id>.mahafold.json`.
 */
export function downloadTemplatePackage(source, options = {}) {
  const pkg = exportTemplatePackage(source, options);
  const json = JSON.stringify(pkg, null, 2) + '\n';
  const blob = new Blob([json], { type: 'application/json;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `${pkg.id}${PACKAGE_EXT}`;
  a.click();
  URL.revokeObjectURL(url);
  return pkg;
}

/**
 * Validate and persist a .mahafold.json package into local browser storage.
 * @param {string|object} input
 * @param {{ onConflict?: 'overwrite'|'ask'|'skip'|'rename', renameId?: string|null }} [options]
 */
export function importTemplatePackage(input, { onConflict = 'overwrite', renameId = null } = {}) {
  const res = validateTemplatePackage(input);
  if (!res.ok) return res;

  let pkg = res.pkg;
  let targetId = pkg.id;

  if (renameId) {
    const cleanRename = sanitizePackageId(renameId);
    if (!cleanRename) {
      return { ok: false, error: 'Invalid target template ID.' };
    }
    targetId = cleanRename;
  }

  const collidesBuiltin = BUILTIN_DESCRIPTORS.some(b => b.id === targetId);
  if (collidesBuiltin) {
    if (onConflict === 'rename') {
      const taken = new Set(allBoxes().map(b => b.id));
      BUILTIN_DESCRIPTORS.forEach(b => taken.add(b.id));
      targetId = makeUniquePackageId(targetId, taken);
    } else {
      return {
        ok: false,
        error: `Template ID "${targetId}" conflicts with a built-in template. Rename its ID before importing.`
      };
    }
  }

  const existingCustom = getCustomBox(targetId);
  if (existingCustom) {
    if (onConflict === 'ask') {
      return {
        ok: false,
        conflict: true,
        id: targetId,
        label: pkg.label,
        existingLabel: existingCustom.label || targetId,
        pkg,
        error: `Template ID "${targetId}" already exists.`
      };
    }
    if (onConflict === 'skip') {
      return {
        ok: false,
        skipped: true,
        id: targetId,
        label: pkg.label
      };
    }
    if (onConflict === 'rename') {
      const taken = new Set(allBoxes().map(b => b.id));
      BUILTIN_DESCRIPTORS.forEach(b => taken.add(b.id));
      targetId = makeUniquePackageId(targetId, taken);
    }
  }

  if (targetId !== pkg.id) {
    pkg = {
      ...pkg,
      id: targetId,
      customId: targetId,
      blueprint: pkg.blueprint && typeof pkg.blueprint === 'object'
        ? { ...pkg.blueprint, id: targetId }
        : pkg.blueprint
    };
  }

  let icon = pkg.icon || '';
  if (icon && typeof DOMParser !== 'undefined') {
    const norm = normalizeThemeIconSvg(icon);
    if (!norm.ok) {
      return { ok: false, error: norm.error || 'Invalid SVG icon.' };
    }
    icon = norm.svg;
  }

  const record = {
    id: pkg.id,
    code: pkg.code || undefined,
    customId: pkg.customId || pkg.id,
    category: pkg.category || 'CUSTOM',
    label: pkg.label,
    labelId: pkg.labelId || '',
    role: pkg.role || 'CUSTOM / SPEC',
    roleId: pkg.roleId || '',
    keywords: pkg.keywords || '',
    bleedMode: pkg.bleedMode === 'bbox' ? 'bbox' : 'offset',
    ...(icon ? { icon } : {}),
    params: pkg.params,
    features: pkg.features,
    constraints: pkg.constraints,
    blueprint: pkg.blueprint,
    ...(pkg.fold3d ? { fold3d: pkg.fold3d } : {})
  };

  const saved = saveCustomBox(record);
  if (!saved) {
    return { ok: false, error: 'Failed to save template to local storage.' };
  }

  if (pkg.fold3d) {
    saveFold3DConfig(pkg.id, pkg.fold3d);
  }

  return {
    ok: true,
    id: pkg.id,
    label: pkg.label,
    category: pkg.category,
    overwritten: Boolean(existingCustom && targetId === existingCustom.id),
    renamedFrom: targetId !== res.pkg.id ? res.pkg.id : null,
    hasFold3D: Boolean(pkg.fold3d),
    pkg
  };
}
