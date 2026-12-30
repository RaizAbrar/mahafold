/**
 * Pure, DOM-free SVG Path Parser & Exact Outward Polygon Offset (Bleed).
 * Shared by the main workspace renderer (`src/svg-utils.js` / `src/render.js`)
 * and Blueprint Studio (`src/studio/studio-app.js`).
 */

function cleanPolygonRing(pts) {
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

function flattenPathToPolygons(pathD, curveSteps = 14) {
  const tokens = String(pathD || '').trim().match(/[MmLlHhVvCcSsQqTtAaZz]|[-+]?(?:\d+\.?\d*|\.\d+)(?:e[-+]?\d+)?/gi);
  if (!tokens) return [];

  const polygons = [];
  let pts = [];
  let i = 0;
  let cmd = '';
  let cx = 0, cy = 0;
  let sx = 0, sy = 0;
  let lastCtrlX = 0, lastCtrlY = 0;
  let lastCmd = '';

  const flushContour = () => {
    if (pts.length >= 3) {
      const clean = cleanPolygonRing(pts);
      if (clean.length >= 3) polygons.push(clean);
    }
    pts = [];
  };

  const num = () => parseFloat(tokens[i++]);
  const isCmd = t => /^[A-Za-z]$/.test(t);

  while (i < tokens.length) {
    if (isCmd(tokens[i])) {
      cmd = tokens[i++];
      if (cmd === 'Z' || cmd === 'z') {
        cx = sx; cy = sy;
        flushContour();
        lastCmd = cmd;
        continue;
      }
      if ((cmd === 'M' || cmd === 'm') && pts.length > 0) {
        flushContour();
      }
    }

    const rel = cmd === cmd.toLowerCase();
    const u = cmd.toUpperCase();

    if (u === 'M') {
      const x = num() + (rel ? cx : 0);
      const y = num() + (rel ? cy : 0);
      if (!Number.isFinite(x) || !Number.isFinite(y)) break;
      cx = sx = x; cy = sy = y;
      pts.push([cx, cy]);
      cmd = rel ? 'l' : 'L';
    } else if (u === 'L') {
      const x = num() + (rel ? cx : 0);
      const y = num() + (rel ? cy : 0);
      if (!Number.isFinite(x) || !Number.isFinite(y)) break;
      cx = x; cy = y;
      pts.push([cx, cy]);
    } else if (u === 'H') {
      const x = num() + (rel ? cx : 0);
      if (!Number.isFinite(x)) break;
      cx = x;
      pts.push([cx, cy]);
    } else if (u === 'V') {
      const y = num() + (rel ? cy : 0);
      if (!Number.isFinite(y)) break;
      cy = y;
      pts.push([cx, cy]);
    } else if (u === 'C') {
      const x1 = num() + (rel ? cx : 0), y1 = num() + (rel ? cy : 0);
      const x2 = num() + (rel ? cx : 0), y2 = num() + (rel ? cy : 0);
      const x3 = num() + (rel ? cx : 0), y3 = num() + (rel ? cy : 0);
      if (!Number.isFinite(x3) || !Number.isFinite(y3)) break;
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
      if (!Number.isFinite(x3) || !Number.isFinite(y3)) break;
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
      if (!Number.isFinite(x2) || !Number.isFinite(y2)) break;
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
      if (!Number.isFinite(x2) || !Number.isFinite(y2)) break;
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
      if (!Number.isFinite(x2) || !Number.isFinite(y2)) break;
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

  flushContour();
  return polygons;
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

function offsetSinglePolygon(rawPoly, dist) {
  let poly = rawPoly.slice();
  if (poly.length < 3) return null;

  // Ensure clockwise orientation (area > 0 in SVG y-down coords)
  // so outward normal is always (dy / L, -dx / L)
  if (polySignedArea(poly) < 0) poly.reverse();

  const n = poly.length;
  const normals = new Array(n);
  for (let i = 0; i < n; i++) {
    const p1 = poly[i], p2 = poly[(i + 1) % n];
    const dx = p2[0] - p1[0], dy = p2[1] - p1[1];
    const len = Math.hypot(dx, dy) || 1;
    normals[i] = [dy / len, -dx / len];
  }

  // 1. Build raw offset segments + round joins at convex corners
  const segs = [];
  for (let i = 0; i < n; i++) {
    const p1 = poly[i], p2 = poly[(i + 1) % n];
    const [nx, ny] = normals[i];
    const a = [p1[0] + nx * dist, p1[1] + ny * dist];
    const b = [p2[0] + nx * dist, p2[1] + ny * dist];
    segs.push([a, b]);

    const [nx2, ny2] = normals[(i + 1) % n];
    const cross = nx * ny2 - ny * nx2;
    const dot = nx * nx2 + ny * ny2;
    const isAntiParallel = Math.abs(cross) <= 1e-6 && dot < -0.999;
    if (cross > 1e-6 || isAntiParallel) {
      const ang1 = Math.atan2(ny, nx);
      const ang2 = Math.atan2(ny2, nx2);
      let diff;
      if (isAntiParallel) {
        // 180° collinear spike / hairpin turn: emit outward semicircle cap so graph stays closed
        diff = Math.PI;
      } else {
        diff = ang2 - ang1;
        while (diff < 0) diff += 2 * Math.PI;
      }
      const steps = Math.max(2, Math.ceil(diff / (Math.PI / 12))); // ~15° per segment
      let prev = b;
      for (let k = 1; k <= steps; k++) {
        const ang = ang1 + diff * (k / steps);
        const curr = [p2[0] + Math.cos(ang) * dist, p2[1] + Math.sin(ang) * dist];
        segs.push([prev, curr]);
        prev = curr;
      }
    }
  }

  // 2. Find all pairwise segment intersections (with fast AABB filter)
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

  // 3. Split segments & discard sub-segments inside the polygon or closer than dist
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

  if (validSegs.length < 3) return null;

  // 4. Weld valid segments into a directed graph, prune dead-ends, and trace closed loops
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

  if (edges.length < 3) return null;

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
        // Choose the outermost turn (sharpest left/CCW turn in SVG y-down coords)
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

  if (!loops.length) return null;

  // 5. Select outermost contour (largest absolute area) & remove collinear points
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

export function getOffsetPath(pathD, dist) {
  if (!pathD || !Number.isFinite(dist) || dist <= 0) return pathD;

  const polys = flattenPathToPolygons(pathD, 14);
  if (!polys.length) return pathD;

  // Offset every outer contour independently (skip interior hole contours strictly contained in a larger contour)
  const areas = polys.map(p => Math.abs(polySignedArea(p)));
  const outPaths = [];
  for (let i = 0; i < polys.length; i++) {
    const p = polys[i];
    let isHole = false;
    for (let j = 0; j < polys.length; j++) {
      if (i === j || areas[j] <= areas[i]) continue;
      if (pointInPoly(p[0][0], p[0][1], polys[j])) {
        isHole = true;
        break;
      }
    }
    if (isHole) continue;
    const offsetD = offsetSinglePolygon(p, dist);
    if (offsetD) outPaths.push(offsetD);
  }

  return outPaths.length > 0 ? outPaths.join(' ') : pathD;
}
