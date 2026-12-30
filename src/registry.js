import rteBoxDesc from './generators/rtebox.js';
import steBoxDesc from './generators/stebox.js';
import ttslbBoxDesc from './generators/ttslbbox.js';
import ttalbBoxDesc from './generators/ttalbbox.js';
import gableSlbDesc from './generators/gableslb.js';
import gableAutoLockDesc from './generators/gableautolock.js';
import mailerBoxDesc from './generators/mailerbox.js';
import boxType1Desc from './generators/hingedlidglue6.js';
import hlsltBoxDesc from './generators/hlsltbox.js';
import trayDoubleWallDesc from './generators/traydoublewall.js';
import trayHollowWallDesc from './generators/trayhollowwall.js';
import hotdogTrayDesc from './generators/hotdogtray.js';
import paperbagDesc from './generators/paperbag.js';
import sleeveDesc from './generators/sleeve.js';
import { evaluateBlueprint } from './studio/blueprint.js';
import { normalizeRules } from './constraints.js';
import { WORKSPACE_CUTOUTS_STORAGE_KEY } from './cutouts.js';
import {
  deleteFold3DConfig,
  FOLD3D_STORAGE_KEY,
  STUDIO3D_HANDOFF_KEY
} from './viewer3d/fold3d-store.js';

const STUDIO_DRAFT_PREFIX = 'mahafold_studio_draft_v1::';

export const STORAGE_KEY = 'mahafold_custom_boxes';
export const DELETED_BUILTINS_KEY = 'mahafold_deleted_builtins';
export const RENAMED_BOXES_KEY = 'mahafold_renamed_boxes';
export const BOX_META_OVERRIDES_KEY = 'mahafold_box_meta_overrides';
export const CUSTOM_ICONS_KEY = 'mahafold_custom_icons';

export const DEFAULT_FILING_META = {
  rtebox: { code: 'TA-RTE', role: 'TYPE-A', labelId: 'Kotak RTE', roleId: 'TYPE-A', cat: 'CARTON' },
  stebox: { code: 'TA-STE', role: 'TYPE-A', labelId: 'Kotak STE', roleId: 'TYPE-A', cat: 'CARTON' },
  ttslbbox: { code: 'TA-TTSL', customId: 'tucktopsnaplock', role: 'TYPE-A', labelId: 'Kotak TT-SLB', roleId: 'TYPE-A', cat: 'CARTON' },
  ttalbbox: { code: 'TA-TTAL', customId: 'tucktopautolock', role: 'TYPE-A', labelId: 'Kotak TT-ALB', roleId: 'TYPE-A', cat: 'CARTON' },
  gableslb: { code: 'TA-GBSL', customId: 'gableslb', role: 'TYPE-A', labelId: 'Gable Kunci Snap', roleId: 'TYPE-A', cat: 'GABLE' },
  gableautolock: { code: 'TA-GBAL', customId: 'gableautolock', role: 'TYPE-A', labelId: 'Gable Box Auto-Lock', roleId: 'TYPE-A', cat: 'GABLE' },
  mailerbox: { code: 'TB-MKK', customId: 'mailerbox-v1', role: 'TYPE-B', labelId: 'Kotak Mailer', roleId: 'TYPE-B', cat: 'CARTON' },
  boxtype1: { code: 'TB-EL6', customId: 'hingedlidglue6', role: 'TYPE-B', labelId: 'Box Engsel Lem (6)', roleId: 'TYPE-B', cat: 'CARTON' },
  hlsltbox: { code: 'TB-EKT6', customId: 'hingedlidtablock6', role: 'TYPE-B', labelId: 'Box Engsel Kait Tab (6)', roleId: 'TYPE-B', cat: 'TRAY' },
  traydoublewall: { code: 'TB-TDW', role: 'TYPE-B', labelId: 'Tray Lipat Ganda', roleId: 'TYPE-B', cat: 'TRAY' },
  trayhollowwall: { code: 'TB-THW', role: 'TYPE-B', labelId: 'Tray Dinding Berongga', roleId: 'TYPE-B', cat: 'TRAY' },
  hotdogtray: { code: 'TB-HDT', customId: 'hotdogtray', role: 'TYPE-B', labelId: 'Tray Hot Dog', roleId: 'TYPE-B', cat: 'TRAY' },
  paperbag: { code: 'TD-PB', role: 'TYPE-D', labelId: 'Tas Kertas', roleId: 'TYPE-D', cat: 'CARRIER' },
  sleeve: { code: 'TD-SB', customId: 'sleevebag', role: 'TYPE-D', labelId: 'Sabuk Kemasan', roleId: 'TYPE-D', cat: 'CARRIER' }
};

function getFallbackFilingMeta(id) {
  if (DEFAULT_FILING_META[id]) return DEFAULT_FILING_META[id];
  const slug = String(id || 'REC').replace(/[^a-zA-Z0-9]/g, '').slice(0, 3).toUpperCase() || 'REC';
  return { code: `DL-${slug}-C`, role: 'CUSTOM / SPEC', labelId: '', roleId: 'KUSTOM / SPESIFIKASI', cat: 'CUSTOM' };
}

export const CATALOG_CATEGORIES = ['CARTON', 'TRAY', 'GABLE', 'CARRIER', 'CUSTOM'];

export function getBoxCategoryGroup(desc) {
  if (!desc) return 'CARTON';
  const explicit = typeof desc.category === 'string' ? desc.category.trim().toUpperCase() : '';
  if (CATALOG_CATEGORIES.includes(explicit) && explicit !== 'CUSTOM') return explicit;
  if (desc.isCustom) return 'CUSTOM';
  if (DEFAULT_FILING_META[desc.id]?.cat) return DEFAULT_FILING_META[desc.id].cat;
  const r = String(desc.role || '').toUpperCase();
  if (r.includes('GABLE')) return 'GABLE';
  if (r.includes('TRAY') || r.includes('CLAMSHELL')) return 'TRAY';
  if (r.includes('BAG') || r.includes('SLEEVE') || r.includes('CARRIER')) return 'CARRIER';
  return 'CARTON';
}

function buildDynamicSizeLabel(params = []) {
  const list = Array.isArray(params) ? params : [];
  const keys = new Set(list.map(p => p?.key).filter(Boolean));
  if (keys.has('L') && keys.has('W') && !keys.has('H')) {
    return v => `${v.L} × ${v.W} mm`;
  }
  return v => `${v.L} × ${v.W} × ${v.H} mm`;
}

export const BUILTIN_DESCRIPTORS = [
  rteBoxDesc,
  steBoxDesc,
  ttslbBoxDesc,
  ttalbBoxDesc,
  gableSlbDesc,
  gableAutoLockDesc,
  mailerBoxDesc,
  boxType1Desc,
  hlsltBoxDesc,
  trayDoubleWallDesc,
  trayHollowWallDesc,
  hotdogTrayDesc,
  paperbagDesc,
  sleeveDesc
];

const registryMap = new Map();

function dispatchRegistryChanged(id, kind) {
  if (typeof window !== 'undefined' && typeof CustomEvent !== 'undefined') {
    window.dispatchEvent(new CustomEvent('dieline:registry-changed', {
      detail: { id, kind }
    }));
  }
}

export function migrateRecord(c) {
  if (!c || typeof c !== 'object' || !c.id) return null;
  const now = Date.now();
  return {
    ...c,
    schemaVersion: 2,
    id: String(c.id),
    label: String(c.label || c.id),
    labelId: typeof c.labelId === 'string' ? c.labelId.trim() : '',
    roleId: typeof c.roleId === 'string' ? c.roleId.trim() : '',
    category: (() => {
      const up = typeof c.category === 'string' ? c.category.trim().toUpperCase() : '';
      return CATALOG_CATEGORIES.includes(up) ? up : 'CUSTOM';
    })(),
    bleedMode: c.bleedMode === 'bbox' ? 'bbox' : 'offset',
    params: Array.isArray(c.params) ? c.params : [
      { key: 'L', label: 'Length (L)', unit: 'mm', def: 300, min: 10, max: 2000, step: 1, type: 'number' },
      { key: 'W', label: 'Width (W)', unit: 'mm', def: 210, min: 10, max: 2000, step: 1, type: 'number' },
      { key: 'H', label: 'Height (H)', unit: 'mm', def: 70, min: 10, max: 2000, step: 1, type: 'number' },
      { key: 'bleed', label: 'Bleed', unit: 'mm', def: 3, min: 0, max: 20, step: 0.5, type: 'number' }
    ],
    features: Array.isArray(c.features) ? c.features : [],
    constraints: Array.isArray(c.constraints) ? normalizeRules(c.constraints) : [],
    blueprint: c.blueprint && typeof c.blueprint === 'object' ? c.blueprint : null,
    createdAt: typeof c.createdAt === 'number' ? c.createdAt : now,
    updatedAt: typeof c.updatedAt === 'number' ? c.updatedAt : now
  };
}

function recordToDescriptor(rec) {
  const def = getFallbackFilingMeta(rec.id);
  const label = (typeof rec.label === 'string' && rec.label.trim()) ? rec.label.trim() : rec.id;
  const labelId = (typeof rec.labelId === 'string' && rec.labelId.trim()) ? rec.labelId.trim() : '';
  const code = (typeof rec.code === 'string' && rec.code.trim()) ? rec.code.trim() : def.code;
  const customId = (typeof rec.customId === 'string' && rec.customId.trim()) ? rec.customId.trim() : rec.id;
  const role = (typeof rec.role === 'string' && rec.role.trim()) ? rec.role.trim() : def.role;
  const roleId = (typeof rec.roleId === 'string' && rec.roleId.trim()) ? rec.roleId.trim() : def.roleId;
  return {
    ...rec,
    label,
    defaultLabel: rec.defaultLabel || label,
    labelId,
    defaultLabelId: rec.defaultLabelId || labelId,
    code,
    defaultCode: rec.defaultCode || def.code,
    customId,
    defaultCustomId: rec.defaultCustomId || rec.id,
    role,
    defaultRole: rec.defaultRole || def.role,
    roleId,
    defaultRoleId: rec.defaultRoleId || roleId,
    isCustom: true,
    sizeLabel: buildDynamicSizeLabel(rec.params),
    geometry(v) {
      if (rec.blueprint) {
        return evaluateBlueprint(rec.blueprint, v);
      }
      return { w: 0, h: 0, outlines: [], folds: [], cuts: [] };
    }
  };
}

export function listCustomBoxes() {
  try {
    if (typeof localStorage === 'undefined') return [];
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.map(migrateRecord).filter(Boolean);
  } catch (err) {
    console.error('Failed to read custom boxes from localStorage:', err);
    return [];
  }
}

export function getCustomBox(id) {
  if (!id) return null;
  const list = listCustomBoxes();
  return list.find(item => item.id === id) || null;
}

export function loadCustomBoxes() {
  for (const [k, v] of registryMap.entries()) {
    if (v.isCustom) registryMap.delete(k);
  }
  const list = listCustomBoxes();
  list.forEach(rec => {
    registryMap.set(rec.id, recordToDescriptor(rec));
  });
}

export function saveCustomBox(descData) {
  try {
    if (typeof localStorage === 'undefined' || !descData || !descData.id) return false;
    let list = listCustomBoxes();
    const existing = list.find(item => item.id === descData.id);
    const now = Date.now();

    const record = migrateRecord({
      ...descData,
      schemaVersion: 2,
      createdAt: existing ? existing.createdAt : (descData.createdAt || now),
      updatedAt: now
    });

    list = list.filter(item => item.id !== record.id);
    list.push(record);
    localStorage.setItem(STORAGE_KEY, JSON.stringify(list));

    registryMap.set(record.id, recordToDescriptor(record));
    dispatchRegistryChanged(record.id, existing ? 'update' : 'create');
    return true;
  } catch (err) {
    console.error('Failed to save custom box to localStorage:', err);
    return false;
  }
}

export function updateCustomBox(id, data) {
  try {
    if (typeof localStorage === 'undefined' || !id || !data) return false;
    const list = listCustomBoxes();
    const idx = list.findIndex(item => item.id === id);
    if (idx === -1) return false;

    const prev = list[idx];
    const updated = migrateRecord({
      ...prev,
      ...data,
      id: prev.id,
      schemaVersion: 2,
      createdAt: prev.createdAt,
      updatedAt: Date.now()
    });

    list[idx] = updated;
    localStorage.setItem(STORAGE_KEY, JSON.stringify(list));

    registryMap.set(updated.id, recordToDescriptor(updated));
    dispatchRegistryChanged(updated.id, 'update');
    return true;
  } catch (err) {
    console.error('Failed to update custom box in localStorage:', err);
    return false;
  }
}

export function getBuiltinIconOverrides() {
  try {
    if (typeof localStorage === 'undefined') return {};
    const raw = localStorage.getItem(CUSTOM_ICONS_KEY);
    const parsed = raw ? JSON.parse(raw) : {};
    return (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) ? parsed : {};
  } catch {
    return {};
  }
}

export function getDefaultBoxIcon(id) {
  const builtin = BUILTIN_DESCRIPTORS.find(b => b.id === id);
  return builtin ? builtin.icon : null;
}

export function updateBoxIcon(id, iconSvg) {
  try {
    if (!id || typeof iconSvg !== 'string') return false;
    const trimmed = iconSvg.trim();
    if (!trimmed) return false;

    const builtin = BUILTIN_DESCRIPTORS.find(b => b.id === id);
    if (builtin) {
      const overrides = getBuiltinIconOverrides();
      if (trimmed === (builtin.icon || '').trim()) {
        delete overrides[id];
      } else {
        overrides[id] = trimmed;
      }
      if (typeof localStorage !== 'undefined') {
        if (Object.keys(overrides).length === 0) {
          localStorage.removeItem(CUSTOM_ICONS_KEY);
        } else {
          localStorage.setItem(CUSTOM_ICONS_KEY, JSON.stringify(overrides));
        }
      }
      const current = registryMap.get(id) || builtin;
      registryMap.set(id, { ...current, icon: trimmed, defaultIcon: builtin.icon });
      dispatchRegistryChanged(id, 'icon');
      return true;
    }

    return updateCustomBox(id, { icon: trimmed });
  } catch (err) {
    console.error('Failed to update box icon:', err);
    return false;
  }
}

export function resetBoxIcon(id) {
  const defaultIcon = getDefaultBoxIcon(id);
  if (!defaultIcon) return false;
  return updateBoxIcon(id, defaultIcon);
}

export function getBuiltinLabelOverrides() {
  try {
    if (typeof localStorage === 'undefined') return {};
    const raw = localStorage.getItem(RENAMED_BOXES_KEY);
    const parsed = raw ? JSON.parse(raw) : {};
    return (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) ? parsed : {};
  } catch {
    return {};
  }
}

export function getBoxMetaOverrides() {
  const merged = {};
  const legacyLabels = getBuiltinLabelOverrides();
  Object.entries(legacyLabels).forEach(([id, lbl]) => {
    if (typeof lbl === 'string' && lbl.trim()) {
      merged[id] = { label: lbl.trim() };
    }
  });
  try {
    if (typeof localStorage === 'undefined') return merged;
    const raw = localStorage.getItem(BOX_META_OVERRIDES_KEY);
    const parsed = raw ? JSON.parse(raw) : {};
    if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
      Object.entries(parsed).forEach(([id, entry]) => {
        if (entry && typeof entry === 'object' && !Array.isArray(entry)) {
          merged[id] = { ...(merged[id] || {}), ...entry };
        }
      });
    }
  } catch {
    // ignore malformed storage
  }
  return merged;
}

function readRawBoxMetaOverrides() {
  try {
    if (typeof localStorage === 'undefined') return {};
    const raw = localStorage.getItem(BOX_META_OVERRIDES_KEY);
    const parsed = raw ? JSON.parse(raw) : {};
    return (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) ? parsed : {};
  } catch {
    return {};
  }
}

function writeRawBoxMetaOverrides(overrides) {
  if (typeof localStorage === 'undefined') return;
  if (!overrides || Object.keys(overrides).length === 0) {
    localStorage.removeItem(BOX_META_OVERRIDES_KEY);
  } else {
    localStorage.setItem(BOX_META_OVERRIDES_KEY, JSON.stringify(overrides));
  }
}

export function getDefaultBoxLabel(id) {
  const builtin = BUILTIN_DESCRIPTORS.find(b => b.id === id);
  return builtin ? builtin.label : null;
}

export function getDefaultBoxMeta(id) {
  const builtin = BUILTIN_DESCRIPTORS.find(b => b.id === id);
  if (builtin) {
    const filing = getFallbackFilingMeta(id);
    return {
      label: builtin.label,
      labelId: filing.labelId || '',
      code: filing.code,
      customId: filing.customId || builtin.id,
      role: filing.role,
      roleId: filing.roleId || ''
    };
  }
  const custom = getCustomBox(id) || registryMap.get(id);
  if (!custom) return null;
  const filing = getFallbackFilingMeta(id);
  return {
    label: custom.defaultLabel || custom.label || id,
    labelId: custom.defaultLabelId ?? custom.labelId ?? '',
    code: custom.defaultCode || filing.code,
    customId: custom.defaultCustomId || id,
    role: custom.defaultRole || filing.role,
    roleId: custom.defaultRoleId ?? custom.roleId ?? filing.roleId
  };
}

export function updateBoxMeta(id, updates = {}) {
  try {
    if (!id || !updates || typeof updates !== 'object') return false;

    const cleanField = (key, allowEmpty = false) => {
      if (updates[key] === undefined) return undefined;
      if (typeof updates[key] !== 'string') return null;
      const t = updates[key].trim();
      if (!t) return allowEmpty ? '' : null;
      return t;
    };

    const nextLabel = cleanField('label');
    const nextLabelId = cleanField('labelId', true);
    const nextCode = cleanField('code');
    const nextCustomId = cleanField('customId');
    const nextRole = cleanField('role');
    const nextRoleId = cleanField('roleId', true);

    if (
      nextLabel === null || nextLabelId === null ||
      nextCode === null || nextCustomId === null ||
      nextRole === null || nextRoleId === null
    ) {
      return false;
    }

    const builtin = BUILTIN_DESCRIPTORS.find(b => b.id === id);
    if (builtin) {
      const def = getDefaultBoxMeta(id);
      const current = registryMap.get(id) || { ...builtin, ...def };
      const finalLabel = nextLabel ?? current.label ?? def.label;
      const finalLabelId = nextLabelId !== undefined
        ? (nextLabelId || def.labelId)
        : (current.labelId ?? def.labelId);
      const finalCode = nextCode ?? current.code ?? def.code;
      const finalCustomId = nextCustomId ?? current.customId ?? def.customId;
      const finalRole = nextRole ?? current.role ?? def.role;
      const finalRoleId = nextRoleId !== undefined
        ? (nextRoleId || def.roleId)
        : (current.roleId ?? def.roleId);

      const overrides = readRawBoxMetaOverrides();
      const entry = {};
      if (finalLabel !== def.label) entry.label = finalLabel;
      if (finalLabelId !== def.labelId) entry.labelId = finalLabelId;
      if (finalCode !== def.code) entry.code = finalCode;
      if (finalCustomId !== def.customId) entry.customId = finalCustomId;
      if (finalRole !== def.role) entry.role = finalRole;
      if (finalRoleId !== def.roleId) entry.roleId = finalRoleId;

      if (Object.keys(entry).length === 0) {
        delete overrides[id];
      } else {
        overrides[id] = entry;
      }
      writeRawBoxMetaOverrides(overrides);

      const labelOverrides = getBuiltinLabelOverrides();
      if (finalLabel === def.label) {
        delete labelOverrides[id];
      } else {
        labelOverrides[id] = finalLabel;
      }
      if (typeof localStorage !== 'undefined') {
        if (Object.keys(labelOverrides).length === 0) {
          localStorage.removeItem(RENAMED_BOXES_KEY);
        } else {
          localStorage.setItem(RENAMED_BOXES_KEY, JSON.stringify(labelOverrides));
        }
      }

      registryMap.set(id, {
        ...current,
        label: finalLabel,
        defaultLabel: def.label,
        labelId: finalLabelId,
        defaultLabelId: def.labelId,
        code: finalCode,
        defaultCode: def.code,
        customId: finalCustomId,
        defaultCustomId: def.customId,
        role: finalRole,
        defaultRole: def.role,
        roleId: finalRoleId,
        defaultRoleId: def.roleId
      });
      dispatchRegistryChanged(id, 'meta');
      return true;
    }

    const custom = getCustomBox(id);
    if (!custom) return false;
    const def = getDefaultBoxMeta(id);
    const patch = {
      defaultLabel: custom.defaultLabel || custom.label || id,
      defaultLabelId: custom.defaultLabelId ?? custom.labelId ?? '',
      defaultCode: custom.defaultCode || def.code,
      defaultCustomId: custom.defaultCustomId || id,
      defaultRole: custom.defaultRole || def.role,
      defaultRoleId: custom.defaultRoleId ?? custom.roleId ?? def.roleId
    };
    if (nextLabel !== undefined) patch.label = nextLabel;
    if (nextLabelId !== undefined) patch.labelId = nextLabelId;
    if (nextCode !== undefined) patch.code = nextCode;
    if (nextCustomId !== undefined) patch.customId = nextCustomId;
    if (nextRole !== undefined) patch.role = nextRole;
    if (nextRoleId !== undefined) patch.roleId = nextRoleId;
    return updateCustomBox(id, patch);
  } catch (err) {
    console.error('Failed to update box meta:', err);
    return false;
  }
}

export function resetBoxMeta(id) {
  const def = getDefaultBoxMeta(id);
  if (!def) return false;
  return updateBoxMeta(id, def);
}

export function renameBox(id, newLabel) {
  return updateBoxMeta(id, { label: newLabel });
}

export function resetBoxLabel(id) {
  const defaultLabel = getDefaultBoxLabel(id);
  if (!defaultLabel) return false;
  return updateBoxMeta(id, { label: defaultLabel });
}

export function getDeletedBuiltinIds() {
  try {
    if (typeof localStorage === 'undefined') return [];
    const raw = localStorage.getItem(DELETED_BUILTINS_KEY);
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
}

export function restoreAllBuiltinBoxes() {
  try {
    if (typeof localStorage !== 'undefined') {
      localStorage.removeItem(DELETED_BUILTINS_KEY);
    }
    initRegistry();
    dispatchRegistryChanged('all', 'restore');
    return true;
  } catch {
    return false;
  }
}

export function resetAllLocalCatalogData() {
  try {
    if (typeof localStorage !== 'undefined') {
      localStorage.removeItem(STORAGE_KEY);
      localStorage.removeItem(DELETED_BUILTINS_KEY);
      localStorage.removeItem(RENAMED_BOXES_KEY);
      localStorage.removeItem(BOX_META_OVERRIDES_KEY);
      localStorage.removeItem(CUSTOM_ICONS_KEY);
      localStorage.removeItem(WORKSPACE_CUTOUTS_STORAGE_KEY);
      localStorage.removeItem(FOLD3D_STORAGE_KEY);
      localStorage.removeItem(STUDIO3D_HANDOFF_KEY);
      // Clear any saved Studio drafts
      const draftKeys = [];
      for (let i = 0; i < (localStorage.length || 0); i++) {
        const k = typeof localStorage.key === 'function' ? localStorage.key(i) : null;
        if (k && k.startsWith(STUDIO_DRAFT_PREFIX)) draftKeys.push(k);
      }
      draftKeys.forEach(k => localStorage.removeItem(k));
    }
    initRegistry();
    dispatchRegistryChanged('all', 'reset');
    return true;
  } catch (err) {
    console.error('Failed to reset local catalog data:', err);
    return false;
  }
}

export function deleteCustomBox(id) {
  try {
    if (typeof localStorage === 'undefined' || !id) return false;
    const isBuiltin = BUILTIN_DESCRIPTORS.some(b => b.id === id);

    if (isBuiltin) {
      const deletedIds = getDeletedBuiltinIds();
      if (!deletedIds.includes(id)) {
        deletedIds.push(id);
        localStorage.setItem(DELETED_BUILTINS_KEY, JSON.stringify(deletedIds));
      }
      deleteFold3DConfig(id);
      registryMap.delete(id);
      dispatchRegistryChanged(id, 'delete');
      return true;
    }

    const list = listCustomBoxes();
    const nextList = list.filter(item => item.id !== id);
    if (nextList.length === list.length && !registryMap.has(id)) {
      return false;
    }
    localStorage.setItem(STORAGE_KEY, JSON.stringify(nextList));
    deleteFold3DConfig(id);
    registryMap.delete(id);
    dispatchRegistryChanged(id, 'delete');
    return true;
  } catch (err) {
    console.error('Failed to delete box:', err);
    return false;
  }
}

export function initRegistry() {
  registryMap.clear();
  const deletedBuiltins = getDeletedBuiltinIds();
  const labelOverrides = getBuiltinLabelOverrides();
  const metaOverrides = getBoxMetaOverrides();
  const iconOverrides = getBuiltinIconOverrides();
  BUILTIN_DESCRIPTORS.forEach(desc => {
    if (!deletedBuiltins.includes(desc.id)) {
      const defMeta = getDefaultBoxMeta(desc.id);
      const ov = metaOverrides[desc.id] || {};
      const customLabel = typeof ov.label === 'string' && ov.label.trim()
        ? ov.label.trim()
        : (typeof labelOverrides[desc.id] === 'string' && labelOverrides[desc.id].trim()
          ? labelOverrides[desc.id].trim()
          : defMeta.label);
      const customLabelId = typeof ov.labelId === 'string' && ov.labelId.trim()
        ? ov.labelId.trim()
        : defMeta.labelId;
      const customCode = typeof ov.code === 'string' && ov.code.trim()
        ? ov.code.trim()
        : defMeta.code;
      const customId = typeof ov.customId === 'string' && ov.customId.trim()
        ? ov.customId.trim()
        : defMeta.customId;
      const customRole = typeof ov.role === 'string' && ov.role.trim()
        ? ov.role.trim()
        : defMeta.role;
      const customRoleId = typeof ov.roleId === 'string' && ov.roleId.trim()
        ? ov.roleId.trim()
        : defMeta.roleId;
      const customIcon = typeof iconOverrides[desc.id] === 'string' && iconOverrides[desc.id].trim()
        ? iconOverrides[desc.id].trim()
        : desc.icon;
      registryMap.set(desc.id, {
        ...desc,
        label: customLabel,
        defaultLabel: defMeta.label,
        labelId: customLabelId,
        defaultLabelId: defMeta.labelId,
        code: customCode,
        defaultCode: defMeta.code,
        customId,
        defaultCustomId: defMeta.customId,
        role: customRole,
        defaultRole: defMeta.role,
        roleId: customRoleId,
        defaultRoleId: defMeta.roleId,
        icon: customIcon,
        defaultIcon: desc.icon
      });
    }
  });
  loadCustomBoxes();
}

export function getBox(id) {
  if (registryMap.size === 0) initRegistry();
  if (registryMap.has(id)) return registryMap.get(id);
  for (const desc of registryMap.values()) {
    if (desc.customId === id || desc.code === id) return desc;
  }
  return undefined;
}

export function allBoxes() {
  if (registryMap.size === 0) initRegistry();
  return Array.from(registryMap.values());
}

export function registerBox(desc) {
  registryMap.set(desc.id, desc);
}

initRegistry();