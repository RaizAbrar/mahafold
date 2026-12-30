/**
 * Local 3D Fold Override & Rig Mode Store (localStorage)
 *
 * Persists per-model `fold3d` configurations (rootPanelId, orientation, node overrides)
 * and rig engine preference (`legacy` vs `auto`) locally in the browser.
 */

export const FOLD3D_STORAGE_KEY = 'mahafold_fold3d_overrides_v1';
export const STUDIO3D_HANDOFF_KEY = 'mahafold_studio3d_handoff_v1';

function readAll() {
  try {
    if (typeof localStorage === 'undefined') return {};
    const raw = localStorage.getItem(FOLD3D_STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' && !Array.isArray(parsed) ? parsed : {};
  } catch {
    return {};
  }
}

function writeAll(map) {
  try {
    if (typeof localStorage === 'undefined') return;
    localStorage.setItem(FOLD3D_STORAGE_KEY, JSON.stringify(map));
    if (typeof window !== 'undefined' && typeof window.dispatchEvent === 'function') {
      window.dispatchEvent(new CustomEvent('maha:fold3d-changed'));
    }
  } catch {
    // ignore quota errors
  }
}

export function getAllFold3DConfigs() {
  return readAll();
}

export function getFold3DConfig(boxId) {
  if (!boxId) return null;
  const all = readAll();
  return all[boxId] || null;
}

export function saveFold3DConfig(boxId, config) {
  if (!boxId) return;
  const all = readAll();
  all[boxId] = {
    ...(config && typeof config === 'object' ? config : {}),
    updatedAt: Date.now()
  };
  writeAll(all);
}

export function deleteFold3DConfig(boxId) {
  if (!boxId) return;
  const all = readAll();
  if (Object.prototype.hasOwnProperty.call(all, boxId)) {
    delete all[boxId];
    writeAll(all);
  }
}

export function setRigModePreference(boxId, mode) {
  if (!boxId) return;
  const existing = getFold3DConfig(boxId) || {};
  saveFold3DConfig(boxId, {
    ...existing,
    rigMode: mode === 'auto' ? 'auto' : 'legacy'
  });
}

export function saveStudio3DHandoff(blueprint, values = {}) {
  try {
    if (typeof localStorage === 'undefined') return;
    localStorage.setItem(STUDIO3D_HANDOFF_KEY, JSON.stringify({
      blueprint,
      values,
      savedAt: Date.now()
    }));
  } catch {
    // ignore
  }
}

export function loadStudio3DHandoff() {
  try {
    if (typeof localStorage === 'undefined') return null;
    const raw = localStorage.getItem(STUDIO3D_HANDOFF_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    return parsed && parsed.blueprint ? parsed : null;
  } catch {
    return null;
  }
}
