import { fillColor, opts } from './state.js';

export const SCALE = 2; // px per mm at 1× zoom
export const CUT_COLOR = '#0000FF'; // Cut line color (garis potong)
export const FOLD_COLOR = '#C30017'; // Fold line color (garis lipat)
export const TB_WIDTH = 480; // Title block width (mm), 12:1 match to 1705.206 × 142.135 pt
export const TB_HEIGHT = 40; // Title block height (mm)

export function makeSVGGroup() {
  return document.createElementNS('http://www.w3.org/2000/svg', 'g');
}

function isHexDark(hex) {
  if (!hex || typeof hex !== 'string') return false;
  const clean = hex.replace('#', '');
  if (clean.length !== 6) return ['#1D1D1F', '#151515', '#131210', '#0066CC'].includes(hex);
  const r = parseInt(clean.substring(0, 2), 16) / 255;
  const g = parseInt(clean.substring(2, 4), 16) / 255;
  const b = parseInt(clean.substring(4, 6), 16) / 255;
  const luminance = 0.2126 * r + 0.7152 * g + 0.0722 * b;
  return luminance < 0.42;
}

function isDarkThemeActive() {
  if (typeof document === 'undefined') return false;
  const root = document.documentElement;
  const attr = root?.getAttribute('data-theme');
  if (attr === 'dark') return true;
  if (attr === 'light') return false;
  return Boolean(typeof window !== 'undefined' && window.matchMedia?.('(prefers-color-scheme: dark)').matches);
}

function buildCanvasStyleCss(panelFillHex) {
  const darkBoard = isHexDark(panelFillHex);
  const darkTheme = isDarkThemeActive();

  const strokeColor = (darkBoard || darkTheme) ? '#5CA8FF' : CUT_COLOR;
  const foldColor = (darkBoard || darkTheme) ? '#FF6B7A' : FOLD_COLOR;
  const bleedColor = (darkBoard || darkTheme) ? '#4ADE80' : '#2DA44E';
  const labelColor = darkBoard ? '#F6F4EF' : '#121212';
  const labelHalo = darkBoard ? '#151515' : panelFillHex || '#F6F4EF';

  const sheetInk = darkTheme ? '#EDE9E1' : '#414042';
  const sheetStrongInk = darkTheme ? '#F6F4EF' : '#231F20';
  const sheetMutedInk = darkTheme ? '#A9A49B' : '#939598';
  const dimText = darkTheme ? '#C9C4BA' : '#48484A';
  const dimStroke = darkTheme ? '#868178' : '#8E8E93';
  const emptySlotFill = darkTheme ? '#26231F' : '#FFFFFF';
  const accentStroke = darkTheme ? '#2DD4BF' : '#0E7C7B';
  const warnStroke = darkTheme ? '#F59E0B' : '#B45309';

  return `
    .cut { stroke: ${strokeColor}; stroke-width: 0.55; fill: none; stroke-linecap: round; stroke-linejoin: round; }
    .fold { stroke: ${foldColor}; stroke-width: 0.55; stroke-dasharray: 2, 2; fill: none; pointer-events: none; }
    .cutout-hit { fill: transparent; stroke: none; cursor: move; }
    .cutout-sel-box { fill: none; stroke: ${accentStroke}; stroke-width: 0.7; stroke-dasharray: 2.5, 1.8; pointer-events: none; }
    .cutout-warn-box { fill: none; stroke: ${warnStroke}; stroke-width: 0.75; stroke-dasharray: 2, 1.5; pointer-events: none; }
    .cutout-snap-line { fill: none; stroke: ${accentStroke}; stroke-width: 0.5; stroke-dasharray: 3, 2; opacity: 0.85; pointer-events: none; }
    .panel { fill: ${panelFillHex}; stroke: none; pointer-events: none; }
    .lbl { fill: ${labelColor}; stroke: ${labelHalo}; stroke-width: 1.4px; paint-order: stroke fill; stroke-linejoin: round; font-family: "IBM Plex Mono", "SF Mono", "Courier New", monospace; font-size: 6.5px; text-anchor: middle; dominant-baseline: middle; opacity: 0.92; letter-spacing: 0.4px; font-weight: 600; pointer-events: none; user-select: none; }
    .dimlbl { fill: ${dimText}; font-family: "IBM Plex Mono", "SF Mono", "Courier New", monospace; font-size: 5.5px; text-anchor: middle; dominant-baseline: middle; font-weight: 600; pointer-events: none; user-select: none; }
    .dimline { stroke: ${dimStroke}; stroke-width: 0.45; fill: none; pointer-events: none; }
    .bleed-zone { stroke: ${bleedColor}; stroke-width: 0.5; fill: none; stroke-linejoin: round; pointer-events: none; }
    .tb-line { stroke: ${sheetInk}; stroke-width: 0.924; stroke-miterlimit: 10; fill: none; }
    .tb-line--dark { stroke: ${sheetStrongInk}; stroke-width: 0.924; stroke-miterlimit: 10; fill: none; }
    .tb-empty-slot { fill: ${emptySlotFill}; stroke: ${sheetStrongInk}; stroke-width: 0.924; stroke-miterlimit: 10; }
    .tb-swatch-rect { stroke: ${sheetStrongInk}; stroke-width: 0.924; stroke-miterlimit: 10; }
    .tb-hatch-line { stroke: #ED1C24; stroke-width: 0.924; stroke-miterlimit: 10; fill: none; }
    .tb-title { fill: ${sheetMutedInk}; font-family: "Poppins", Arial, Helvetica, sans-serif; font-size: 23.11px; font-weight: 400; }
    .tb-label { fill: ${sheetInk}; font-family: "Poppins", Arial, Helvetica, sans-serif; font-size: 7.185px; font-weight: 400; opacity: 0.68; }
    .tb-val { fill: ${sheetStrongInk}; font-family: "Poppins", Arial, Helvetica, sans-serif; font-weight: 600; text-anchor: middle; }
    .tb-logo { fill: ${sheetStrongInk}; }
  `;
}

/**
 * Fast O(1) style-only update for 60Hz color-picker scrubbing or theme switches
 * without tearing down SVG geometry or recomputing offset paths.
 */
export function updateCanvasFillColor(nextColor = fillColor) {
  if (typeof document === 'undefined') return;
  const styleEl = document.getElementById('svg-canvas-style');
  if (styleEl) {
    styleEl.textContent = buildCanvasStyleCss(nextColor);
  }
}

export function setupSVGCanvas(w, h) {
  const s = document.getElementById('svg-canvas');
  s.dataset.sheetW = w;
  s.dataset.sheetH = h;
  s.setAttribute('width', w * SCALE);
  s.setAttribute('height', h * SCALE);
  s.setAttribute('viewBox', `0 0 ${w} ${h}`);
  s.innerHTML = ''; // Clear only once per generation cycle

  const defs = document.createElementNS('http://www.w3.org/2000/svg', 'defs');
  const styleEl = document.createElementNS('http://www.w3.org/2000/svg', 'style');
  styleEl.id = 'svg-canvas-style';
  styleEl.textContent = buildCanvasStyleCss(fillColor);
  defs.appendChild(styleEl);
  s.appendChild(defs);
  return s;
}

export function rect(parent, x, y, w, h, cls) {
  const r = document.createElementNS('http://www.w3.org/2000/svg', 'rect');
  r.setAttribute('x', x); r.setAttribute('y', y); r.setAttribute('width', w); r.setAttribute('height', h);
  r.setAttribute('class', cls || '');
  parent.appendChild(r); return r;
}

export function line(parent, x1, y1, x2, y2, cls) {
  const l = document.createElementNS('http://www.w3.org/2000/svg', 'line');
  l.setAttribute('x1', x1); l.setAttribute('y1', y1); l.setAttribute('x2', x2); l.setAttribute('y2', y2);
  l.setAttribute('class', cls || '');
  parent.appendChild(l); return l;
}

export function text(parent, x, y, t, cls) {
  const e = document.createElementNS('http://www.w3.org/2000/svg', 'text');
  e.setAttribute('x', x); e.setAttribute('y', y); e.setAttribute('class', cls || '');
  e.textContent = t; parent.appendChild(e); return e;
}

export function path(parent, d, cls) {
  const p = document.createElementNS('http://www.w3.org/2000/svg', 'path');
  p.setAttribute('d', d); p.setAttribute('class', cls || '');
  parent.appendChild(p); return p;
}

export function dimArrow(parent, x1, y1, x2, y2, label, horiz) {
  if (!opts.dims) return;
  const g = document.createElementNS('http://www.w3.org/2000/svg', 'g');
  const l = document.createElementNS('http://www.w3.org/2000/svg', 'line');
  l.setAttribute('x1', x1); l.setAttribute('y1', y1); l.setAttribute('x2', x2); l.setAttribute('y2', y2);
  l.setAttribute('class', 'dimline'); g.appendChild(l);
  const t = document.createElementNS('http://www.w3.org/2000/svg', 'text');
  const mx = (x1 + x2) / 2, my = (y1 + y2) / 2;
  t.setAttribute('x', horiz ? mx : mx - 5); t.setAttribute('y', horiz ? my - 3 : my);
  t.setAttribute('class', 'dimlbl');
  if (!horiz) t.setAttribute('transform', `rotate(-90,${horiz ? mx : mx - 5},${horiz ? my - 3 : my})`);
  t.textContent = label; g.appendChild(t);

  const aSize = 1.5;
  if (horiz) {
    path(g, `M${x1 + aSize},${y1 - aSize} L${x1},${y1} L${x1 + aSize},${y1 + aSize}`, 'dimline');
    path(g, `M${x2 - aSize},${y2 - aSize} L${x2},${y2} L${x2 - aSize},${y2 + aSize}`, 'dimline');
  } else {
    path(g, `M${x1 - aSize},${y1 + aSize} L${x1},${y1} L${x1 + aSize},${y1 + aSize}`, 'dimline');
    path(g, `M${x2 - aSize},${y2 - aSize} L${x2},${y2} L${x2 + aSize},${y2 - aSize}`, 'dimline');
  }

  parent.appendChild(g);
}

// --- Helper: SVG Path Parser & Exact Outward Polygon Offset (Bleed) ---

function flattenPathToPolygon(pathD, curveSteps = 14) {
  const primary = String(pathD || '').trim().split(/(?=M)/i)[0] || '';
  const tokens = primary.match(/[MmLlHhVvCcSsQqTtAaZz]|[-+]?(?:\d+\.?\d*|\.\d+)(?:e[-+]?\d+)?/gi);
  if (!tokens) return [];

  const pts = [];
  let i = 0;
  let cmd = '';
  let cx = 0, cy = 0;
  let sx = 0, sy = 0;
  let lastCtrlX = 0, lastCtrlY = 0;
  let lastCmd = '';

  const num = () => parseFloat(tokens[i++]);
  const isCmd = t => /^[A-Za-z]$/.test(t);

  while (i < tokens.length) {
    if (isCmd(tokens[i])) {
      cmd = tokens[i++];
      if (cmd === 'Z' || cmd === 'z') {
        cx = sx; cy = sy;
        lastCmd = cmd;
        continue;
      }
    }

    const rel = cmd === cmd.toLowerCase();
    const u = cmd.toUpperCase();

    if (u === 'M') {
      const x = num() + (rel ? cx : 0);
      const y = num() + (rel ? cy : 0);
      cx = sx = x; cy = sy = y;
      pts.push([cx, cy]);
      cmd = rel ? 'l' : 'L';
    } else if (u === 'L') {
      cx = num() + (rel ? cx : 0);
      cy = num() + (rel ? cy : 0);
      pts.push([cx, cy]);
    } else if (u === 'H') {
      cx = num() + (rel ? cx : 0);
      pts.push([cx, cy]);
    } else if (u === 'V') {
      cy = num() + (rel ? cy : 0);
      pts.push([cx, cy]);
    } else if (u === 'C') {
      const x1 = num() + (rel ? cx : 0), y1 = num() + (rel ? cy : 0);
      const x2 = num() + (rel ? cx : 0), y2 = num() + (rel ? cy : 0);
      const x3 = num() + (rel ? cx : 0), y3 = num() + (rel ? cy : 0);
      for (let s = 1; s <= curveSteps; s++) {
        const t = s / curveSteps, mt = 1 - t;
        pts.push([
          mt * mt * mt * cx + 3 * mt * mt * t * x1 + 3 * mt * t * t * x2 + t * t * t * x3,
          mt * mt * mt * cy + 3 * mt * mt * t * y1 + 3 * mt * t * t * y2 + t * t * t * y3
        ]);
      }
      lastCtrlX = x2; lastCtrlY = y2;
      cx = x3; cy = y3;
    } else if (u === 'S') {
      const x1 = (lastCmd === 'C' || lastCmd === 'c' || lastCmd === 'S' || lastCmd === 's') ? 2 * cx - lastCtrlX : cx;
      const y1 = (lastCmd === 'C' || lastCmd === 'c' || lastCmd === 'S' || lastCmd === 's') ? 2 * cy - lastCtrlY : cy;
      const x2 = num() + (rel ? cx : 0), y2 = num() + (rel ? cy : 0);
      const x3 = num() + (rel ? cx : 0), y3 = num() + (rel ? cy : 0);
      for (let s = 1; s <= curveSteps; s++) {
        const t = s / curveSteps, mt = 1 - t;
        pts.push([
          mt * mt * mt * cx + 3 * mt * mt * t * x1 + 3 * mt * t * t * x2 + t * t * t * x3,
          mt * mt * mt * cy + 3 * mt * mt * t * y1 + 3 * mt * t * t * y2 + t * t * t * y3
        ]);
      }
      lastCtrlX = x2; lastCtrlY = y2;
      cx = x3; cy = y3;
    } else if (u === 'Q') {
      const x1 = num() + (rel ? cx : 0), y1 = num() + (rel ? cy : 0);
      const x2 = num() + (rel ? cx : 0), y2 = num() + (rel ? cy : 0);
      for (let s = 1; s <= curveSteps; s++) {
        const t = s / curveSteps, mt = 1 - t;
        pts.push([
          mt * mt * cx + 2 * mt * t * x1 + t * t * x2,
          mt * mt * cy + 2 * mt * t * y1 + t * t * y2
        ]);
      }
      lastCtrlX = x1; lastCtrlY = y1;
      cx = x2; cy = y2;
    } else if (u === 'T') {
      const x1 = (lastCmd === 'Q' || lastCmd === 'q' || lastCmd === 'T' || lastCmd === 't') ? 2 * cx - lastCtrlX : cx;
      const y1 = (lastCmd === 'Q' || lastCmd === 'q' || lastCmd === 'T' || lastCmd === 't') ? 2 * cy - lastCtrlY : cy;
      const x2 = num() + (rel ? cx : 0), y2 = num() + (rel ? cy : 0);
      for (let s = 1; s <= curveSteps; s++) {
        const t = s / curveSteps, mt = 1 - t;
        pts.push([
          mt * mt * cx + 2 * mt * t * x1 + t * t * x2,
          mt * mt * cy + 2 * mt * t * y1 + t * t * y2
        ]);
      }
      lastCtrlX = x1; lastCtrlY = y1;
      cx = x2; cy = y2;
    } else if (u === 'A') {
      let rx = Math.abs(num()), ry = Math.abs(num());
      const phi = (num() * Math.PI) / 180;
      const largeArc = num() !== 0;
      const sweep = num() !== 0;
      const x2 = num() + (rel ? cx : 0), y2 = num() + (rel ? cy : 0);
      if (rx < 1e-6 || ry < 1e-6) {
        cx = x2; cy = y2;
        pts.push([cx, cy]);
      } else {
        const cosP = Math.cos(phi), sinP = Math.sin(phi);
        const dx2 = (cx - x2) / 2, dy2 = (cy - y2) / 2;
        const x1p = cosP * dx2 + sinP * dy2;
        const y1p = -sinP * dx2 + cosP * dy2;
        const lambda = (x1p * x1p) / (rx * rx) + (y1p * y1p) / (ry * ry);
        if (lambda > 1) { const s = Math.sqrt(lambda); rx *= s; ry *= s; }
        const numSq = Math.max(0, rx * rx * ry * ry - rx * rx * y1p * y1p - ry * ry * x1p * x1p);
        const denSq = rx * rx * y1p * y1p + ry * ry * x1p * x1p;
        const coef = (largeArc === sweep ? -1 : 1) * Math.sqrt(denSq > 0 ? numSq / denSq : 0);
        const cxp = coef * (rx * y1p) / ry;
        const cyp = coef * -(ry * x1p) / rx;
        const midX = (cx + x2) / 2, midY = (cy + y2) / 2;
        const acx = cosP * cxp - sinP * cyp + midX;
        const acy = sinP * cxp + cosP * cyp + midY;
        const vecAng = (ux, uy, vx, vy) => {
          const dot = ux * vx + uy * vy;
          const len = Math.hypot(ux, uy) * Math.hypot(vx, vy) || 1;
          const a = Math.acos(Math.max(-1, Math.min(1, dot / len)));
          return (ux * vy - uy * vx) < 0 ? -a : a;
        };
        const t1 = vecAng(1, 0, (x1p - cxp) / rx, (y1p - cyp) / ry);
        let dt = vecAng((x1p - cxp) / rx, (y1p - cyp) / ry, (-x1p - cxp) / rx, (-y1p - cyp) / ry);
        if (!sweep && dt > 0) dt -= 2 * Math.PI;
        if (sweep && dt < 0) dt += 2 * Math.PI;
        const steps = Math.max(4, Math.ceil((Math.abs(dt) / (Math.PI / 2)) * (curveSteps / 2)));
        for (let s = 1; s <= steps; s++) {
          const ang = t1 + dt * (s / steps);
          const px = rx * Math.cos(ang), py = ry * Math.sin(ang);
          pts.push([cosP * px - sinP * py + acx, sinP * px + cosP * py + acy]);
        }
        cx = x2; cy = y2;
      }
    } else {
      break;
    }
    lastCmd = cmd;
  }

  // Hapus titik duplikat berurutan
  const clean = [];
  for (const p of pts) {
    if (!clean.length || Math.hypot(p[0] - clean[clean.length - 1][0], p[1] - clean[clean.length - 1][1]) > 1e-4) {
      clean.push(p);
    }
  }
  if (clean.length > 1 && Math.hypot(clean[0][0] - clean[clean.length - 1][0], clean[0][1] - clean[clean.length - 1][1]) <= 1e-4) {
    clean.pop();
  }
  return clean;
}

function polySignedArea(pts) {
  let a = 0;
  for (let i = 0, n = pts.length; i < n; i++) {
    const [x1, y1] = pts[i];
    const [x2, y2] = pts[(i + 1) % n];
    a += x1 * y2 - x2 * y1;
  }
  return 0.5 * a;
}

function pointInPoly(x, y, poly) {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [xi, yi] = poly[i], [xj, yj] = poly[j];
    if (((yi > y) !== (yj > y)) && (x < ((xj - xi) * (y - yi)) / (yj - yi) + xi)) {
      inside = !inside;
    }
  }
  return inside;
}

function minDistSqToPoly(px, py, poly) {
  let best = Infinity;
  for (let i = 0, n = poly.length; i < n; i++) {
    const [ax, ay] = poly[i];
    const [bx, by] = poly[(i + 1) % n];
    const dx = bx - ax, dy = by - ay;
    const l2 = dx * dx + dy * dy;
    let d2;
    if (l2 === 0) {
      d2 = (px - ax) * (px - ax) + (py - ay) * (py - ay);
    } else {
      let t = ((px - ax) * dx + (py - ay) * dy) / l2;
      if (t < 0) t = 0; else if (t > 1) t = 1;
      const qx = ax + t * dx, qy = ay + t * dy;
      d2 = (px - qx) * (px - qx) + (py - qy) * (py - qy);
    }
    if (d2 < best) best = d2;
  }
  return best;
}

function segIntersect(a, b, c, d) {
  const rx = b[0] - a[0], ry = b[1] - a[1];
  const sx = d[0] - c[0], sy = d[1] - c[1];
  const denom = rx * sy - ry * sx;
  if (Math.abs(denom) < 1e-9) return null;
  const qpx = c[0] - a[0], qpy = c[1] - a[1];
  const t = (qpx * sy - qpy * sx) / denom;
  const u = (qpx * ry - qpy * rx) / denom;
  if (t >= -1e-7 && t <= 1 + 1e-7 && u >= -1e-7 && u <= 1 + 1e-7) {
    return [Math.max(0, Math.min(1, t)), Math.max(0, Math.min(1, u))];
  }
  return null;
}

export function getOffsetPath(pathD, dist) {
  if (!Number.isFinite(dist) || dist <= 0) return pathD;

  let poly = flattenPathToPolygon(pathD, 14);
  if (poly.length < 3) return pathD;

  // Pastikan orientasi searah jarum jam (area > 0 di koordinat SVG y-down)
  // sehingga normal luar selalu (dy / L, -dx / L)
  if (polySignedArea(poly) < 0) poly.reverse();

  const n = poly.length;
  const normals = new Array(n);
  for (let i = 0; i < n; i++) {
    const p1 = poly[i], p2 = poly[(i + 1) % n];
    const dx = p2[0] - p1[0], dy = p2[1] - p1[1];
    const len = Math.hypot(dx, dy) || 1;
    normals[i] = [dy / len, -dx / len];
  }

  // 1. Bangun segmen offset mentah + busur melingkar (round join) di sudut cembung
  const segs = [];
  for (let i = 0; i < n; i++) {
    const p1 = poly[i], p2 = poly[(i + 1) % n];
    const [nx, ny] = normals[i];
    const a = [p1[0] + nx * dist, p1[1] + ny * dist];
    const b = [p2[0] + nx * dist, p2[1] + ny * dist];
    segs.push([a, b]);

    const [nx2, ny2] = normals[(i + 1) % n];
    const cross = nx * ny2 - ny * nx2;
    if (cross > 1e-6) {
      const ang1 = Math.atan2(ny, nx);
      const ang2 = Math.atan2(ny2, nx2);
      let diff = ang2 - ang1;
      while (diff < 0) diff += 2 * Math.PI;
      const steps = Math.max(2, Math.ceil(diff / (Math.PI / 12))); // ~15° per segmen
      let prev = b;
      for (let k = 1; k <= steps; k++) {
        const ang = ang1 + diff * (k / steps);
        const curr = [p2[0] + Math.cos(ang) * dist, p2[1] + Math.sin(ang) * dist];
        segs.push([prev, curr]);
        prev = curr;
      }
    }
  }

  // 2. Cari semua perpotongan antar-segmen (dengan filter AABB cepat)
  const m = segs.length;
  const aabbs = segs.map(([a, b]) => [
    Math.min(a[0], b[0]) - 1e-5, Math.max(a[0], b[0]) + 1e-5,
    Math.min(a[1], b[1]) - 1e-5, Math.max(a[1], b[1]) + 1e-5
  ]);
  const splits = Array.from({ length: m }, () => []);

  for (let i = 0; i < m; i++) {
    const [ax1, ax2, ay1, ay2] = aabbs[i];
    const [a, b] = segs[i];
    for (let j = i + 1; j < m; j++) {
      const [bx1, bx2, by1, by2] = aabbs[j];
      if (ax2 < bx1 || bx2 < ax1 || ay2 < by1 || by2 < ay1) continue;
      const hit = segIntersect(a, b, segs[j][0], segs[j][1]);
      if (hit) {
        if (hit[0] > 1e-6 && hit[0] < 1 - 1e-6) splits[i].push(hit[0]);
        if (hit[1] > 1e-6 && hit[1] < 1 - 1e-6) splits[j].push(hit[1]);
      }
    }
  }

  // 3. Pecah segmen & buang bagian yang berada di dalam pola atau lebih dekat dari dist
  const epsDist = Math.min(0.03, dist * 0.02);
  const tolSq = (dist - epsDist) * (dist - epsDist);
  const validSegs = [];

  for (let i = 0; i < m; i++) {
    const [a, b] = segs[i];
    const ts = [0, ...splits[i], 1].sort((x, y) => x - y);
    for (let k = 0; k < ts.length - 1; k++) {
      const t0 = ts[k], t1 = ts[k + 1];
      if (t1 - t0 < 1e-6) continue;
      const p0 = [a[0] + (b[0] - a[0]) * t0, a[1] + (b[1] - a[1]) * t0];
      const p1 = [a[0] + (b[0] - a[0]) * t1, a[1] + (b[1] - a[1]) * t1];
      if (Math.hypot(p1[0] - p0[0], p1[1] - p0[1]) < 1e-4) continue;
      const mx = 0.5 * (p0[0] + p1[0]), my = 0.5 * (p0[1] + p1[1]);
      if (pointInPoly(mx, my, poly)) continue;
      if (minDistSqToPoly(mx, my, poly) < tolSq) continue;
      validSegs.push([p0, p1]);
    }
  }

  if (validSegs.length < 3) return pathD;

  // 4. Rangkai segmen valid menjadi graf, pangkas ujung buntu (dead-end), lalu bentuk loop tertutup
  const weldTol = Math.min(0.02, dist * 0.01);
  const nodes = [];
  const getNode = (pt) => {
    for (let i = 0; i < nodes.length; i++) {
      if (Math.hypot(nodes[i][0] - pt[0], nodes[i][1] - pt[1]) < weldTol) return i;
    }
    nodes.push(pt);
    return nodes.length - 1;
  };

  let edges = [];
  for (let i = 0; i < validSegs.length; i++) {
    const [p0, p1] = validSegs[i];
    const u = getNode(p0);
    const v = getNode(p1);
    if (u !== v) edges.push([u, v, p0, p1]);
  }

  // Pangkas semua segmen buntu (node dengan in-degree 0 atau out-degree 0 tidak mungkin membentuk loop)
  let pruned = true;
  while (pruned) {
    pruned = false;
    const inDeg = new Int32Array(nodes.length);
    const outDeg = new Int32Array(nodes.length);
    for (let i = 0; i < edges.length; i++) {
      outDeg[edges[i][0]]++;
      inDeg[edges[i][1]]++;
    }
    const nextEdges = [];
    for (let i = 0; i < edges.length; i++) {
      const e = edges[i];
      if (outDeg[e[1]] > 0 && inDeg[e[0]] > 0) nextEdges.push(e);
    }
    if (nextEdges.length < edges.length) {
      edges = nextEdges;
      pruned = true;
    }
  }

  if (edges.length < 3) return pathD;

  const adj = Array.from({ length: nodes.length }, () => []);
  for (let i = 0; i < edges.length; i++) adj[edges[i][0]].push(i);

  const used = new Uint8Array(edges.length);
  const loops = [];

  for (let s = 0; s < edges.length; s++) {
    if (used[s]) continue;
    used[s] = 1;
    const [u0, v0, p0, p1] = edges[s];
    const loop = [p0, p1];
    let currV = v0;
    let prevPt = p0;
    let currPt = p1;
    let closed = false;

    while (true) {
      if (currV === u0) {
        loop.pop();
        closed = true;
        break;
      }
      const cands = [];
      for (const ei of adj[currV]) {
        if (!used[ei]) cands.push(ei);
      }
      if (!cands.length) break;

      let nextEi = cands[0];
      if (cands.length > 1) {
        // Pilih belokan paling luar (CCW / kiri paling tajam di koordinat SVG y-down)
        const inAng = Math.atan2(currPt[1] - prevPt[1], currPt[0] - prevPt[0]);
        let bestScore = -Infinity;
        for (const ei of cands) {
          const [, , np0, np1] = edges[ei];
          let diff = Math.atan2(np1[1] - np0[1], np1[0] - np0[0]) - inAng;
          while (diff <= -Math.PI) diff += 2 * Math.PI;
          while (diff > Math.PI) diff -= 2 * Math.PI;
          if (-diff > bestScore) {
            bestScore = -diff;
            nextEi = ei;
          }
        }
      }

      used[nextEi] = 1;
      const [, nv, , np1] = edges[nextEi];
      currV = nv;
      prevPt = currPt;
      currPt = np1;
      loop.push(np1);
    }

    if (closed && loop.length >= 3) loops.push(loop);
  }

  if (!loops.length) return pathD;

  // 5. Pilih kontur terluar (luas absolut terbesar) & sederhanakan titik kolinear
  loops.sort((a, b) => Math.abs(polySignedArea(b)) - Math.abs(polySignedArea(a)));
  const outer = loops[0];
  const simplified = [];
  for (let i = 0; i < outer.length; i++) {
    const prev = outer[(i - 1 + outer.length) % outer.length];
    const curr = outer[i];
    const next = outer[(i + 1) % outer.length];
    const cross = Math.abs((curr[0] - prev[0]) * (next[1] - curr[1]) - (curr[1] - prev[1]) * (next[0] - curr[0]));
    if (cross > 1e-4) simplified.push(curr);
  }
  const finalPts = simplified.length >= 3 ? simplified : outer;

  let d = `M${finalPts[0][0].toFixed(2)},${finalPts[0][1].toFixed(2)}`;
  for (let i = 1; i < finalPts.length; i++) {
    d += ` L${finalPts[i][0].toFixed(2)},${finalPts[i][1].toFixed(2)}`;
  }
  return `${d} Z`;
}