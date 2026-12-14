import { opts, CONFIG } from './state.js';
import { setupSVGCanvas, makeSVGGroup, rect, line, path, text, dimArrow, getOffsetPath } from './svg-utils.js';
import { TB_WIDTH, TB_HEIGHT } from './svg-utils.js';
import { updateInfo, genTitleBlock } from './ui.js';
import { getBoxCutouts, evaluateWorkspaceCutouts } from './cutouts.js';

let selectedCutoutIdOverlay = null;
let activeSnapGuides = null;
let lastRenderContext = null;

export function setSelectedCutoutOverlayState({ selectedId = null, snapGuides = null } = {}) {
  selectedCutoutIdOverlay = selectedId || null;
  activeSnapGuides = snapGuides || null;
}

export function getLastRenderContext() {
  return lastRenderContext;
}

/**
 * Convert structured command array into an SVG path 'd' string
 * e.g. [['M', x, y], ['L', x, y], ['C', x1, y1, x2, y2, x, y], ['Z']]
 */
export function commandsToD(cmds) {
  if (typeof cmds === 'string') return cmds;
  if (!Array.isArray(cmds)) return '';
  return cmds.map(cmd => {
    if (typeof cmd === 'string') return cmd;
    if (!Array.isArray(cmd) || cmd.length === 0) return '';
    const type = cmd[0];
    const args = cmd.slice(1).map(n => typeof n === 'number' ? Number(n.toFixed(3)) : n);
    return `${type}${args.join(' ')}`;
  }).join(' ');
}

/**
 * Shared renderer for box descriptors
 * @param {Object} desc Box descriptor
 * @param {Object} values Parameter values
 */
export function renderDescriptor(desc, values) {
  const bleed = Number(values.bleed ?? 0);
  const pad = bleed + CONFIG.PAD_BASE;

  // 1. Calculate geometry from descriptor
  const geom = desc.geometry(values);
  const rawW = geom.w;
  const rawH = geom.h;

  // 2. Artboard dimensions (matching exact sizing logic)
  const totalW = opts.titleblock ? Math.max(rawW + pad * 2, TB_WIDTH + 40) : rawW + pad * 2;
  const totalH = opts.titleblock ? rawH + pad * 2 + TB_HEIGHT + 20 : rawH + pad * 2;

  const svg = setupSVGCanvas(totalW, totalH);
  const g = makeSVGGroup();

  // Origin is center of raw bounding box (as specified in plan: origin=center of raw bbox, y down)
  const cx = totalW / 2;
  const cy = pad + rawH / 2;

  // Evaluate interactive workspace cutouts & panel targets
  const cutoutEval = evaluateWorkspaceCutouts(desc, values, geom, getBoxCutouts(desc.id));
  lastRenderContext = {
    boxId: desc.id,
    cx,
    cy,
    rawW,
    rawH,
    totalW,
    totalH,
    panels: cutoutEval.panels,
    evaluatedCutouts: cutoutEval.items
  };

  // 3. Render Bleed Zone
  if (opts.bleed && bleed > 0) {
    if (desc.bleedMode === 'bbox' || !desc.bleedMode) {
      const minX = cx - rawW / 2 - bleed;
      const minY = cy - rawH / 2 - bleed;
      rect(g, minX, minY, rawW + bleed * 2, rawH + bleed * 2, 'bleed-zone');
    } else if (desc.bleedMode === 'offset' && geom.outlines && geom.outlines.length > 0) {
      geom.outlines.forEach(outlineCmds => {
        const d = commandsToD(outlineCmds);
        // Translate to canvas coordinates if outline is centered
        const fullD = geom.centered === false ? d : shiftPathD(d, cx, cy);
        const bleedD = getOffsetPath(fullD, bleed);
        path(g, bleedD, 'bleed-zone');
      });
    }
  }

  // 4. Render Panels (base fill & shadow)
  if (geom.outlines && geom.outlines.length > 0) {
    geom.outlines.forEach(outlineCmds => {
      const d = commandsToD(outlineCmds);
      const fullD = geom.centered === false ? d : shiftPathD(d, cx, cy);
      path(g, fullD, 'panel');
    });
  }

  // 5. Render Folds
  if (opts.fold && geom.folds) {
    geom.folds.forEach(f => {
      if (Array.isArray(f) && typeof f[0] === 'number' && f.length >= 4) {
        const ox = geom.centered === false ? 0 : cx;
        const oy = geom.centered === false ? 0 : cy;
        line(g, ox + f[0], oy + f[1], ox + f[2], oy + f[3], 'fold');
      } else if (Array.isArray(f)) {
        const d = commandsToD(f);
        const fullD = geom.centered === false ? d : shiftPathD(d, cx, cy);
        path(g, fullD, 'fold');
      } else if (typeof f === 'string') {
        const fullD = geom.centered === false ? f : shiftPathD(f, cx, cy);
        path(g, fullD, 'fold');
      }
    });
  }

  // 6. Render Cuts
  if (opts.cut) {
    if (geom.outlines) {
      geom.outlines.forEach(outlineCmds => {
        const d = commandsToD(outlineCmds);
        const fullD = geom.centered === false ? d : shiftPathD(d, cx, cy);
        path(g, fullD, 'cut');
      });
    }
    if (geom.cuts) {
      geom.cuts.forEach(c => {
        if (typeof c === 'string') {
          const fullD = geom.centered === false ? c : shiftPathD(c, cx, cy);
          path(g, fullD, 'cut');
        } else if (Array.isArray(c)) {
          const d = commandsToD(c);
          const fullD = geom.centered === false ? d : shiftPathD(d, cx, cy);
          path(g, fullD, 'cut');
        }
      });
    }
    if (cutoutEval.items.length > 0) {
      cutoutEval.items.forEach(item => {
        item.paths.forEach(cmds => {
          const d = commandsToD(cmds);
          const fullD = geom.centered === false ? d : shiftPathD(d, cx, cy);
          const pEl = path(g, fullD, 'cut custom-cutout-path');
          pEl.setAttribute('data-cutout-id', item.cutout.id);
        });
      });
    }
  }

  // 6b. Non-exported interactive cutout overlay (hit boxes, selection, <5mm warning, snap guides)
  if (cutoutEval.items.length > 0) {
    const ox = geom.centered === false ? 0 : cx;
    const oy = geom.centered === false ? 0 : cy;
    const overlayG = makeSVGGroup();
    overlayG.setAttribute('id', 'cutout-ui-overlay');
    overlayG.setAttribute('data-no-export', 'true');

    if (activeSnapGuides?.panel) {
      const sp = activeSnapGuides.panel;
      if (activeSnapGuides.snapX) {
        line(overlayG, ox + sp.cx, oy + sp.yT - 4, ox + sp.cx, oy + sp.yB + 4, 'cutout-snap-line');
      }
      if (activeSnapGuides.snapY) {
        line(overlayG, ox + sp.xL - 4, oy + sp.cy, ox + sp.xR + 4, oy + sp.cy, 'cutout-snap-line');
      }
    }

    cutoutEval.items.forEach(item => {
      const b = item.bbox;
      const padHit = 3;
      const hitRect = rect(
        overlayG,
        ox + b.minX - padHit,
        oy + b.minY - padHit,
        b.w + padHit * 2,
        b.h + padHit * 2,
        'cutout-hit'
      );
      hitRect.setAttribute('data-cutout-id', item.cutout.id);

      const isSel = selectedCutoutIdOverlay === item.cutout.id;
      const hasWarn = item.status !== 'ok';
      if (isSel || hasWarn) {
        const boxPad = isSel ? 2.2 : 1.6;
        const boxCls = hasWarn && !isSel ? 'cutout-warn-box' : (hasWarn ? 'cutout-warn-box' : 'cutout-sel-box');
        rect(
          overlayG,
          ox + b.minX - boxPad,
          oy + b.minY - boxPad,
          b.w + boxPad * 2,
          b.h + boxPad * 2,
          boxCls
        );
        if (isSel && hasWarn) {
          rect(
            overlayG,
            ox + b.minX - 3.6,
            oy + b.minY - 3.6,
            b.w + 7.2,
            b.h + 7.2,
            'cutout-sel-box'
          );
        }
      }
    });

    g.appendChild(overlayG);
  }

  // 7. Render Labels
  if (opts.labels && geom.labels) {
    const ox = geom.centered === false ? 0 : cx;
    const oy = geom.centered === false ? 0 : cy;
    geom.labels.forEach(lbl => {
      text(g, ox + lbl.x, oy + lbl.y, lbl.t, lbl.cls || 'lbl');
    });
  }

  // 8. Render Dimensions
  if (opts.dims && geom.dims) {
    const ox = geom.centered === false ? 0 : cx;
    const oy = geom.centered === false ? 0 : cy;
    geom.dims.forEach(dim => {
      dimArrow(g, ox + dim.x1, oy + dim.y1, ox + dim.x2, oy + dim.y2, dim.t, dim.horiz);
    });
  }

  // 9. Update open size & info (before Title Block so #inp-tb-size is current)
  const sizeText = desc.sizeLabel ? desc.sizeLabel(values) : `${values.L} × ${values.W} × ${values.H} mm`;
  const infoText = `${desc.label} · ${sizeText}`;
  updateInfo(Math.round(rawW), Math.round(rawH), infoText);

  // 10. Title Block
  genTitleBlock(g, (totalW - TB_WIDTH) / 2, totalH - pad - TB_HEIGHT);
  svg.appendChild(g);
}

/**
 * Accurately scale and translate any SVG path 'd' string across all SVG path commands
 * (M, m, L, l, H, h, V, v, C, c, S, s, Q, q, T, t, A, a, Z, z).
 * Preserves arc radii, rotation angles, and large-arc/sweep flags without distortion.
 */
export function transformSvgPath(d, sx = 1, sy = 1, dx = 0, dy = 0) {
  if (!d || typeof d !== 'string') return '';
  if (sx === 1 && sy === 1 && dx === 0 && dy === 0) return d;

  const fmt = n => Number(n.toFixed(3));
  const numRe = /[+-]?(?:\d+\.?\d*|\.\d+)(?:e[+-]?\d+)?/gi;

  let isFirstMove = true;

  return d.replace(/([MmLlHhVvCcSsQqTtAaZz])([^MmLlHhVvCcSsQqTtAaZz]*)/g, (_, cmd, argStr) => {
    const upper = cmd.toUpperCase();
    if (upper === 'Z') return cmd;

    const nums = (argStr.match(numRe) || []).map(Number);
    if (nums.length === 0) return cmd;

    const isRel = cmd === cmd.toLowerCase();
    const out = [];

    if (upper === 'H') {
      for (let i = 0; i < nums.length; i++) {
        out.push(fmt(isRel ? nums[i] * sx : nums[i] * sx + dx));
      }
    } else if (upper === 'V') {
      for (let i = 0; i < nums.length; i++) {
        out.push(fmt(isRel ? nums[i] * sy : nums[i] * sy + dy));
      }
    } else if (upper === 'A') {
      for (let i = 0; i + 6 < nums.length; i += 7) {
        const rx = fmt(Math.abs(nums[i] * sx));
        const ry = fmt(Math.abs(nums[i + 1] * sy));
        const rot = nums[i + 2];
        const largeArc = nums[i + 3];
        const sweep = nums[i + 4];
        const x = fmt(isRel ? nums[i + 5] * sx : nums[i + 5] * sx + dx);
        const y = fmt(isRel ? nums[i + 6] * sy : nums[i + 6] * sy + dy);
        out.push(`${rx},${ry} ${rot} ${largeArc},${sweep} ${x},${y}`);
      }
    } else {
      for (let i = 0; i + 1 < nums.length; i += 2) {
        const treatAbs = !isRel || (cmd === 'm' && isFirstMove && i === 0);
        const x = fmt(treatAbs ? nums[i] * sx + dx : nums[i] * sx);
        const y = fmt(treatAbs ? nums[i + 1] * sy + dy : nums[i + 1] * sy);
        out.push(`${x},${y}`);
      }
    }

    if (upper === 'M') isFirstMove = false;
    return `${cmd}${out.join(' ')} `;
  }).trim();
}

/**
 * Helper to offset standard SVG path strings (M, L, C, Q, A, Z, relative commands, etc.)
 */
export function shiftPathD(d, dx, dy) {
  return transformSvgPath(d, 1, 1, dx, dy);
}
