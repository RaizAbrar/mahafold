/**
 * Shared Dieline Geometry Primitives & Descriptor Helpers
 * Pure ES module (Node + browser compatible, zero DOM dependencies).
 * Produces command tuples, exact on-curve bounding boxes, centered geometry,
 * and standard carton flaps compatible with src/render.js & src/export.js.
 */

export const DEG = deg => (deg * Math.PI) / 180;

export function roundHalfUp(x) {
  return Math.floor(x + 0.5);
}

export function round3(x) {
  return Number(x.toFixed(3));
}

export function clamp(v, lo, hi) {
  return Math.max(lo, Math.min(hi, v));
}

/**
 * Approximate a circular arc from a0Deg to a1Deg using cubic Beziers.
 * @returns {Array} Array of ['C', [x1,y1], [x2,y2], [x3,y3]] tuples
 */
export function arcCubics(cx, cy, r, a0Deg, a1Deg, segs = 2) {
  const a0 = DEG(a0Deg);
  const a1 = DEG(a1Deg);
  const dt = (a1 - a0) / segs;
  const k = (4 / 3) * Math.tan(dt / 4);
  const out = [];
  for (let i = 0; i < segs; i++) {
    const t0 = a0 + i * dt;
    const t1 = t0 + dt;
    const x0 = cx + r * Math.cos(t0);
    const y0 = cy + r * Math.sin(t0);
    const x3 = cx + r * Math.cos(t1);
    const y3 = cy + r * Math.sin(t1);
    out.push([
      'C',
      [x0 - k * r * Math.sin(t0), y0 + k * r * Math.cos(t0)],
      [x3 + k * r * Math.sin(t1), y3 - k * r * Math.cos(t1)],
      [x3, y3]
    ]);
  }
  return out;
}

/**
 * Approximate an elliptical arc from a0Deg to a1Deg using cubic Beziers.
 */
export function ellipseArcCubics(cx, cy, rx, ry, a0Deg, a1Deg, segs = 2) {
  const a0 = DEG(a0Deg);
  const a1 = DEG(a1Deg);
  const dt = (a1 - a0) / segs;
  const k = (4 / 3) * Math.tan(dt / 4);
  const out = [];
  for (let i = 0; i < segs; i++) {
    const t0 = a0 + i * dt;
    const t1 = t0 + dt;
    const x0 = cx + rx * Math.cos(t0);
    const y0 = cy + ry * Math.sin(t0);
    const x3 = cx + rx * Math.cos(t1);
    const y3 = cy + ry * Math.sin(t1);
    out.push([
      'C',
      [x0 - k * rx * Math.sin(t0), y0 + k * ry * Math.cos(t0)],
      [x3 + k * rx * Math.sin(t1), y3 - k * ry * Math.cos(t1)],
      [x3, y3]
    ]);
  }
  return out;
}

/**
 * Upper tangent angle (in [-360, 0] deg) from circle (cx, cy, r) to target (tx, ty).
 */
export function upperReliefTangentAngle(cx, cy, r, tx, ty) {
  const dx = tx - cx;
  const dy = ty - cy;
  const d = Math.hypot(dx, dy);
  if (d <= r) return -90;
  const base = Math.atan2(dy, dx);
  const alpha = Math.acos(clamp(r / d, -1, 1));
  const a1 = base + alpha;
  const a2 = base - alpha;
  const ang = ((Math.sin(a1) < Math.sin(a2) ? a1 : a2) * 180) / Math.PI;
  return ang > 0 ? ang - 360 : ang;
}

/**
 * Exact relief notch geometry parameters used where dust flaps meet panel folds.
 */
export function notchReliefMetrics({
  boardD = 0.42,
  rNotch = 0.55,
  notchDx = 3.4,
  notchDy = 3.4
} = {}) {
  const safeR = Math.max(boardD, rNotch);
  const foldDx = safeR + Math.sqrt(Math.max(0, safeR * safeR - boardD * boardD));
  const foldAng = (Math.asin(clamp(boardD / safeR, -1, 1)) * 180) / Math.PI;
  const nvx = notchDx - safeR;
  const nvy = -(notchDy - boardD);
  const dist = Math.hypot(nvx, nvy);
  const ratio = dist > 0 ? clamp(safeR / dist, -1, 1) : 0;
  const arcEnd = ((Math.atan2(nvy, nvx) - Math.asin(ratio)) * 180) / Math.PI + 90;
  return { foldDx, foldAng, arcEnd };
}

/**
 * Apply point transform fn([x, y]) -> [x', y'] across L/C element tuples.
 */
export function transformElements(elements, fn) {
  return elements.map(el => {
    if (el[0] === 'L') return ['L', fn(el[1])];
    if (el[0] === 'C') return ['C', fn(el[1]), fn(el[2]), fn(el[3])];
    return el;
  });
}

export function translateElements(elements, dx, dy) {
  return transformElements(elements, ([x, y]) => [x + dx, y + dy]);
}

export function mirrorElementsX(elements, axisX) {
  return transformElements(elements, ([x, y]) => [2 * axisX - x, y]);
}

export function mirrorElementsY(elements, axisY) {
  return transformElements(elements, ([x, y]) => [x, 2 * axisY - y]);
}

export function rotateElements180(elements, cx, cy) {
  return transformElements(elements, ([x, y]) => [2 * cx - x, 2 * cy - y]);
}

/**
 * Reverse an open path defined by (startPt, elements) by reversing segment order
 * and swapping cubic Bezier control handles.
 */
export function reversePathElements(startPt, elements) {
  if (!elements || elements.length === 0) {
    return { startPt: [startPt[0], startPt[1]], elements: [] };
  }
  const endpoints = [startPt];
  for (const el of elements) {
    endpoints.push(el[0] === 'L' ? el[1] : el[3]);
  }
  const newStart = [endpoints[endpoints.length - 1][0], endpoints[endpoints.length - 1][1]];
  const reversed = [];
  for (let i = elements.length - 1; i >= 0; i--) {
    const el = elements[i];
    const prev = [endpoints[i][0], endpoints[i][1]];
    if (el[0] === 'L') {
      reversed.push(['L', prev]);
    } else if (el[0] === 'C') {
      reversed.push(['C', [el[2][0], el[2][1]], [el[1][0], el[1][1]], prev]);
    }
  }
  return { startPt: newStart, elements: reversed };
}

/**
 * Serialize (startPt, elements) into [['M', x, y], ['L', x, y], ['C', ...], ...] command array.
 */
export function buildPathCmds(startPt, elements, { ox = 0, oy = 0, close = false, decimals = 3 } = {}) {
  const fmt = val => Number(val.toFixed(decimals));
  const pt = ([x, y]) => [fmt(x - ox), fmt(y - oy)];
  const cmds = [['M', ...pt(startPt)]];
  for (const el of elements) {
    if (el[0] === 'L') {
      cmds.push(['L', ...pt(el[1])]);
    } else if (el[0] === 'C') {
      cmds.push(['C', ...pt(el[1]), ...pt(el[2]), ...pt(el[3])]);
    }
  }
  if (close) cmds.push(['Z']);
  return cmds;
}

export function centerLine(ax, ay, bx, by, ox = 0, oy = 0, decimals = 3) {
  const fmt = val => Number(val.toFixed(decimals));
  return [fmt(ax - ox), fmt(ay - oy), fmt(bx - ox), fmt(by - oy)];
}

function expandCubicBounds(p0, p1, p2, p3, expandVal) {
  expandVal(p0);
  expandVal(p3);
  const a = -p0 + 3 * p1 - 3 * p2 + p3;
  const b = 2 * (p0 - 2 * p1 + p2);
  const c = p1 - p0;
  const evalAt = t => {
    const mt = 1 - t;
    return mt * mt * mt * p0 + 3 * mt * mt * t * p1 + 3 * mt * t * t * p2 + t * t * t * p3;
  };
  if (Math.abs(a) < 1e-9) {
    if (Math.abs(b) > 1e-9) {
      const t = -c / b;
      if (t > 0 && t < 1) expandVal(evalAt(t));
    }
    return;
  }
  const disc = b * b - 4 * a * c;
  if (disc < 0) return;
  const sqrtD = Math.sqrt(disc);
  const t1 = (-b + sqrtD) / (2 * a);
  const t2 = (-b - sqrtD) / (2 * a);
  if (t1 > 0 && t1 < 1) expandVal(evalAt(t1));
  if (t2 > 0 && t2 < 1) expandVal(evalAt(t2));
}

/**
 * Compute exact on-curve bounding box across command arrays [['M',...], ['L',...], ['C',...], ['Z']].
 */
export function computeCmdsBBox(cmdLists) {
  const list = Array.isArray(cmdLists) && cmdLists.length > 0 && typeof cmdLists[0]?.[0] === 'string'
    ? [cmdLists]
    : (cmdLists || []);

  let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
  const addX = x => { if (x < minX) minX = x; if (x > maxX) maxX = x; };
  const addY = y => { if (y < minY) minY = y; if (y > maxY) maxY = y; };

  for (const cmds of list) {
    if (!Array.isArray(cmds)) continue;
    let curX = 0, curY = 0;
    let subStartX = 0, subStartY = 0;
    for (const cmd of cmds) {
      if (!Array.isArray(cmd) || cmd.length === 0) continue;
      const type = cmd[0];
      if (type === 'M') {
        curX = cmd[1]; curY = cmd[2];
        subStartX = curX; subStartY = curY;
        addX(curX); addY(curY);
      } else if (type === 'L') {
        curX = cmd[1]; curY = cmd[2];
        addX(curX); addY(curY);
      } else if (type === 'C' && cmd.length >= 7) {
        expandCubicBounds(curX, cmd[1], cmd[3], cmd[5], addX);
        expandCubicBounds(curY, cmd[2], cmd[4], cmd[6], addY);
        curX = cmd[5]; curY = cmd[6];
      } else if (type === 'Z' || type === 'z') {
        curX = subStartX; curY = subStartY;
      } else {
        for (let i = 1; i + 1 < cmd.length; i += 2) {
          curX = cmd[i]; curY = cmd[i + 1];
          addX(curX); addY(curY);
        }
      }
    }
  }

  if (!Number.isFinite(minX) || !Number.isFinite(minY)) {
    return { minX: 0, minY: 0, maxX: 0, maxY: 0, w: 0, h: 0 };
  }
  return {
    minX,
    minY,
    maxX,
    maxY,
    w: maxX - minX,
    h: maxY - minY
  };
}

function shiftCmdArray(cmds, ox, oy) {
  return cmds.map(cmd => {
    if (!Array.isArray(cmd) || cmd.length === 0) return cmd;
    const type = cmd[0];
    if (type === 'Z' || type === 'z') return ['Z'];
    const out = [type];
    for (let i = 1; i + 1 < cmd.length; i += 2) {
      out.push(round3(cmd[i] - ox), round3(cmd[i + 1] - oy));
    }
    return out;
  });
}

/**
 * Shift outlines, folds, cuts, labels, and dims so (0, 0) is the exact bbox center.
 */
export function centerGeometry({
  outlines = [],
  folds = [],
  cuts = [],
  labels = [],
  dims = []
}) {
  let bbox = outlines.length > 0 ? computeCmdsBBox(outlines) : { minX: NaN };
  if (!Number.isFinite(bbox.minX) && cuts.length > 0) {
    const cutArrays = cuts.filter(Array.isArray);
    if (cutArrays.length > 0) bbox = computeCmdsBBox(cutArrays);
  }
  if (!Number.isFinite(bbox.minX) && folds.length > 0) {
    let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
    for (const f of folds) {
      if (Array.isArray(f) && f.length >= 4 && typeof f[0] === 'number') {
        minX = Math.min(minX, f[0], f[2]); maxX = Math.max(maxX, f[0], f[2]);
        minY = Math.min(minY, f[1], f[3]); maxY = Math.max(maxY, f[1], f[3]);
      }
    }
    if (Number.isFinite(minX)) bbox = { minX, minY, maxX, maxY, w: maxX - minX, h: maxY - minY };
  }
  if (!Number.isFinite(bbox.minX)) {
    bbox = { minX: 0, minY: 0, maxX: 0, maxY: 0, w: 0, h: 0 };
  }

  const ox = (bbox.minX + bbox.maxX) / 2;
  const oy = (bbox.minY + bbox.maxY) / 2;

  const shiftedOutlines = outlines.map(o => (Array.isArray(o) ? shiftCmdArray(o, ox, oy) : o));
  const shiftedCuts = cuts.map(c => (Array.isArray(c) ? shiftCmdArray(c, ox, oy) : c));
  const shiftedFolds = folds.map(f => {
    if (Array.isArray(f) && typeof f[0] === 'number' && f.length >= 4) {
      return centerLine(f[0], f[1], f[2], f[3], ox, oy);
    }
    if (Array.isArray(f)) return shiftCmdArray(f, ox, oy);
    return f;
  });
  const shiftedLabels = labels.map(l => ({
    ...l,
    x: round3(l.x - ox),
    y: round3(l.y - oy)
  }));
  const shiftedDims = dims.map(d => ({
    ...d,
    x1: round3(d.x1 - ox),
    y1: round3(d.y1 - oy),
    x2: round3(d.x2 - ox),
    y2: round3(d.y2 - oy)
  }));

  return {
    w: round3(bbox.w),
    h: round3(bbox.h),
    outlines: shiftedOutlines,
    folds: shiftedFolds,
    cuts: shiftedCuts,
    labels: shiftedLabels,
    dims: shiftedDims
  };
}

/**
 * Tapered glue flap contour segments in clockwise outer traversal.
 * side='left' traces bottom-to-top from (xFold, yBot) to (xFold, yTop).
 * side='right' traces top-to-bottom from (xFold, yTop) to (xFold, yBot).
 */
export function glueFlapElements(xFold, yTop, yBot, G, { angleDeg = 15, side = 'left' } = {}) {
  const dy = G * Math.tan(DEG(angleDeg));
  if (side === 'right') {
    const xOut = xFold + G;
    return [
      ['L', [xOut, yTop + dy]],
      ['L', [xOut, yBot - dy]],
      ['L', [xFold, yBot]]
    ];
  }
  const xOut = xFold - G;
  return [
    ['L', [xOut, yBot - dy]],
    ['L', [xOut, yTop + dy]],
    ['L', [xFold, yTop]]
  ];
}

/**
 * Rounded tuck flap contour segments traversed clockwise.
 * dir='up' traverses left->right from xStart to xEnd (yOuter < ySlit).
 * dir='down' traverses right->left from xEnd to xStart (yOuter > ySlit).
 */
export function tuckFlapElements(xStart, xEnd, ySlit, yOuter, rTuck, { boardD = 0.42, dir = 'up', segs = 2 } = {}) {
  if (dir === 'down') {
    const cy = yOuter - rTuck;
    return [
      ['L', [xEnd, ySlit]],
      ['L', [xEnd - boardD, ySlit]],
      ['L', [xEnd - boardD, cy]],
      ...arcCubics(xEnd - boardD - rTuck, cy, rTuck, 0, 90, segs),
      ['L', [xStart + boardD + rTuck, yOuter]],
      ...arcCubics(xStart + boardD + rTuck, cy, rTuck, 90, 180, segs),
      ['L', [xStart + boardD, ySlit]],
      ['L', [xStart, ySlit]]
    ];
  }
  const cy = yOuter + rTuck;
  return [
    ['L', [xStart, ySlit]],
    ['L', [xStart + boardD, ySlit]],
    ['L', [xStart + boardD, cy]],
    ...arcCubics(xStart + boardD + rTuck, cy, rTuck, 180, 270, segs),
    ['L', [xEnd - boardD - rTuck, yOuter]],
    ...arcCubics(xEnd - boardD - rTuck, cy, rTuck, 270, 360, segs),
    ['L', [xEnd - boardD, ySlit]],
    ['L', [xEnd, ySlit]]
  ];
}

/**
 * Internal curved tuck-lock slit command list.
 * dirX: +1 extends right from xFold, -1 extends left.
 * dirY: +1 hooks downward (+y), -1 hooks upward (-y).
 */
export function tuckLockSlitCmds(
  xFold,
  ySlit,
  sLock,
  { boardD = 0.42, slitHook = 0.63, dirX = 1, dirY = 1, ox = 0, oy = 0, segs = 2 } = {}
) {
  const startPt = [xFold + dirX * boardD, ySlit];
  const cx = xFold + dirX * (sLock - boardD);
  const cy = ySlit + dirY * boardD;
  const a0 = dirY > 0 ? -90 : 90;
  const a1 = dirX > 0 ? 0 : (dirY > 0 ? -180 : 180);
  const els = [
    ['L', [cx, ySlit]],
    ...arcCubics(cx, cy, boardD, a0, a1, segs),
    ['L', [xFold + dirX * sLock, ySlit + dirY * (boardD + slitHook)]]
  ];
  return buildPathCmds(startPt, els, { ox, oy, close: false });
}

/**
 * Stepped, angled, rounded dust flap (RTE style) in top-left coordinates.
 * xInner: fold boundary adjacent to main lid/tuck panel.
 * xOuter: opposite fold boundary of the dust flap panel.
 */
export function dustFlapSteppedElements({
  xInner,
  xOuter,
  yFold,
  dH,
  dStep,
  rDust,
  dirY = -1,
  stepBevel = 3.0,
  stepInset = 0.25,
  notchDx = 3.4,
  notchDy = 3.4,
  dustTopDx = 4.4,
  slopeDeg = 77,
  startFrom = 'inner',
  segs = 2
}) {
  const dirIn = xInner >= xOuter ? 1 : -1;
  const xEdge = xOuter + dirIn * stepInset;
  const xSh = xEdge + dirIn * stepBevel;
  const ySh = yFold + dirY * (dStep + stepBevel);
  const yTop = yFold + dirY * dH;
  const dy = Math.abs(yTop - ySh);
  const xCorner = xSh + dirIn * (dy / Math.tan(DEG(slopeDeg)));
  const xC = xCorner + dirIn * (rDust * Math.tan(DEG(slopeDeg / 2)));
  const yC = yTop - dirY * rDust;

  const aTop = dirY < 0 ? -90 : 90;
  const aSlope = aTop + dirIn * dirY * slopeDeg;

  const innerShoulder = [xInner - dirIn * notchDx, yFold + dirY * notchDy];
  const topInner = [xInner - dirIn * dustTopDx, yTop];
  const stepPt = [xEdge, yFold + dirY * dStep];
  const outerBase = [xEdge, yFold];

  if (startFrom === 'outer') {
    const aSlopeRad = DEG(aSlope);
    const arcEntry = [xC + rDust * Math.cos(aSlopeRad), yC + rDust * Math.sin(aSlopeRad)];
    return [
      ['L', outerBase],
      ['L', stepPt],
      ['L', [xSh, ySh]],
      ['L', arcEntry],
      ...arcCubics(xC, yC, rDust, aSlope, aTop, segs),
      ['L', topInner],
      ['L', innerShoulder]
    ];
  }

  return [
    ['L', innerShoulder],
    ['L', topInner],
    ['L', [xC, yTop]],
    ...arcCubics(xC, yC, rDust, aTop, aSlope, segs),
    ['L', [xSh, ySh]],
    ['L', stepPt],
    ['L', outerBase]
  ];
}

/**
 * Straight tapered dust flap (TT-SLB style) in top-left coordinates.
 */
export function dustFlapTaperedElements({
  xInner,
  xOuter,
  yFold,
  hDust,
  dirY = -1,
  taperDeg = 13,
  stepInset = 0.25,
  notchDx = 3.4,
  notchDy = 3.4,
  dustTopDx = 4.4,
  startFrom = 'inner'
}) {
  const dirIn = xInner >= xOuter ? 1 : -1;
  const xEdge = xOuter + dirIn * stepInset;
  const dxDust = hDust * Math.tan(DEG(taperDeg));

  const innerShoulder = [xInner - dirIn * notchDx, yFold + dirY * notchDy];
  const topInner = [xInner - dirIn * dustTopDx, yFold + dirY * hDust];
  const topOuter = [xEdge + dirIn * dxDust, yFold + dirY * hDust];
  const outerBase = [xEdge, yFold];

  if (startFrom === 'outer') {
    return [
      ['L', outerBase],
      ['L', topOuter],
      ['L', topInner],
      ['L', innerShoulder]
    ];
  }

  return [
    ['L', innerShoulder],
    ['L', topInner],
    ['L', topOuter],
    ['L', outerBase]
  ];
}

/**
 * Closed stadium / pill cutout slot centered at (cx, cy).
 */
export function stadiumSlotCmds(cx, cy, w, h, { ox = 0, oy = 0, segs = 2 } = {}) {
  if (w >= h) {
    const r = h / 2;
    const halfSpan = Math.max(0, w / 2 - r);
    if (halfSpan <= 1e-6) {
      return buildPathCmds(
        [cx + r, cy],
        [...arcCubics(cx, cy, r, 0, 180, segs), ...arcCubics(cx, cy, r, 180, 360, segs)],
        { ox, oy, close: true }
      );
    }
    const xL = cx - halfSpan;
    const xR = cx + halfSpan;
    return buildPathCmds(
      [xL, cy - r],
      [
        ['L', [xR, cy - r]],
        ...arcCubics(xR, cy, r, -90, 90, segs),
        ['L', [xL, cy + r]],
        ...arcCubics(xL, cy, r, 90, 270, segs)
      ],
      { ox, oy, close: true }
    );
  }

  const r = w / 2;
  const halfSpan = Math.max(0, h / 2 - r);
  const yTop = cy - halfSpan;
  const yBot = cy + halfSpan;
  return buildPathCmds(
    [cx + r, yTop],
    [
      ['L', [cx + r, yBot]],
      ...arcCubics(cx, yBot, r, 0, 180, segs),
      ['L', [cx - r, yTop]],
      ...arcCubics(cx, yTop, r, 180, 360, segs)
    ],
    { ox, oy, close: true }
  );
}

const DEFAULT_ICON = `<svg class="bt-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5">
  <rect x="4" y="4" width="16" height="16" rx="2" />
  <line x1="4" y1="12" x2="20" y2="12" stroke-dasharray="2 2" />
  <line x1="12" y1="4" x2="12" y2="20" stroke-dasharray="2 2" />
</svg>`;

const DEFAULT_PARAMS = [
  { key: 'L', label: 'Length (L)', unit: 'mm', def: 120, min: 10, max: 2000, step: 1, type: 'number' },
  { key: 'W', label: 'Width (W)', unit: 'mm', def: 80, min: 10, max: 2000, step: 1, type: 'number' },
  { key: 'H', label: 'Height (H)', unit: 'mm', def: 100, min: 10, max: 2000, step: 1, type: 'number' },
  { key: 'bleed', label: 'Bleed', unit: 'mm', def: 3, min: 0, max: 20, step: 0.5, type: 'number' }
];

/**
 * Factory producing a standard packaging descriptor compatible with src/registry.js.
 */
export function createDescriptor({
  id,
  label,
  labelId = '',
  role = '',
  roleId = '',
  keywords = '',
  icon = DEFAULT_ICON,
  params = DEFAULT_PARAMS,
  features = [],
  constraints = [],
  bleedMode = 'offset',
  blueprint = null,
  sizeLabel = v => `${v.L} × ${v.W} × ${v.H} mm`,
  geometry
}) {
  return {
    id,
    label,
    ...(labelId ? { labelId } : {}),
    ...(role ? { role } : {}),
    ...(roleId ? { roleId } : {}),
    keywords,
    icon: icon || DEFAULT_ICON,
    params,
    features,
    constraints,
    ...(blueprint ? { blueprint } : {}),
    sizeLabel,
    bleedMode,
    geometry
  };
}
