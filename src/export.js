import { curType } from './state.js';
import { getVal, showStatus, updateConstraintsUI, getExtraParamDefs } from './ui.js';
import { CUT_COLOR, FOLD_COLOR } from './svg-utils.js';
import { getBox } from './registry.js';
import { checkConstraints } from './constraints.js';
import { regen } from './generators/index.js';
import { t, getLocalizedBoxLabel } from './i18n.js';

export function isExportBlockedByConstraints() {
  const desc = getBox(curType);
  if (!desc) return { severity: 'error', message: 'No active dieline model selected.' };

  // Flush any pending input state & re-render synchronously before exporting
  regen();
  updateConstraintsUI();

  const extraDefs = getExtraParamDefs(desc);
  const values = {
    L: getVal('inp-L', NaN),
    W: getVal('inp-W', NaN),
    H: getVal('inp-H', NaN),
    rim: getVal('inp-rim', 7),
    bleed: getVal('inp-bleed', 0)
  };
  extraDefs.forEach(p => {
    values[p.key] = getVal(`inp-${p.key}`, NaN);
  });

  const paramKeys = new Set(Array.isArray(desc.params) ? desc.params.map(p => p?.key).filter(Boolean) : []);
  const hasExplicitParams = paramKeys.size > 0;
  const baseActiveParams = hasExplicitParams
    ? ['L', 'W', 'H', 'rim', 'bleed'].filter(k => k === 'bleed' || paramKeys.has(k))
    : (curType === 'sleeve'
      ? ['L', 'W', 'bleed']
      : (curType === 'trayhollowwall' ? ['L', 'W', 'H', 'rim', 'bleed'] : ['L', 'W', 'H', 'bleed']));
  const activeParams = [...baseActiveParams, ...extraDefs.map(p => p.key)];

  for (const key of activeParams) {
    const rawDef = desc.params?.find(p => p.key === key) || {};
    const pDef = key === 'bleed'
      ? { min: 0, max: 20, unit: 'mm' }
      : {
        min: Number.isFinite(Number(rawDef.min)) ? Number(rawDef.min) : 10,
        max: Number.isFinite(Number(rawDef.max)) ? Number(rawDef.max) : 2000,
        unit: rawDef.unit || 'mm'
      };
    const val = values[key];
    if (!Number.isFinite(val)) {
      return {
        severity: 'error',
        message: `${key} is required (${pDef.min}–${pDef.max} ${pDef.unit}).`
      };
    }
    if (val < pDef.min - 1e-6 || val > pDef.max + 1e-6) {
      return {
        severity: 'error',
        message: `${key} (${val} ${pDef.unit}) is outside allowed bounds ${pDef.min}–${pDef.max} ${pDef.unit}.`
      };
    }
  }

  if (Array.isArray(desc.constraints) && desc.constraints.length > 0) {
    const violations = checkConstraints(desc.constraints, values);
    const hardErr = violations.find(v => v.severity === 'error');
    if (hardErr) return hardErr;
  }

  return null;
}

export function autoFillExportFields(boxKey) {
  const desc = getBox(boxKey);
  const itemVal = getLocalizedBoxLabel(desc) || desc?.label || boxKey;
  const itemInp = document.getElementById('inp-tb-item');
  if (itemInp) itemInp.value = itemVal;
}

export function buildFilename(ext) {
  const sanitize = s => String(s || '').trim().replace(/[^a-zA-Z0-9()]/g, '-').replace(/-{2,}/g, '-').replace(/^-|-$/g, '');

  const brand = sanitize(document.getElementById('inp-tb-brand')?.value) || 'Brand';
  const item = sanitize(document.getElementById('inp-tb-item')?.value) || 'Item';

  const desc = getBox(curType);
  let sizeClose;
  if (desc?.sizeLabel) {
    const v = {
      L: getVal('inp-L', 120),
      W: getVal('inp-W', 150),
      H: getVal('inp-H', 60)
    };
    sizeClose = desc.sizeLabel(v).replace(/\s+/g, '').replace(/×/g, 'x');
  } else {
    const L = getVal('inp-L', 120);
    const W = getVal('inp-W', 150);
    const H = getVal('inp-H', 60);
    sizeClose = `${L}x${W}x${H}mm`;
  }

  return `${brand}_${item}_Template_${sizeClose}.${ext}`;
}

function prepareExportClone(svg) {
  const clone = svg.cloneNode(true);
  clone.removeAttribute('style');

  clone.querySelectorAll('filter').forEach(f => f.remove());
  clone.querySelectorAll('[data-no-export="true"]').forEach(el => el.remove());
  clone.querySelectorAll('.panel').forEach(p => {
    p.removeAttribute('filter');
    p.setAttribute('fill', 'none');
  });

  const styleEl = clone.querySelector('style');
  if (styleEl) {
    styleEl.textContent = `
      .cut { stroke: ${CUT_COLOR}; stroke-width: 0.5; fill: none; stroke-linecap: round; stroke-linejoin: round; }
      .fold { stroke: ${FOLD_COLOR}; stroke-width: 0.5; stroke-dasharray: 2, 2; fill: none; }
      .panel { fill: none; stroke: none; }
      .lbl { fill: #1D1D1F; font-family: "SF Mono", "Courier New", monospace; font-size: 7px; text-anchor: middle; dominant-baseline: middle; opacity: 0.7; letter-spacing: 0.5px; font-weight: 500; }
      .dimlbl { fill: #86868B; font-family: "SF Mono", "Courier New", monospace; font-size: 5px; text-anchor: middle; dominant-baseline: middle; font-weight: 500; }
      .dimline { stroke: #D2D2D7; stroke-width: 0.4; fill: none; }
      .bleed-zone { stroke: #34C759; stroke-width: 0.5; fill: none; stroke-linejoin: round; }
      .tb-line { stroke: #414042; stroke-width: 0.924; stroke-miterlimit: 10; fill: none; }
      .tb-line--dark { stroke: #231F20; stroke-width: 0.924; stroke-miterlimit: 10; fill: none; }
      .tb-empty-slot { fill: #FFFFFF; stroke: #231F20; stroke-width: 0.924; stroke-miterlimit: 10; }
      .tb-swatch-rect { stroke: #231F20; stroke-width: 0.924; stroke-miterlimit: 10; }
      .tb-hatch-line { stroke: #ED1C24; stroke-width: 0.924; stroke-miterlimit: 10; fill: none; }
      .tb-title { fill: #939598; font-family: "Poppins", Arial, Helvetica, sans-serif; font-size: 23.11px; font-weight: 400; }
      .tb-label { fill: #414042; font-family: "Poppins", Arial, Helvetica, sans-serif; font-size: 7.185px; font-weight: 400; opacity: 0.6; }
      .tb-val { fill: #414042; font-family: "Poppins", Arial, Helvetica, sans-serif; font-size: 10.462px; font-weight: 600; text-anchor: middle; }
      .tb-logo { fill: #1C1C1E; }
    `;
  }

  const groupElementsByClass = (cls, groupId) => {
    const els = Array.from(clone.querySelectorAll(`.${cls}`));
    if (els.length === 0) return;
    const parent = els[0].parentNode;
    const grp = document.createElementNS('http://www.w3.org/2000/svg', 'g');
    grp.setAttribute('id', groupId);
    parent.insertBefore(grp, els[0]);
    els.forEach(el => grp.appendChild(el));
  };

  groupElementsByClass('fold', 'FoldLine');
  groupElementsByClass('cut', 'CutLine');

  return clone;
}

export function buildCleanExportSvgString() {
  const svg = document.getElementById('svg-canvas');
  if (!svg) return '';
  const clone = prepareExportClone(svg);

  const sheetW = parseFloat(svg.dataset.sheetW) || parseFloat(document.getElementById('sheet-w')?.textContent) || 100;
  const sheetH = parseFloat(svg.dataset.sheetH) || parseFloat(document.getElementById('sheet-h')?.textContent) || 100;

  clone.setAttribute('xmlns', 'http://www.w3.org/2000/svg');
  clone.setAttribute('xmlns:xlink', 'http://www.w3.org/1999/xlink');
  clone.setAttribute('width', sheetW + 'mm');
  clone.setAttribute('height', sheetH + 'mm');

  const scaleFactor = 72 / 25.4;
  clone.setAttribute('viewBox', `0 0 ${sheetW * scaleFactor} ${sheetH * scaleFactor}`);

  const wrapperG = document.createElementNS('http://www.w3.org/2000/svg', 'g');
  wrapperG.setAttribute('transform', `scale(${scaleFactor})`);

  while (clone.firstChild) {
    wrapperG.appendChild(clone.firstChild);
  }
  clone.appendChild(wrapperG);

  const comment = document.createComment(
    ` MAHAFOLD — Dieline Generator Export | 1:1 Scale in mm for Adobe Illustrator / Figma | Cut lines: ${CUT_COLOR} | Fold lines: ${FOLD_COLOR} `
  );
  clone.insertBefore(comment, clone.firstChild);

  const serializer = new XMLSerializer();
  return serializer.serializeToString(clone);
}

export async function copySVGToClipboard() {
  const err = isExportBlockedByConstraints();
  if (err) {
    showStatus(`Export blocked: ${err.message}`);
    return false;
  }

  const svgStr = buildCleanExportSvgString();
  if (!svgStr) {
    showStatus(t('status.copyFailed'));
    return false;
  }

  try {
    if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
      await navigator.clipboard.writeText(svgStr);
      showStatus(t('status.copiedSvg'));
      return true;
    }
  } catch {
    // Fall back to hidden textarea below
  }

  try {
    const ta = document.createElement('textarea');
    ta.value = svgStr;
    ta.setAttribute('readonly', '');
    ta.style.position = 'fixed';
    ta.style.left = '-9999px';
    document.body.appendChild(ta);
    ta.select();
    const copied = document.execCommand('copy');
    document.body.removeChild(ta);
    if (copied) {
      showStatus(t('status.copiedSvg'));
      return true;
    }
  } catch {
    // ignore
  }

  showStatus(t('status.copyFailed'));
  return false;
}

export function exportSVG() {
  const err = isExportBlockedByConstraints();
  if (err) {
    showStatus(`Export blocked: ${err.message}`);
    return false;
  }

  const svgStr = buildCleanExportSvgString();
  const blob = new Blob([svgStr], { type: 'image/svg+xml;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.download = buildFilename('svg');
  a.href = url;
  a.click();
  URL.revokeObjectURL(url);

  showStatus(t('status.svgExported'));
  return true;
}

export async function exportPDF() {
  const err = isExportBlockedByConstraints();
  if (err) {
    showStatus(`Export blocked: ${err.message}`);
    return false;
  }
  showStatus(t('status.pdfGenerating'));
  try {
    const s = document.getElementById('svg-canvas');
    const c = prepareExportClone(s);

    const w = parseFloat(s.dataset.sheetW) || parseFloat(document.getElementById('sheet-w')?.textContent);
    const h = parseFloat(s.dataset.sheetH) || parseFloat(document.getElementById('sheet-h')?.textContent);

    c.setAttribute('width', w + 'mm');
    c.setAttribute('height', h + 'mm');
    c.setAttribute('viewBox', `0 0 ${w} ${h}`);

    const { jsPDF } = window.jspdf;
    const doc = new jsPDF({
      orientation: w > h ? 'landscape' : 'portrait',
      unit: 'mm',
      format: [w, h]
    });

    await doc.svg(c, {
      x: 0,
      y: 0,
      width: w,
      height: h
    });

    doc.save(buildFilename('pdf'));
    showStatus(t('status.pdfExported'));
    return true;
  } catch (error) {
    console.error('PDF Export Error:', error);
    showStatus(t('status.pdfError'));
    return false;
  }
}