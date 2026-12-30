/**
 * Parametric Line-by-Line Contour, Symmetry & Automatic Corner-Fillet Solver
 * Pure ES module (Node + browser compatible, zero DOM dependencies).
 *
 * Local Panel-Edge Coordinate Frame (s, d):
 * - s: distance along panel edge in natural visual reading order (0 -> edgeLen):
 *      Left -> Right on 'top' and 'bottom' edges; Top -> Bottom on 'left' and 'right' edges.
 * - d: distance perpendicular to panel edge:
 *      d > 0 moves OUTWARD away from panel body; d < 0 moves INWARD into panel body.
 */

import { DEG, clamp, arcCubics, round3, buildPathCmds } from '../primitives.js';
import { evalRule, evalCondition } from './expr.js';

/**
 * Deduplicate consecutive near-identical vertices while preserving the larger fillet radius
 * and any incoming curved cubic chain (`inCubics`).
 */
export function dedupeVertices(pts, eps = 1e-4) {
  if (!Array.isArray(pts) || pts.length === 0) return [];
  const out = [{ ...pts[0] }];
  for (let i = 1; i < pts.length; i++) {
    const prev = out[out.length - 1];
    const cur = pts[i];
    const cx = cur.x ?? cur.s ?? cur.a;
    const px = prev.x ?? prev.s ?? prev.a;
    const cy = cur.y ?? cur.d ?? cur.b;
    const py = prev.y ?? prev.d ?? prev.b;
    const dist = Math.hypot(cx - px, cy - py);
    if (dist < eps && !(Array.isArray(cur.inCubics) && cur.inCubics.length > 0)) {
      prev.r = Math.max(prev.r || 0, cur.r || 0);
    } else {
      out.push({ ...cur });
    }
  }
  return out;
}

/**
 * Convert a 2D circular arc from (a0, b0) to (a1, b1) with signed midpoint `bulge`
 * along the chord's left normal (-db/chord, da/chord) into cubic Bézier 6-tuples.
 * Returns null when the chord is too short or bulge is effectively zero (straight line).
 */
export function buildCircularArcBulgeCubics2D(a0, b0, a1, b1, bulge) {
  const da = a1 - a0;
  const db = b1 - b0;
  const chord = Math.hypot(da, db);
  if (chord < 0.2 || !Number.isFinite(bulge) || Math.abs(bulge) < 0.05) {
    return null;
  }
  const h = clamp(bulge, -chord * 2.5, chord * 2.5);
  const absH = Math.abs(h);
  const halfC = chord / 2;
  const R = (halfC * halfC + absH * absH) / (2 * absH);
  const dCenter = R - absH;
  const sign = h >= 0 ? 1 : -1;

  const lnx = -db / chord;
  const lny = da / chord;
  const ma = (a0 + a1) / 2;
  const mb = (b0 + b1) / 2;
  const pa = ma + h * lnx;
  const pb = mb + h * lny;
  const ca = ma - sign * dCenter * lnx;
  const cb = mb - sign * dCenter * lny;

  const ang0 = (Math.atan2(b0 - cb, a0 - ca) * 180) / Math.PI;
  const ang1 = (Math.atan2(b1 - cb, a1 - ca) * 180) / Math.PI;
  const angMid = (Math.atan2(pb - cb, pa - ca) * 180) / Math.PI;

  const norm360 = deg => ((deg % 360) + 360) % 360;
  const ccwSpan = norm360(ang1 - ang0);
  const ccwMid = norm360(angMid - ang0);
  const sweep = ccwMid <= ccwSpan ? ccwSpan : ccwSpan - 360;
  const segs = Math.max(2, Math.ceil(Math.abs(sweep) / 45));

  const cubics = arcCubics(ca, cb, R, ang0, ang0 + sweep, segs);
  return cubics.map(c => [c[1][0], c[1][1], c[2][0], c[2][1], c[3][0], c[3][1]]);
}

/**
 * Solve a multi-segment custom 2D path starting at (startA, startB).
 * `axisBUp = true` (default) treats `'out'` as +b (edge frame `d`); `false` treats `'out'` as -b (panel Y-down).
 */
export function solveCustomPath2D(segments = [], startA = 0, startB = 0, scope = {}, options = {}) {
  const axisBUp = options.axisBUp !== false;
  const bSign = axisBUp ? 1 : -1;
  const edgeLen = Number(options.edgeLen) || 0;
  const startRadius = Math.max(0, Number(options.startRadius) || 0);

  const authored = [{ a: startA, b: startB, r: startRadius }];
  let curA = startA;
  let curB = startB;

  for (const seg of (Array.isArray(segments) ? segments : [])) {
    if (!seg || typeof seg !== 'object' || seg.enabled === false) continue;
    if (!evalCondition(seg.enabledWhen, scope)) continue;

    const kind = seg.kind || 'dir';
    const prevA = curA;
    const prevB = curB;

    if (kind === 'dir') {
      const len = Math.max(0, evalRule(seg.length ?? 10, scope, 10));
      const dir = seg.dir || 'out';
      if (dir === 'out') curB += bSign * len;
      else if (dir === 'in') curB -= bSign * len;
      else if (dir === 'forward') curA += len;
      else if (dir === 'back') curA -= len;
    } else if (kind === 'angle') {
      const rawAng = Math.abs(evalRule(seg.angle ?? 15, scope, 15));
      const signOut = seg.dirOut === 'in' ? -1 : 1;
      const signAlong = seg.dirAlong === 'back' ? -1 : 1;
      const angleRef = seg.angleRef === 'crease' ? 'crease' : 'normal';
      const driveBy = seg.driveBy === 'length' ? 'length' : 'out';

      let da = 0;
      let db = 0;
      if (driveBy === 'length') {
        const len = Math.max(0, evalRule(seg.length ?? 15, scope, 15));
        const ang = clamp(rawAng, 0, 90);
        if (angleRef === 'crease') {
          da = signAlong * len * Math.cos(DEG(ang));
          db = bSign * signOut * len * Math.sin(DEG(ang));
        } else {
          da = signAlong * len * Math.sin(DEG(ang));
          db = bSign * signOut * len * Math.cos(DEG(ang));
        }
      } else {
        const span = Math.max(0, evalRule(seg.span ?? seg.length ?? 15, scope, 15));
        db = bSign * signOut * span;
        if (angleRef === 'crease') {
          const ang = clamp(rawAng, 1, 90);
          da = ang >= 89.99 ? 0 : signAlong * (span / Math.tan(DEG(ang)));
        } else {
          const ang = clamp(rawAng, 0, 89);
          da = signAlong * span * Math.tan(DEG(ang));
        }
      }
      curA += da;
      curB += db;
    } else if (kind === 'delta') {
      curA += evalRule(seg.ds ?? seg.dx ?? 0, scope, 0);
      curB += evalRule(seg.dd ?? seg.dy ?? 0, scope, 0);
    } else if (kind === 'anchor') {
      if (seg.anchorRef && edgeLen > 0) {
        const ref = seg.anchorRef;
        let baseA = edgeLen;
        if (ref === 'start') baseA = 0;
        else if (ref === 'center') baseA = 0.5 * edgeLen;
        else if (ref === 'ratio') baseA = clamp(Number(seg.ratio ?? 0.5), 0, 1) * edgeLen;
        curA = baseA + evalRule(seg.offsetS ?? 0, scope, 0);
        curB = evalRule(seg.targetD ?? 0, scope, 0);
      } else {
        if (seg.s !== undefined || seg.x !== undefined) {
          curA = evalRule(seg.s ?? seg.x, scope, curA);
        }
        if (seg.d !== undefined || seg.y !== undefined) {
          curB = evalRule(seg.d ?? seg.y, scope, curB);
        }
      }
    }

    const rad = Math.max(0, evalRule(seg.radius ?? 0, scope, 0));
    const bulge = evalRule(seg.bulge ?? seg.bulgeRule ?? 0, scope, 0);
    const inCubics = buildCircularArcBulgeCubics2D(prevA, prevB, curA, curB, bulge);
    authored.push(inCubics ? { a: curA, b: curB, r: rad, inCubics } : { a: curA, b: curB, r: rad });
  }

  return dedupeVertices(authored);
}

/**
 * Convert an endpoint-defined circular arc in 2D (s, d) from (s1, d1) to (s2, d2)
 * with radius `rawR` into cubic Bézier tuples `[[c1s, c1d, c2s, c2d, es, ed], ...]`.
 * `arch`: 'left' bulges toward the left normal of directed chord (outward +d when moving +s);
 *         'right' bulges toward the right normal (inward -d when moving +s).
 */
export function buildCircularArcCubics2D(s1, d1, s2, d2, rawR, arch = 'left', largeArc = false) {
  const ds = s2 - s1;
  const dd = d2 - d1;
  const chord = Math.hypot(ds, dd);
  if (chord < 1e-5) return [];
  const halfC = chord / 2;
  const R = Math.max(halfC, Math.abs(Number(rawR) || halfC));
  const h = Math.sqrt(Math.max(0, R * R - halfC * halfC));
  const ux = ds / chord;
  const uy = dd / chord;
  // Left normal of chord in right-handed (s, d): (-uy, ux)
  const lnx = -uy;
  const lny = ux;
  const mx = (s1 + s2) / 2;
  const my = (d1 + d2) / 2;

  // For minor arc bulging toward 'left' normal, center sits on the 'right' side (-lnx, -lny)
  const bulgeLeft = arch !== 'right';
  const centerSign = (bulgeLeft !== Boolean(largeArc)) ? -1 : 1;
  const cx = mx + centerSign * h * lnx;
  const cy = my + centerSign * h * lny;

  const a0 = (Math.atan2(d1 - cy, s1 - cx) * 180) / Math.PI;
  const a1 = (Math.atan2(d2 - cy, s2 - cx) * 180) / Math.PI;
  const norm360 = deg => ((deg % 360) + 360) % 360;
  const ccwDelta = norm360(a1 - a0); // [0, 360)
  // Bulging toward left normal from P1->P2 traverses clockwise in right-handed (s, d) -> negative sweep!
  const sweep = bulgeLeft ? -(360 - ccwDelta || 360) : (ccwDelta || 360);
  // Adjust for minor vs major arc
  let finalSweep = sweep;
  if (!largeArc && Math.abs(finalSweep) > 180.0001) {
    finalSweep = finalSweep > 0 ? finalSweep - 360 : finalSweep + 360;
  } else if (largeArc && Math.abs(finalSweep) < 179.9999) {
    finalSweep = finalSweep > 0 ? finalSweep + 360 : finalSweep - 360;
  }

  const segs = Math.max(1, Math.ceil(Math.abs(finalSweep) / 90));
  const cubics = arcCubics(cx, cy, R, a0, a0 + finalSweep, segs);
  return cubics.map(c => [c[1][0], c[1][1], c[2][0], c[2][1], c[3][0], c[3][1]]);
}

function reverseCubicChainSD(prevPt, cubics, endR = 0) {
  // Given cubics from prevPt -> curPt, return reversed chain from curPt -> prevPt
  const nodes = [[prevPt.s, prevPt.d]];
  for (const c of cubics) {
    nodes.push([c[4], c[5]]);
  }
  const rev = [];
  for (let i = cubics.length - 1; i >= 0; i--) {
    const c = cubics[i];
    const target = nodes[i];
    rev.push([c[2], c[3], c[0], c[1], target[0], target[1]]);
  }
  return { inCubics: rev, r: endR };
}

/**
 * Evaluate a custom line-by-line flap definition into local (s, d, r) vertices
 * running from (0, 0) to (edgeLen, 0).
 */
export function solveCustomFlapSD(flapDef = {}, edgeLen = 100, scope = {}) {
  const safeEdge = Math.max(1, Number(edgeLen) || 1);
  const localScope = { ...scope, edgeLen: safeEdge };
  const isOriginEnd = flapDef.origin === 'end';
  const isMirror = Boolean(flapDef.mirror);

  const maxInset = safeEdge * 0.48;
  const startInset = clamp(evalRule(flapDef.startInset ?? 0, localScope, 0), 0, maxInset);
  const endInset = isMirror
    ? startInset
    : clamp(evalRule(flapDef.endInset ?? 0, localScope, 0), 0, maxInset);

  const startCornerR = Math.max(0, evalRule(flapDef.startCornerRadius ?? 0, localScope, 0));
  const endCornerR = isMirror
    ? startCornerR
    : Math.max(0, evalRule(flapDef.endCornerRadius ?? 0, localScope, 0));

  const startDVal = evalRule(flapDef.startD ?? 0, localScope, 0);
  const endDVal = isMirror ? startDVal : evalRule(flapDef.endD ?? 0, localScope, 0);
  const hasExplicitStartS = flapDef.startS !== undefined;
  const initS = hasExplicitStartS ? evalRule(flapDef.startS, localScope, 0) : startInset;

  const authored = [];
  let curS = initS;
  let curD = startDVal;

  if (!hasExplicitStartS && startInset > 1e-5) {
    authored.push({ s: 0, d: startDVal, r: 0 });
    authored.push({ s: startInset, d: startDVal, r: startCornerR });
  } else {
    authored.push({ s: initS, d: startDVal, r: startCornerR });
  }

  const evalSegmentList = (segList, segScope) => {
    for (const seg of segList) {
      if (!seg || typeof seg !== 'object') continue;
      if (seg.enabled === false) continue;
      if (!evalCondition(seg.enabledWhen, segScope)) continue;
      const kind = seg.kind || 'dir';

      if (kind === 'repeat') {
        const count = clamp(Math.round(evalRule(seg.countRule ?? seg.count ?? 1, segScope, 1)), 0, 64);
        const idxVar = typeof seg.indexVar === 'string' && seg.indexVar ? seg.indexVar : 'repIdx';
        const inner = Array.isArray(seg.segments) ? seg.segments : [];
        for (let rIdx = 0; rIdx < count; rIdx++) {
          evalSegmentList(inner, { ...segScope, [idxVar]: rIdx });
        }
        continue;
      }

      const rad = Math.max(0, evalRule(seg.radius ?? 0, segScope, 0));

      const prevS = curS;
      const prevD = curD;
      let inCubics = null;

      const resolveTargetSD = () => {
        if (seg.anchorRef) {
          const ref = seg.anchorRef;
          let baseS = safeEdge;
          if (ref === 'start') baseS = 0;
          else if (ref === 'center') baseS = 0.5 * safeEdge;
          else if (ref === 'ratio') baseS = clamp(Number(seg.ratio ?? 0.5), 0, 1) * safeEdge;
          return [
            baseS + evalRule(seg.offsetS ?? 0, segScope, 0),
            evalRule(seg.targetD ?? 0, segScope, 0)
          ];
        }
        if (seg.s !== undefined || seg.d !== undefined) {
          return [
            seg.s !== undefined ? evalRule(seg.s, segScope, curS) : curS,
            seg.d !== undefined ? evalRule(seg.d, segScope, curD) : curD
          ];
        }
        return [
          curS + evalRule(seg.ds ?? 0, segScope, 0),
          curD + evalRule(seg.dd ?? 0, segScope, 0)
        ];
      };

      if (kind === 'dir') {
        const len = Math.max(0, evalRule(seg.length ?? 10, segScope, 10));
        const dir = seg.dir || 'out';
        if (dir === 'out') curD += len;
        else if (dir === 'in') curD -= len;
        else if (dir === 'forward') curS += len;
        else if (dir === 'back') curS -= len;
      } else if (kind === 'angle') {
        const rawAng = Math.abs(evalRule(seg.angle ?? 15, segScope, 15));
        const signOut = seg.dirOut === 'in' ? -1 : 1;
        const signAlong = seg.dirAlong === 'back' ? -1 : 1;
        const angleRef = seg.angleRef === 'crease' ? 'crease' : 'normal';
        const driveBy = seg.driveBy === 'length' ? 'length' : 'out';

        let ds = 0;
        let dd = 0;
        if (driveBy === 'length') {
          const len = Math.max(0, evalRule(seg.length ?? 15, segScope, 15));
          const ang = clamp(rawAng, 0, 90);
          if (angleRef === 'crease') {
            ds = signAlong * len * Math.cos(DEG(ang));
            dd = signOut * len * Math.sin(DEG(ang));
          } else {
            ds = signAlong * len * Math.sin(DEG(ang));
            dd = signOut * len * Math.cos(DEG(ang));
          }
        } else {
          const span = Math.max(0, evalRule(seg.span ?? seg.length ?? 15, segScope, 15));
          dd = signOut * span;
          if (angleRef === 'crease') {
            const ang = clamp(rawAng, 1, 90);
            ds = ang >= 89.99 ? 0 : signAlong * (span / Math.tan(DEG(ang)));
          } else {
            const ang = clamp(rawAng, 0, 89);
            ds = signAlong * span * Math.tan(DEG(ang));
          }
        }
        curS += ds;
        curD += dd;
      } else if (kind === 'delta') {
        curS += evalRule(seg.ds ?? 0, segScope, 0);
        curD += evalRule(seg.dd ?? 0, segScope, 0);
      } else if (kind === 'anchor') {
        const [ts, td] = resolveTargetSD();
        curS = ts;
        curD = td;
      } else if (kind === 'quad') {
        const [ts, td] = resolveTargetSD();
        const cs = seg.cs !== undefined
          ? evalRule(seg.cs, segScope, (prevS + ts) / 2)
          : prevS + evalRule(seg.dcs ?? 0, segScope, 0);
        const cd = seg.cd !== undefined
          ? evalRule(seg.cd, segScope, (prevD + td) / 2)
          : prevD + evalRule(seg.dcd ?? 0, segScope, 0);
        curS = ts;
        curD = td;
        const c1s = prevS + (2 / 3) * (cs - prevS);
        const c1d = prevD + (2 / 3) * (cd - prevD);
        const c2s = curS + (2 / 3) * (cs - curS);
        const c2d = curD + (2 / 3) * (cd - curD);
        inCubics = [[c1s, c1d, c2s, c2d, curS, curD]];
      } else if (kind === 'arc') {
        const [ts, td] = resolveTargetSD();
        const arcR = Math.max(0.05, evalRule(seg.arcRadius ?? 10, segScope, 10));
        curS = ts;
        curD = td;
        const arcs = buildCircularArcCubics2D(
          prevS,
          prevD,
          curS,
          curD,
          arcR,
          seg.arch || 'left',
          Boolean(seg.largeArc)
        );
        if (arcs.length > 0) inCubics = arcs;
      } else if (kind === 'ellipseArc') {
        const rx = Math.max(0.05, evalRule(seg.rx ?? 10, segScope, 10));
        const ry = Math.max(0.05, evalRule(seg.ry ?? 10, segScope, 10));
        const cs = evalRule(seg.cs ?? prevS, segScope, prevS);
        const cd = evalRule(seg.cd ?? prevD, segScope, prevD);
        const a0 = DEG(evalRule(seg.a0 ?? 0, segScope, 0));
        const a1 = DEG(evalRule(seg.a1 ?? 90, segScope, 90));
        const segs = clamp(Math.round(Number(seg.segs) || 2), 1, 8);
        const dt = (a1 - a0) / segs;
        const k = (4 / 3) * Math.tan(dt / 4);
        const cubics = [];
        for (let i = 0; i < segs; i++) {
          const t0 = a0 + i * dt;
          const t1 = t0 + dt;
          const s0 = cs + rx * Math.cos(t0);
          const d0 = cd + ry * Math.sin(t0);
          const s3 = cs + rx * Math.cos(t1);
          const d3 = cd + ry * Math.sin(t1);
          cubics.push([
            s0 - k * rx * Math.sin(t0),
            d0 + k * ry * Math.cos(t0),
            s3 + k * rx * Math.sin(t1),
            d3 - k * ry * Math.cos(t1),
            s3,
            d3
          ]);
        }
        curS = cs + rx * Math.cos(a1);
        curD = cd + ry * Math.sin(a1);
        if (cubics.length > 0) inCubics = cubics;
      }

      if (isMirror && !inCubics) {
        curS = clamp(curS, -10000, 0.5 * safeEdge);
      }

      authored.push(inCubics ? { s: curS, d: curD, r: rad, inCubics } : { s: curS, d: curD, r: rad });
    }
  };

  const segments = Array.isArray(flapDef.segments) ? flapDef.segments : [];
  evalSegmentList(segments, localScope);

  let full = dedupeVertices(authored);

  if (isMirror) {
    const mid = 0.5 * safeEdge;
    const clampedLeft = full.map((p, idx) => ({
      s: idx === 0 ? p.s : Math.min(p.s, mid),
      d: p.d,
      r: p.r || 0,
      ...(p.inCubics ? { inCubics: p.inCubics } : {})
    }));
    const cleanLeft = dedupeVertices(clampedLeft);
    const last = cleanLeft[cleanLeft.length - 1];
    const endsOnCenter = Math.abs(last.s - mid) <= 1e-3;

    const rightHalf = [];
    if (endsOnCenter) {
      for (let i = cleanLeft.length - 1; i >= 1; i--) {
        const srcEnd = cleanLeft[i];
        const srcStart = cleanLeft[i - 1];
        let mirCubics = null;
        if (Array.isArray(srcEnd.inCubics) && srcEnd.inCubics.length > 0) {
          const rev = reverseCubicChainSD(srcStart, srcEnd.inCubics, srcStart.r || 0);
          mirCubics = rev.inCubics.map(c => [
            safeEdge - c[0], c[1],
            safeEdge - c[2], c[3],
            safeEdge - c[4], c[5]
          ]);
        }
        rightHalf.push({
          s: safeEdge - srcStart.s,
          d: srcStart.d,
          r: srcStart.r || 0,
          ...(mirCubics ? { inCubics: mirCubics } : {})
        });
      }
    } else {
      for (let i = cleanLeft.length - 1; i >= 0; i--) {
        const p = cleanLeft[i];
        let mirCubics = null;
        if (i < cleanLeft.length - 1 && Array.isArray(cleanLeft[i + 1].inCubics)) {
          const rev = reverseCubicChainSD(p, cleanLeft[i + 1].inCubics, p.r || 0);
          mirCubics = rev.inCubics.map(c => [
            safeEdge - c[0], c[1],
            safeEdge - c[2], c[3],
            safeEdge - c[4], c[5]
          ]);
        }
        rightHalf.push({
          s: safeEdge - p.s,
          d: p.d,
          r: p.r || 0,
          ...(mirCubics ? { inCubics: mirCubics } : {})
        });
      }
    }
    full = dedupeVertices([...cleanLeft, ...rightHalf]);
  } else if (flapDef.autoClose !== false) {
    const hasExplicitEndS = flapDef.endS !== undefined;
    const targetEndS = hasExplicitEndS
      ? evalRule(flapDef.endS, localScope, safeEdge)
      : safeEdge - endInset;
    const last = full[full.length - 1];
    if (Math.hypot(last.s - targetEndS, last.d - endDVal) > 1e-4) {
      full.push({ s: targetEndS, d: endDVal, r: endCornerR });
    }
    if (!hasExplicitEndS && endInset > 1e-5) {
      full.push({ s: safeEdge, d: endDVal, r: 0 });
    }
    full = dedupeVertices(full);
  }

  // When authored from B -> A (`origin: 'end'`), mirror & reverse back into CW A -> B order
  if (isOriginEnd && full.length > 0) {
    const revOut = [];
    for (let i = full.length - 1; i >= 0; i--) {
      const p = full[i];
      let revCubics = null;
      if (i < full.length - 1 && Array.isArray(full[i + 1].inCubics) && full[i + 1].inCubics.length > 0) {
        const rev = reverseCubicChainSD(p, full[i + 1].inCubics, p.r || 0);
        revCubics = rev.inCubics.map(c => [
          round3(safeEdge - c[0]), round3(c[1]),
          round3(safeEdge - c[2]), round3(c[3]),
          round3(safeEdge - c[4]), round3(c[5])
        ]);
      }
      revOut.push({
        s: round3(safeEdge - p.s),
        d: p.d,
        r: p.r || 0,
        ...(revCubics ? { inCubics: revCubics } : {})
      });
    }
    full = dedupeVertices(revOut);
  }

  // Pin exact crease start/end radii to 0 at extreme endpoints (0,0) and (edgeLen,0)
  if (full.length > 0 && Math.hypot(full[0].s, full[0].d) < 1e-4) {
    full[0].r = 0;
  }
  if (full.length > 1 && Math.hypot(full[full.length - 1].s - safeEdge, full[full.length - 1].d) < 1e-4) {
    full[full.length - 1].r = 0;
  }

  return full;
}

/**
 * Construct an oriented EdgeFrame for a clockwise outer segment A -> B.
 * In SVG Y-down coordinates, the outward normal for a CW outer boundary is (uy, -ux).
 * When reverseS is true (legacy bottom/left edges), local s=0 maps to B and s=len maps to A.
 */
export function makeEdgeFrame(ax, ay, bx, by, { reverseS = false } = {}) {
  const dx = bx - ax;
  const dy = by - ay;
  const len = Math.hypot(dx, dy);
  const safeLen = Math.max(1e-6, len);
  const ux = dx / safeLen;
  const uy = dy / safeLen;
  const nx = uy;
  const ny = -ux;
  return {
    ax,
    ay,
    bx,
    by,
    len,
    ux,
    uy,
    nx,
    ny,
    reverseS: Boolean(reverseS)
  };
}

/**
 * Convert legacy rectangular panel side + rect into a directed CW EdgeFrame.
 */
export function makeRectEdgeFrame(side, rect) {
  const { xL, xR, yT, yB } = rect;
  if (side === 'top') return makeEdgeFrame(xL, yT, xR, yT, { reverseS: false });
  if (side === 'right') return makeEdgeFrame(xR, yT, xR, yB, { reverseS: false });
  if (side === 'bottom') return makeEdgeFrame(xR, yB, xL, yB, { reverseS: true });
  return makeEdgeFrame(xL, yB, xL, yT, { reverseS: true }); // 'left'
}

/**
 * Map a single local (s, d) point on an EdgeFrame to global [x, y].
 */
export function edgeFramePointToXY(frame, s, d) {
  const t = frame.reverseS ? (frame.len - s) : s;
  return [
    round3(frame.ax + frame.ux * t + frame.nx * d),
    round3(frame.ay + frame.uy * t + frame.ny * d)
  ];
}

/**
 * Convert local (s, d, r) vertices on an EdgeFrame into global (x, y, r)
 * ordered strictly in clockwise carton perimeter traversal (A -> B).
 */
export function mapEdgeFrameSDToClockwiseXY(frame, ptsSD) {
  let orderedSD = ptsSD;
  if (frame.reverseS && Array.isArray(ptsSD) && ptsSD.length > 0) {
    const rev = [];
    for (let i = ptsSD.length - 1; i >= 0; i--) {
      const p = ptsSD[i];
      let revCubics = null;
      if (i < ptsSD.length - 1 && Array.isArray(ptsSD[i + 1].inCubics) && ptsSD[i + 1].inCubics.length > 0) {
        revCubics = reverseCubicChainSD(p, ptsSD[i + 1].inCubics, p.r || 0).inCubics;
      }
      rev.push({
        s: p.s,
        d: p.d,
        r: p.r || 0,
        ...(revCubics ? { inCubics: revCubics } : {})
      });
    }
    orderedSD = rev;
  }

  const mapped = orderedSD.map(p => {
    const [x, y] = edgeFramePointToXY(frame, p.s, p.d);
    let mappedCubics = null;
    if (Array.isArray(p.inCubics) && p.inCubics.length > 0) {
      mappedCubics = p.inCubics.map(c => {
        const [c1x, c1y] = edgeFramePointToXY(frame, c[0], c[1]);
        const [c2x, c2y] = edgeFramePointToXY(frame, c[2], c[3]);
        const [ex, ey] = edgeFramePointToXY(frame, c[4], c[5]);
        return [c1x, c1y, c2x, c2y, ex, ey];
      });
    }
    return {
      x,
      y,
      r: p.r || 0,
      ...(mappedCubics ? { inCubics: mappedCubics } : {})
    };
  });
  return dedupeVertices(mapped);
}

/**
 * Convert local (s, d, r) vertices on a rectangular panel edge into global (x, y, r)
 * ordered strictly in clockwise carton perimeter traversal.
 *
 * @param {'top'|'right'|'bottom'|'left'} side
 * @param {{ xL: number, xR: number, yT: number, yB: number }} rect
 * @param {Array<{ s: number, d: number, r?: number }>} ptsSD
 */
export function mapEdgeSDToClockwiseXY(side, rect, ptsSD) {
  return mapEdgeFrameSDToClockwiseXY(makeRectEdgeFrame(side, rect), ptsSD);
}

/**
 * Convert an ordered global polyline [{ x, y, r }, ...] into path element tuples
 * [['L', [x, y]], ['C', [c1x,c1y], [c2x,c2y], [x,y]], ...] starting after pts[0]
 * and ending at pts[pts.length - 1].
 *
 * Automatically clamps corner fillet radii so adjacent arcs never overlap or invert.
 */
export function filletPolylineToElements(rawPts) {
  const pts = dedupeVertices(rawPts);
  if (pts.length < 2) return [];

  const elements = [];
  const m = pts.length;

  for (let i = 1; i < m; i++) {
    const cur = pts[i];
    if (Array.isArray(cur.inCubics) && cur.inCubics.length > 0) {
      for (const c of cur.inCubics) {
        elements.push([
          'C',
          [round3(c[0]), round3(c[1])],
          [round3(c[2]), round3(c[3])],
          [round3(c[4]), round3(c[5])]
        ]);
      }
      continue;
    }

    if (i === m - 1) {
      elements.push(['L', [round3(cur.x), round3(cur.y)]]);
      break;
    }

    const prev = pts[i - 1];
    const next = pts[i + 1];
    if (Array.isArray(next.inCubics) && next.inCubics.length > 0) {
      elements.push(['L', [round3(cur.x), round3(cur.y)]]);
      continue;
    }

    const vxIn = prev.x - cur.x;
    const vyIn = prev.y - cur.y;
    const lenIn = Math.hypot(vxIn, vyIn);

    const vxOut = next.x - cur.x;
    const vyOut = next.y - cur.y;
    const lenOut = Math.hypot(vxOut, vyOut);

    const rReq = Number(cur.r) || 0;
    if (rReq <= 1e-4 || lenIn < 1e-4 || lenOut < 1e-4) {
      elements.push(['L', [round3(cur.x), round3(cur.y)]]);
      continue;
    }

    const uxIn = vxIn / lenIn;
    const uyIn = vyIn / lenIn;
    const uxOut = vxOut / lenOut;
    const uyOut = vyOut / lenOut;

    const cosTheta = clamp(uxIn * uxOut + uyIn * uyOut, -1, 1);
    const theta = Math.acos(cosTheta);

    // Near-spike or near-straight collinear vertex: keep sharp point
    if (theta < 0.03 || Math.PI - theta < 0.03) {
      elements.push(['L', [round3(cur.x), round3(cur.y)]]);
      continue;
    }

    const halfTan = Math.tan(theta / 2);
    const tWanted = rReq / halfTan;
    const maxIn = ((prev.r || 0) > 1e-4 ? 0.5 : 0.995) * lenIn;
    const maxOut = ((next.r || 0) > 1e-4 ? 0.5 : 0.995) * lenOut;
    const t = Math.min(tWanted, maxIn, maxOut);

    if (t <= 1e-4) {
      elements.push(['L', [round3(cur.x), round3(cur.y)]]);
      continue;
    }

    const rEff = t * halfTan;
    const txIn = cur.x + uxIn * t;
    const tyIn = cur.y + uyIn * t;
    const txOut = cur.x + uxOut * t;
    const tyOut = cur.y + uyOut * t;

    const bx = uxIn + uxOut;
    const by = uyIn + uyOut;
    const bLen = Math.hypot(bx, by);
    if (bLen < 1e-6) {
      elements.push(['L', [round3(cur.x), round3(cur.y)]]);
      continue;
    }

    const cDist = rEff / Math.sin(theta / 2);
    const cx = cur.x + (bx / bLen) * cDist;
    const cy = cur.y + (by / bLen) * cDist;

    const a0 = (Math.atan2(tyIn - cy, txIn - cx) * 180) / Math.PI;
    let a1 = (Math.atan2(tyOut - cy, txOut - cx) * 180) / Math.PI;
    let delta = a1 - a0;
    while (delta <= -180) delta += 360;
    while (delta > 180) delta -= 360;
    a1 = a0 + delta;

    elements.push(['L', [round3(txIn), round3(tyIn)]]);
    const segCount = Math.abs(delta) > 95 ? 2 : 1;
    const arcs = arcCubics(cx, cy, rEff, a0, a1, segCount);
    for (const arc of arcs) {
      elements.push([
        'C',
        [round3(arc[1][0]), round3(arc[1][1])],
        [round3(arc[2][0]), round3(arc[2][1])],
        [round3(arc[3][0]), round3(arc[3][1])]
      ]);
    }
  }

  return elements;
}

/**
 * Convenience helper: map (s, d, r) polyline onto a panel edge and emit clockwise elements.
 */
export function buildEdgeElementsFromSD(side, rect, ptsSD) {
  const ptsXYR = mapEdgeSDToClockwiseXY(side, rect, ptsSD);
  return filletPolylineToElements(ptsXYR);
}

/**
 * Convert ordered XY(R + optional inCubics) vertices into SVG path commands,
 * supporting corner filleting at start/end vertices when `close` is true.
 */
export function buildFilletedPathCmds(rawXyPts, close = false) {
  const xyPts = dedupeVertices(rawXyPts);
  if (xyPts.length < 2) return [];
  if (close && xyPts.length >= 3) {
    const first = xyPts[0];
    const last = xyPts[xyPts.length - 1];
    const closedAlready = Math.hypot(last.x - first.x, last.y - first.y) < 1e-4;
    const needsStartCornerFillet = !closedAlready &&
      ((first.r || 0) > 1e-4 || (last.r || 0) > 1e-4) &&
      !first.inCubics &&
      !xyPts[1].inCubics;
    if (needsStartCornerFillet) {
      const mid0 = {
        x: round3((first.x + xyPts[1].x) / 2),
        y: round3((first.y + xyPts[1].y) / 2),
        r: 0
      };
      const loopPts = [mid0, ...xyPts.slice(1), { ...first }, mid0];
      const els = filletPolylineToElements(loopPts);
      return buildPathCmds([mid0.x, mid0.y], els, { close: true });
    }
    const loopPts = closedAlready ? xyPts : [...xyPts, { x: first.x, y: first.y, r: 0 }];
    const els = filletPolylineToElements(loopPts);
    return buildPathCmds([first.x, first.y], els, { close: true });
  }
  const els = filletPolylineToElements(xyPts);
  return buildPathCmds([xyPts[0].x, xyPts[0].y], els, { close: Boolean(close) });
}
