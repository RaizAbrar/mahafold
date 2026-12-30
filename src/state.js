export let curType = 'rtebox';
export let isHandleActive = false;
export let zoomLevel = 1;
export let panX = 0;
export let panY = 0;
export let isDragging = false;
export let dragStart = { x: 0, y: 0 };
export let opts = { cut: true, fold: true, bleed: true, dims: true, labels: true, titleblock: true };
export let fillColor = '#E1D5C9';
export let viewMode = '2d';
export let foldProgress = 0.85;
export let boardCaliper = 0.5;

export const CONFIG = {
  PAD_BASE: 40,
  GLUE_BAG: 15,
  GLUE_SLEEVE: 15,
  SLEEVE_FLAP_CUT: 5,
};

export const savedState = {
  paperbag: { L: 130, W: 75, H: 175, bleed: 3, topfold: 40, handle: false, hw: 80, hh: 25 },
  sleeve: { L: 125, W: 125, H: 125, bleed: 3 },
  boxtype1: { L: 300, W: 210, H: 70, bleed: 3 },
  traydoublewall: { L: 270, W: 255, H: 37, bleed: 3 },
  mailerbox: { L: 150, W: 220, H: 40, bleed: 3 },
  rtebox: { L: 120, W: 40, H: 130, bleed: 3 },
  ttslbbox: { L: 150, W: 100, H: 70, bleed: 3 },
  gableslb: { L: 150, W: 150, H: 160, bleed: 3 },
  gableautolock: { L: 180, W: 120, H: 80, board: 0.42, bleed: 3 },
  trayhollowwall: { L: 250, W: 130, H: 40, rim: 7, bleed: 3 },
  hotdogtray: { L: 120, W: 50, H: 35, bleed: 3 },
  ttalbbox: { L: 120, W: 60, H: 160, bleed: 3 },
  hlsltbox: { L: 220, W: 110, H: 80, bleed: 3 },
  stebox: { L: 120, W: 60, H: 160, bleed: 3 }
};

export function setCurType(type) { curType = type; }
export function setIsHandleActive(val) { isHandleActive = val; }
export function setZoomLevel(val) { zoomLevel = val; }
export function setPanX(val) { panX = val; }
export function setPanY(val) { panY = val; }
export function setIsDragging(val) { isDragging = val; }
export function setDragStart(val) { dragStart = val; }
export function setFillColor(val) { fillColor = val; }
export function setViewMode(val) { viewMode = val === '3d' ? '3d' : '2d'; }
export function setFoldProgress(val) { foldProgress = Math.max(0, Math.min(1, Number(val) || 0)); }
export function setBoardCaliper(val) { boardCaliper = Math.max(0.2, Math.min(5, Number(val) || 0.5)); }
export function toggleOptState(k) { opts[k] = !opts[k]; return opts[k]; }

export function ensureSavedState(id, descOrParams = []) {
  const paramList = Array.isArray(descOrParams)
    ? descOrParams
    : (Array.isArray(descOrParams?.params) ? descOrParams.params : []);
  if (!savedState[id]) {
    const seeded = {};
    paramList.forEach(p => {
      if (p && p.key && p.def !== undefined) {
        seeded[p.key] = p.def;
      }
    });
    const hasParamList = paramList.length > 0;
    const hasHParam = !hasParamList || paramList.some(p => p && p.key === 'H');
    savedState[id] = {
      L: seeded.L ?? 120,
      W: seeded.W ?? 150,
      ...(hasHParam ? { H: seeded.H ?? 60 } : {}),
      bleed: seeded.bleed ?? 3,
      ...seeded
    };
  } else {
    paramList.forEach(p => {
      if (p && p.key && p.def !== undefined && savedState[id][p.key] === undefined) {
        savedState[id][p.key] = p.def;
      }
    });
  }
  return savedState[id];
}

export function removeSavedState(id) {
  if (id && savedState[id]) {
    delete savedState[id];
  }
}