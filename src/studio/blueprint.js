/**
 * Declarative Packaging Blueprint Engine for Generator Studio
 * Pure ES module (Node + browser compatible, zero DOM dependencies).
 *
 * Compiles a visual folding-carton blueprint (panels + preset/custom edge flaps + cutouts)
 * into a centered MAHAFOLD geometry object { w, h, outlines, folds, cuts, labels, dims }.
 */

import {
  DEG,
  clamp,
  round3,
  arcCubics,
  buildPathCmds,
  computeCmdsBBox,
  centerGeometry,
  stadiumSlotCmds
} from '../primitives.js';
import { evalRule, evalCondition, normalizeRule, validateRule } from './expr.js';
import { check as checkConstraintRules } from '../constraints.js';
import {
  solveCustomFlapSD,
  solveCustomPath2D,
  buildFilletedPathCmds,
  mapEdgeSDToClockwiseXY,
  makeEdgeFrame,
  makeRectEdgeFrame,
  edgeFramePointToXY,
  mapEdgeFrameSDToClockwiseXY,
  filletPolylineToElements
} from './contour.js';

export const DEFAULT_STUDIO_ICON = `<svg class="bt-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round">
  <rect x="3" y="7" width="5" height="10" />
  <rect x="8" y="7" width="8" height="10" />
  <rect x="16" y="7" width="5" height="10" />
  <path d="M8 7V4.5A1.5 1.5 0 0 1 9.5 3h5A1.5 1.5 0 0 1 16 4.5V7" />
  <path d="M8 17v2.5A1.5 1.5 0 0 0 9.5 21h5a1.5 1.5 0 0 0 1.5-1.5V17" />
</svg>`;

/**
 * Build a circular-arc path command list [['M', ...], ['C', ...]] from (x1, y1) to (x2, y2)
 * passing through midpoint + bulge * (nx, ny). Returns null if bulge is ~0 (straight line).
 */
export function buildCurvedSegmentCmds(x1, y1, x2, y2, nx, ny, bulge) {
  const chord = Math.hypot(x2 - x1, y2 - y1);
  if (chord < 0.2 || !Number.isFinite(bulge) || Math.abs(bulge) < 0.05) {
    return null;
  }
  const h = clamp(bulge, -chord * 2.5, chord * 2.5);
  const absH = Math.abs(h);
  const halfC = chord / 2;
  const R = (halfC * halfC + absH * absH) / (2 * absH);
  const dCenter = R - absH;
  const sign = h >= 0 ? 1 : -1;

  const mx = (x1 + x2) / 2;
  const my = (y1 + y2) / 2;
  const px = mx + h * nx;
  const py = my + h * ny;
  const cx = mx - sign * dCenter * nx;
  const cy = my - sign * dCenter * ny;

  const a0 = (Math.atan2(y1 - cy, x1 - cx) * 180) / Math.PI;
  const a1 = (Math.atan2(y2 - cy, x2 - cx) * 180) / Math.PI;
  const aMid = (Math.atan2(py - cy, px - cx) * 180) / Math.PI;

  const norm360 = deg => ((deg % 360) + 360) % 360;
  const ccwSpan = norm360(a1 - a0);
  const ccwMid = norm360(aMid - a0);
  const sweep = ccwMid <= ccwSpan ? ccwSpan : ccwSpan - 360;
  const segs = Math.max(2, Math.ceil(Math.abs(sweep) / 45));

  const els = arcCubics(cx, cy, R, a0, a0 + sweep, segs);
  return buildPathCmds([round3(x1), round3(y1)], els, { close: false });
}

/**
 * Resolve conditional IF / ELSE branches (`cases`) on an edge attachment against `localScope`.
 * Returns `{ att, matchedCaseId, matchedCaseIndex, disabled }`.
 */
export function resolveEdgeAttachment(attRaw, localScope = {}) {
  const baseAtt = attRaw && typeof attRaw === 'object' ? attRaw : { type: 'none' };
  if (baseAtt.enabled === false || !evalCondition(baseAtt.enabledWhen, localScope)) {
    return { att: { type: 'none' }, matchedCaseId: null, matchedCaseIndex: -1, disabled: true };
  }
  if (Array.isArray(baseAtt.cases) && baseAtt.cases.length > 0) {
    for (let i = 0; i < baseAtt.cases.length; i++) {
      const c = baseAtt.cases[i];
      if (!c || typeof c !== 'object' || c.enabled === false || !c.edge || typeof c.edge !== 'object') continue;
      const whenStr = String(c.when ?? '').trim();
      if (whenStr !== '' && evalCondition(whenStr, localScope)) {
        return {
          att: c.edge,
          matchedCaseId: c.id || `case_${i}`,
          matchedCaseIndex: i,
          disabled: false
        };
      }
    }
  }
  return { att: baseAtt, matchedCaseId: null, matchedCaseIndex: -1, disabled: false };
}

/**
 * Build outer contour elements, internal folds, and internal cuts for one panel edge.
 * Accepts either an oriented EdgeFrame `(att, frame, scope)` or legacy `(att, side, rect, scope)`.
 */
export function buildEdgeAttachment(attRaw, frameOrSide, rectOrScope, maybeScope) {
  let frame;
  let scope;
  if (typeof frameOrSide === 'string') {
    frame = makeRectEdgeFrame(frameOrSide, rectOrScope);
    scope = maybeScope || {};
  } else {
    frame = frameOrSide;
    scope = (rectOrScope && typeof rectOrScope === 'object' && !('xL' in rectOrScope))
      ? rectOrScope
      : (maybeScope || {});
  }

  const edgeLen = Math.max(1, frame.len);
  const localScope = { ...scope, edgeLen };
  const resolved = resolveEdgeAttachment(attRaw, localScope);
  const att = resolved.att;
  const type = resolved.disabled ? 'none' : (att.type || 'none');
  const [edgeNx, edgeNy] = [frame.nx, frame.ny];

  const folds = [];
  const cuts = [];

  const addCreaseSeg = (s0, d0, s1, d1, bulge = 0) => {
    if (Math.hypot(s1 - s0, d1 - d0) < 0.2) return;
    const [x1, y1] = edgeFramePointToXY(frame, s0, d0);
    const [x2, y2] = edgeFramePointToXY(frame, s1, d1);
    const curved = buildCurvedSegmentCmds(x1, y1, x2, y2, edgeNx, edgeNy, bulge);
    if (curved) folds.push(curved);
    else folds.push([x1, y1, x2, y2]);
  };

  const addBaseCrease = (defaultS0, defaultS1) => {
    if (att.hasCrease === false) return;
    const extraS0 = Math.max(0, evalRule(att.creaseStartInset ?? 0, localScope, 0));
    const extraS1 = Math.max(0, evalRule(att.creaseEndInset ?? 0, localScope, 0));
    const bulge = evalRule(att.creaseBulgeRule ?? 0, localScope, 0);
    const s0 = Math.max(defaultS0, extraS0);
    const s1 = Math.min(defaultS1, edgeLen - extraS1);
    if (s1 - s0 >= 0.2) {
      addCreaseSeg(s0, 0, s1, 0, bulge);
    }
  };

  const emitExtraFlapLines = () => {
    const extras = Array.isArray(att.extraFolds) ? att.extraFolds : [];
    for (const ef of extras) {
      if (!ef || typeof ef !== 'object' || ef.enabled === false) continue;
      if (!evalCondition(ef.enabledWhen, localScope)) continue;
      const isCut = ef.layer === 'cut';
      const bulge = evalRule(ef.bulgeRule ?? 0, localScope, 0);
      const emitPair = (s0, d0, s1, d1, useEdgeNormal = false) => {
        if (Math.hypot(s1 - s0, d1 - d0) < 0.2) return;
        const [x1, y1] = edgeFramePointToXY(frame, s0, d0);
        const [x2, y2] = edgeFramePointToXY(frame, s1, d1);
        let nx;
        let ny;
        if (useEdgeNormal) {
          nx = edgeNx;
          ny = edgeNy;
        } else {
          const len = Math.hypot(x2 - x1, y2 - y1) || 1;
          nx = -(y2 - y1) / len;
          ny = (x2 - x1) / len;
        }
        const curved = buildCurvedSegmentCmds(x1, y1, x2, y2, nx, ny, bulge);
        if (isCut) {
          cuts.push(curved || buildPathCmds([x1, y1], [['L', [x2, y2]]], { close: false }));
        } else if (curved) {
          folds.push(curved);
        } else {
          folds.push([x1, y1, x2, y2]);
        }
      };

      const emitSDPath = (ptsSD, close = false, mirror = false) => {
        const emitOne = (pts) => {
          const xyPts = pts.map(p => {
            const [x, y] = edgeFramePointToXY(frame, p.s, p.d);
            const pt = { x, y, r: p.r || 0 };
            if (Array.isArray(p.inCubics) && p.inCubics.length > 0) {
              pt.inCubics = p.inCubics.map(c => {
                const [c1x, c1y] = edgeFramePointToXY(frame, c[0], c[1]);
                const [c2x, c2y] = edgeFramePointToXY(frame, c[2], c[3]);
                const [ex, ey] = edgeFramePointToXY(frame, c[4], c[5]);
                return [c1x, c1y, c2x, c2y, ex, ey];
              });
            }
            return pt;
          });
          if (xyPts.length < 2) return;
          const cmds = buildFilletedPathCmds(xyPts, close);
          if (cmds.length < 2) return;
          if (isCut) cuts.push(cmds);
          else folds.push(cmds);
        };
        emitOne(ptsSD);
        if (mirror) {
          emitOne(ptsSD.map(p => ({
            s: edgeLen - p.s,
            d: p.d,
            r: p.r || 0,
            ...(Array.isArray(p.inCubics) ? {
              inCubics: p.inCubics.map(c => [edgeLen - c[0], c[1], edgeLen - c[2], c[3], edgeLen - c[4], c[5]])
            } : {})
          })));
        }
      };

      if (ef.kind === 'path') {
        const startS = evalRule(ef.startSRule ?? 15, localScope, 15);
        const startD = evalRule(ef.startDRule ?? 15, localScope, 15);
        const startR = Math.max(0, evalRule(ef.startRadiusRule ?? 0, localScope, 0));
        const pts2D = solveCustomPath2D(ef.segments || [], startS, startD, localScope, {
          axisBUp: true,
          edgeLen,
          startRadius: startR
        });
        const ptsSD = pts2D.map(p => ({
          s: p.a,
          d: p.b,
          r: p.r || 0,
          ...(p.inCubics ? { inCubics: p.inCubics } : {})
        }));
        emitSDPath(ptsSD, Boolean(ef.close), Boolean(ef.mirror));
      } else if (ef.kind === 'hook_tab') {
        const s0 = evalRule(ef.sRule ?? 15, localScope, 15);
        const d0 = evalRule(ef.dRule ?? 30, localScope, 30);
        const dirSign = ef.pointDir === 'out' ? 1 : -1;
        const w = Math.max(2, evalRule(ef.widthRule ?? 20, localScope, 20));
        const dep = Math.max(2, evalRule(ef.depthRule ?? 22, localScope, 22));
        const bev = clamp(Math.max(0, evalRule(ef.bevelRule ?? 2, localScope, 2)), 0, Math.min(0.35 * w, 0.45 * dep));
        const r = Math.max(0, evalRule(ef.radiusRule ?? 7.5, localScope, 7.5));
        const ptsSD = bev > 0.05
          ? [
              { s: s0, d: d0, r: 0 },
              { s: s0 + bev, d: d0 + dirSign * bev, r: 0 },
              { s: s0 + bev, d: d0 + dirSign * dep, r },
              { s: s0 + w - bev, d: d0 + dirSign * dep, r },
              { s: s0 + w - bev, d: d0 + dirSign * bev, r: 0 },
              { s: s0 + w, d: d0, r: 0 }
            ]
          : [
              { s: s0, d: d0, r: 0 },
              { s: s0, d: d0 + dirSign * dep, r },
              { s: s0 + w, d: d0 + dirSign * dep, r },
              { s: s0 + w, d: d0, r: 0 }
            ];
        emitSDPath(ptsSD, false, Boolean(ef.mirror));
      } else if (ef.kind === 'lock_slot') {
        const s0 = evalRule(ef.sRule ?? 18, localScope, 18);
        const d0 = evalRule(ef.dRule ?? 15, localScope, 15);
        const bSign = ef.bulgeDir === 'forward' ? 1 : -1;
        const span = Math.max(4, evalRule(ef.spanRule ?? 25, localScope, 25));
        const dep = Math.max(0.5, evalRule(ef.depthRule ?? 3, localScope, 3));
        const bev = clamp(Math.max(0, evalRule(ef.bevelRule ?? 3, localScope, 3)), 0, 0.45 * span);
        const r = Math.max(0, evalRule(ef.radiusRule ?? 2, localScope, 2));
        const ptsSD = [
          { s: s0, d: d0, r: 0 },
          { s: s0 + bSign * dep, d: d0 + bev, r },
          { s: s0 + bSign * dep, d: d0 + span - bev, r },
          { s: s0, d: d0 + span, r: 0 }
        ];
        emitSDPath(ptsSD, false, Boolean(ef.mirror));
      } else if (ef.kind === 'u_cut') {
        const sCenter = evalRule(ef.sRule ?? '0.5 * edgeLen', localScope, 0.5 * edgeLen);
        const d0 = evalRule(ef.dRule ?? 20, localScope, 20);
        const dirSign = ef.pointDir === 'out' ? 1 : -1;
        const w = Math.max(2, evalRule(ef.widthRule ?? 22, localScope, 22));
        const dep = Math.max(1, evalRule(ef.depthRule ?? 14, localScope, 14));
        const r = Math.max(0, evalRule(ef.radiusRule ?? 11, localScope, 11));
        const ptsSD = [
          { s: sCenter - 0.5 * w, d: d0, r: 0 },
          { s: sCenter - 0.5 * w, d: d0 + dirSign * dep, r },
          { s: sCenter + 0.5 * w, d: d0 + dirSign * dep, r },
          { s: sCenter + 0.5 * w, d: d0, r: 0 }
        ];
        emitSDPath(ptsSD, false, Boolean(ef.mirror));
      } else if (ef.kind === 'polyline' && Array.isArray(ef.points) && ef.points.length >= 2) {
        const ptsSD = ef.points.map(pt => ({
          s: evalRule(pt.sRule ?? pt.s ?? 0, localScope, 0),
          d: evalRule(pt.dRule ?? pt.d ?? 0, localScope, 0),
          r: Math.max(0, evalRule(pt.rRule ?? pt.r ?? 0, localScope, 0))
        }));
        emitSDPath(ptsSD, Boolean(ef.close), Boolean(ef.mirror));
      } else if ((ef.kind || 'across') === 'across') {
        const dVal = evalRule(ef.dRule ?? 15, localScope, 15);
        const s0 = clamp(evalRule(ef.startInsetRule ?? 0, localScope, 0), -edgeLen, edgeLen * 0.49);
        const s1 = edgeLen - clamp(evalRule(ef.endInsetRule ?? 0, localScope, 0), -edgeLen, edgeLen * 0.49);
        const dash = ef.dashRule !== undefined ? evalRule(ef.dashRule, localScope, 0) : 0;
        if (dash > 0.1) {
          const pitch = Math.max(dash + 0.1, evalRule(ef.pitchRule ?? dash * 2, localScope, dash * 2));
          const leadGap = Math.max(0, evalRule(ef.leadGapRule ?? 0, localScope, 0));
          for (let s = s0 + leadGap; s + dash <= s1 + 1e-6; s += pitch) {
            emitPair(s, dVal, s + dash, dVal, true);
          }
        } else {
          emitPair(s0, dVal, s1, dVal, true);
        }
      } else {
        const s0 = evalRule(ef.s1Rule ?? 0, localScope, 0);
        const d0 = evalRule(ef.d1Rule ?? 0, localScope, 0);
        let s1;
        let d1;
        if (ef.segMode === 'points') {
          s1 = evalRule(ef.s2Rule ?? edgeLen, localScope, edgeLen);
          d1 = evalRule(ef.d2Rule ?? 15, localScope, 15);
        } else {
          const len = evalRule(ef.lengthRule ?? 20, localScope, 20);
          const ang = evalRule(ef.angleRule ?? 45, localScope, 45);
          s1 = s0 + len * Math.cos(DEG(ang));
          d1 = d0 + len * Math.sin(DEG(ang));
        }
        emitPair(s0, d0, s1, d1, false);
        if (ef.mirror) {
          emitPair(edgeLen - s0, d0, edgeLen - s1, d1, false);
        }
      }
    }
  };

  const addCutPolylineSD = (ptsSD, close = false) => {
    const xyPts = ptsSD.map(p => {
      const [x, y] = edgeFramePointToXY(frame, p.s, p.d);
      return { x, y, r: p.r || 0 };
    });
    if (xyPts.length < 2) return;
    const els = filletPolylineToElements(xyPts);
    cuts.push(buildPathCmds([xyPts[0].x, xyPts[0].y], els, { close }));
  };

  // 1. Straight cut (no flap)
  if (type === 'none') {
    const ptsSD = [
      { s: 0, d: 0, r: 0 },
      { s: edgeLen, d: 0, r: 0 }
    ];
    return {
      elements: filletPolylineToElements(mapEdgeFrameSDToClockwiseXY(frame, ptsSD)),
      folds,
      cuts
    };
  }

  // 2. Circular Arch / Pillow Flap ('arch_flap') — exact circular arc outer cut
  if (type === 'arch_flap') {
    const h = Math.max(0.5, evalRule(att.heightRule ?? '0.5 * H', localScope, 25));
    const inset = clamp(Math.max(0, evalRule(att.insetRule ?? 0, localScope, 0)), 0, edgeLen * 0.35);
    const reversed = Boolean(frame.reverseS);
    const sA = reversed ? edgeLen - inset : inset;
    const sB = reversed ? inset : edgeLen - inset;
    const [xA, yA] = edgeFramePointToXY(frame, sA, 0);
    const [xB, yB] = edgeFramePointToXY(frame, sB, 0);
    const [xEnd, yEnd] = [round3(frame.bx), round3(frame.by)];

    const elements = [];
    if (inset > 1e-4) {
      elements.push(['L', [xA, yA]]);
    }
    const arcCmds = buildCurvedSegmentCmds(xA, yA, xB, yB, edgeNx, edgeNy, h);
    if (arcCmds && arcCmds.length > 1) {
      for (let i = 1; i < arcCmds.length; i++) {
        const c = arcCmds[i];
        if (c[0] === 'C') {
          elements.push(['C', [c[1], c[2]], [c[3], c[4]], [c[5], c[6]]]);
        } else if (c[0] === 'L') {
          elements.push(['L', [c[1], c[2]]]);
        }
      }
    } else {
      elements.push(['L', [xB, yB]]);
    }
    if (inset > 1e-4) {
      elements.push(['L', [xEnd, yEnd]]);
    }

    addBaseCrease(inset, edgeLen - inset);
    emitExtraFlapLines();
    return { elements, folds, cuts };
  }

  // 3. Tapered Glue Flap or Rectangular / Tapered Flap
  if (type === 'glue' || type === 'rect_flap') {
    const isGlue = type === 'glue';
    const w = Math.max(2, evalRule(isGlue ? (att.widthRule ?? 15) : (att.heightRule ?? 30), localScope, isGlue ? 15 : 30));
    const ang = clamp(Math.abs(evalRule(isGlue ? (att.angleRule ?? 15) : (att.taperAngleRule ?? 0), localScope, isGlue ? 15 : 0)), 0, 75);
    const rCorner = Math.max(0, evalRule(att.cornerRadiusRule ?? 0, localScope, 0));
    const inset = clamp(Math.max(0, evalRule(att.insetRule ?? 0, localScope, 0)), 0, edgeLen * 0.35);

    const spanS = Math.max(2, edgeLen - 2 * inset);
    const taper = Math.min(spanS * 0.46, w * Math.tan(DEG(ang)));

    const ptsSD = [];
    if (inset > 1e-4) {
      ptsSD.push({ s: 0, d: 0, r: 0 });
      ptsSD.push({ s: inset, d: 0, r: 0 });
    } else {
      ptsSD.push({ s: 0, d: 0, r: 0 });
    }
    ptsSD.push({ s: inset + taper, d: w, r: rCorner });
    ptsSD.push({ s: edgeLen - inset - taper, d: w, r: rCorner });
    if (inset > 1e-4) {
      ptsSD.push({ s: edgeLen - inset, d: 0, r: 0 });
      ptsSD.push({ s: edgeLen, d: 0, r: 0 });
    } else {
      ptsSD.push({ s: edgeLen, d: 0, r: 0 });
    }

    addBaseCrease(inset, edgeLen - inset);
    emitExtraFlapLines();
    return {
      elements: filletPolylineToElements(mapEdgeFrameSDToClockwiseXY(frame, ptsSD)),
      folds,
      cuts
    };
  }

  // 4. Tuck Lid + Hinged Tongue (+ Lock Slits & Thumb Notch)
  if (type === 'tuck_end') {
    const lidDepth = Math.max(5, evalRule(att.lidDepthRule ?? 'W - 0.75', localScope, 50));
    const tongueDepth = Math.max(4, evalRule(att.tongueDepthRule ?? 15, localScope, 15));
    const rTuck = Math.max(0, evalRule(att.tongueRadiusRule ?? 8, localScope, 8));
    const boardC = clamp(Math.max(0, evalRule(att.boardClearanceRule ?? 'board', localScope, 0.5)), 0, edgeLen * 0.2);
    const hasLockSlits = Boolean(att.hasLockSlits);
    const slitLen = clamp(Math.max(2, evalRule(att.slitLenRule ?? 8, localScope, 8)), 2, edgeLen * 0.42);
    const hasThumbNotch = Boolean(att.hasThumbNotch);
    const notchR = clamp(Math.max(2, evalRule(att.notchRadiusRule ?? 8, localScope, 8)), 2, edgeLen * 0.32);

    const ptsSD = [
      { s: 0, d: 0, r: 0 },
      { s: 0, d: lidDepth, r: 0 },
      { s: boardC, d: lidDepth, r: 0 },
      { s: boardC, d: lidDepth + tongueDepth, r: rTuck },
      { s: edgeLen - boardC, d: lidDepth + tongueDepth, r: rTuck },
      { s: edgeLen - boardC, d: lidDepth, r: 0 },
      { s: edgeLen, d: lidDepth, r: 0 },
      { s: edgeLen, d: 0, r: 0 }
    ];

    // Main lid crease (with optional semicircular thumb notch at center)
    if (att.hasCrease !== false) {
      if (hasThumbNotch && edgeLen > 2.6 * notchR) {
        const mid = 0.5 * edgeLen;
        addBaseCrease(0, mid - notchR);
        addBaseCrease(mid + notchR, edgeLen);

        // Semicircular thumb notch dipping into panel (d < 0)
        const [cx, cy] = edgeFramePointToXY(frame, mid, 0);
        const [sx, sy] = edgeFramePointToXY(frame, mid - notchR, 0);
        const [mx, my] = edgeFramePointToXY(frame, mid, -notchR);
        const aStart = (Math.atan2(sy - cy, sx - cx) * 180) / Math.PI;
        const aMid = (Math.atan2(my - cy, mx - cx) * 180) / Math.PI;
        let sweepHalf = aMid - aStart;
        while (sweepHalf <= -180) sweepHalf += 360;
        while (sweepHalf > 180) sweepHalf -= 360;
        const arcEls = arcCubics(cx, cy, notchR, aStart, aStart + 2 * sweepHalf, 2);
        cuts.push(buildPathCmds([sx, sy], arcEls, { close: false }));
      } else {
        addBaseCrease(0, edgeLen);
      }
    }

    // Tongue fold & optional tuck-lock slits
    if (hasLockSlits && slitLen > boardC + 0.5 && edgeLen > 2.3 * slitLen) {
      addCreaseSeg(slitLen, lidDepth, edgeLen - slitLen, lidDepth);
      const hookDrop = Math.min(2.0, lidDepth * 0.25);
      addCutPolylineSD([
        { s: boardC, d: lidDepth, r: 0 },
        { s: slitLen, d: lidDepth, r: 0.5 },
        { s: slitLen, d: lidDepth - hookDrop, r: 0 }
      ]);
      addCutPolylineSD([
        { s: edgeLen - boardC, d: lidDepth, r: 0 },
        { s: edgeLen - slitLen, d: lidDepth, r: 0.5 },
        { s: edgeLen - slitLen, d: lidDepth - hookDrop, r: 0 }
      ]);
    } else {
      addCreaseSeg(boardC, lidDepth, edgeLen - boardC, lidDepth);
    }
    emitExtraFlapLines();

    return {
      elements: filletPolylineToElements(mapEdgeFrameSDToClockwiseXY(frame, ptsSD)),
      folds,
      cuts
    };
  }

  // 5. Stepped Dust Flap (RTE / STE style)
  if (type === 'dust_stepped') {
    const h = Math.max(6, evalRule(att.heightRule ?? { mode: 'formula', expr: '0.5 * W + 7.5', maxExpr: '0.5 * L' }, localScope, 30));
    const step = clamp(Math.max(1, evalRule(att.stepRule ?? 6, localScope, 6)), 1, h * 0.58);
    const bevel = clamp(Math.max(0, evalRule(att.bevelRule ?? 3, localScope, 3)), 0, Math.min(edgeLen * 0.22, h - step - 1));
    const slopeAng = clamp(evalRule(att.slopeAngleRule ?? 77, localScope, 77), 35, 89.5);
    const rDust = Math.max(0, evalRule(att.cornerRadiusRule ?? 6, localScope, 6));
    const inset = clamp(Math.max(0, evalRule(att.insetRule ?? 0.3, localScope, 0.3)), 0, edgeLen * 0.2);
    const notch = clamp(Math.max(0, evalRule(att.notchRule ?? 3.5, localScope, 3.5)), 0, Math.min(edgeLen * 0.28, h * 0.45));
    const orient = att.orientation || 'right_inner'; // 'right_inner' | 'left_inner' | 'symmetric'

    const dyRem = Math.max(1, h - step - bevel);
    const dxSlope = Math.min(edgeLen * 0.3, dyRem / Math.tan(DEG(slopeAng)));
    const innerTopOff = Math.min(edgeLen * 0.32, notch + 1.0);

    let ptsSD = [];
    let creaseStart = inset;
    let creaseEnd = edgeLen;

    if (orient === 'symmetric') {
      const sStepL = inset + bevel + dxSlope;
      const sStepR = Math.max(sStepL + 1, edgeLen - inset - bevel - dxSlope);
      ptsSD = [
        { s: 0, d: 0, r: 0 },
        { s: inset, d: 0, r: 0 },
        { s: inset, d: step, r: 0 },
        { s: inset + bevel, d: step + bevel, r: 0 },
        { s: sStepL, d: h, r: rDust },
        { s: sStepR, d: h, r: rDust },
        { s: edgeLen - inset - bevel, d: step + bevel, r: 0 },
        { s: edgeLen - inset, d: step, r: 0 },
        { s: edgeLen - inset, d: 0, r: 0 },
        { s: edgeLen, d: 0, r: 0 }
      ];
      creaseStart = inset;
      creaseEnd = edgeLen - inset;
    } else {
      // Canonical: outer step on s=0 side, inner relief notch on s=edgeLen side
      const sTopOuter = Math.min(edgeLen * 0.48, inset + bevel + dxSlope);
      const sTopInner = Math.max(sTopOuter + 1, edgeLen - innerTopOff);
      const canonical = [
        { s: 0, d: 0, r: 0 },
        { s: inset, d: 0, r: 0 },
        { s: inset, d: step, r: 0 },
        { s: inset + bevel, d: step + bevel, r: 0 },
        { s: sTopOuter, d: h, r: rDust },
        { s: sTopInner, d: h, r: 1.0 },
        { s: edgeLen - notch, d: notch, r: 0.6 },
        { s: edgeLen, d: 0, r: 0 }
      ];
      if (orient === 'left_inner') {
        ptsSD = canonical
          .slice()
          .reverse()
          .map(p => ({ s: edgeLen - p.s, d: p.d, r: p.r }));
        creaseStart = 0;
        creaseEnd = edgeLen - inset;
      } else {
        ptsSD = canonical;
        creaseStart = inset;
        creaseEnd = edgeLen;
      }
    }

    addBaseCrease(creaseStart, creaseEnd);
    emitExtraFlapLines();
    return {
      elements: filletPolylineToElements(mapEdgeFrameSDToClockwiseXY(frame, ptsSD)),
      folds,
      cuts
    };
  }

  // 6. Tapered Dust Flap
  if (type === 'dust_tapered') {
    const h = Math.max(4, evalRule(att.heightRule ?? { mode: 'formula', expr: '0.5 * W', maxExpr: '0.5 * L' }, localScope, 25));
    const ang = clamp(Math.abs(evalRule(att.angleRule ?? 13, localScope, 13)), 0, 65);
    const notch = clamp(Math.max(0, evalRule(att.notchRule ?? 3.4, localScope, 3.4)), 0, Math.min(edgeLen * 0.28, h * 0.5));
    const inset = clamp(Math.max(0, evalRule(att.insetRule ?? 0.25, localScope, 0.25)), 0, edgeLen * 0.2);
    const rDust = Math.max(0, evalRule(att.cornerRadiusRule ?? 2, localScope, 2));
    const orient = att.orientation || 'right_inner';
    const dxTap = Math.min(edgeLen * 0.35, h * Math.tan(DEG(ang)));

    let ptsSD = [];
    if (orient === 'symmetric') {
      ptsSD = [
        { s: 0, d: 0, r: 0 },
        { s: inset, d: 0, r: 0 },
        { s: inset + dxTap, d: h, r: rDust },
        { s: Math.max(inset + dxTap + 1, edgeLen - inset - dxTap), d: h, r: rDust },
        { s: edgeLen - inset, d: 0, r: 0 },
        { s: edgeLen, d: 0, r: 0 }
      ];
      addBaseCrease(inset, edgeLen - inset);
    } else {
      const sTopOuter = Math.min(edgeLen * 0.48, inset + dxTap);
      const sTopInner = Math.max(sTopOuter + 1, edgeLen - (notch + 1));
      const canonical = [
        { s: 0, d: 0, r: 0 },
        { s: inset, d: 0, r: 0 },
        { s: sTopOuter, d: h, r: rDust },
        { s: sTopInner, d: h, r: rDust },
        { s: edgeLen - notch, d: notch, r: 0.55 },
        { s: edgeLen, d: 0, r: 0 }
      ];
      if (orient === 'left_inner') {
        ptsSD = canonical.slice().reverse().map(p => ({ s: edgeLen - p.s, d: p.d, r: p.r }));
        addBaseCrease(0, edgeLen - inset);
      } else {
        ptsSD = canonical;
        addBaseCrease(inset, edgeLen);
      }
    }
    emitExtraFlapLines();

    return {
      elements: filletPolylineToElements(mapEdgeFrameSDToClockwiseXY(frame, ptsSD)),
      folds,
      cuts
    };
  }

  // 7. Custom Line-by-Line Flap Builder ('custom')
  const ptsSD = solveCustomFlapSD(att, edgeLen, localScope);
  const startIn = clamp(Math.max(0, evalRule(att.startInset ?? 0, localScope, 0)), 0, edgeLen * 0.48);
  const endIn = att.mirror
    ? startIn
    : clamp(Math.max(0, evalRule(att.endInset ?? 0, localScope, 0)), 0, edgeLen * 0.48);
  addBaseCrease(startIn, edgeLen - endIn);
  emitExtraFlapLines();

  const cwPts = mapEdgeFrameSDToClockwiseXY(frame, ptsSD);
  return {
    elements: filletPolylineToElements(cwPts),
    folds,
    cuts
  };
}

function transformCmdsByFrame(cmds, toGlobal) {
  if (!Array.isArray(cmds)) return cmds;
  return cmds.map(cmd => {
    if (!Array.isArray(cmd) || cmd.length === 0) return cmd;
    const t = cmd[0];
    if (t === 'Z' || t === 'z') return ['Z'];
    const out = [t];
    for (let i = 1; i + 1 < cmd.length; i += 2) {
      const [gx, gy] = toGlobal(cmd[i], cmd[i + 1]);
      out.push(gx, gy);
    }
    return out;
  });
}

/**
 * Evaluate internal cutouts / slits / diagonal creases placed inside panels.
 * Automatically rotates along the target panel's local frame (origin, u, v).
 */
function buildPanelCutouts(cutouts, panelMap, scope) {
  const folds = [];
  const cuts = [];
  const hitCutouts = [];
  if (!Array.isArray(cutouts)) return { folds, cuts, hitCutouts };

  const pushHitCmds = (item, cmdsOrLine) => {
    if (!item?.id || !cmdsOrLine) return;
    let cmds = cmdsOrLine;
    if (Array.isArray(cmdsOrLine) && typeof cmdsOrLine[0] === 'number' && cmdsOrLine.length >= 4) {
      cmds = [['M', cmdsOrLine[0], cmdsOrLine[1]], ['L', cmdsOrLine[2], cmdsOrLine[3]]];
    }
    if (!Array.isArray(cmds) || cmds.length < 2) return;
    hitCutouts.push({
      id: item.id,
      panelId: item.panelId || '',
      name: item.name || item.shape || 'Cutout',
      layer: item.layer === 'fold' ? 'fold' : 'cut',
      cmds
    });
  };

  for (const item of cutouts) {
    if (!item || typeof item !== 'object' || item.enabled === false) continue;
    const panel = panelMap.get(item.panelId);
    if (!panel) continue;

    const origin = panel.origin || [
      ((panel.xL ?? 0) + (panel.xR ?? 0)) / 2,
      ((panel.yT ?? 0) + (panel.yB ?? 0)) / 2
    ];
    const u = panel.u || [1, 0];
    const v = panel.v || [0, 1];
    const pW = panel.w ?? Math.max(1, (panel.xR ?? 0) - (panel.xL ?? 0));
    const pH = panel.h ?? Math.max(1, (panel.yB ?? 0) - (panel.yT ?? 0));
    const bounds = panel.localBounds || {
      minX: -pW / 2,
      maxX: pW / 2,
      minY: -pH / 2,
      maxY: pH / 2
    };
    const toGlobal = (lx, ly) => [
      round3(origin[0] + lx * u[0] + ly * v[0]),
      round3(origin[1] + lx * u[1] + ly * v[1])
    ];

    const localScope = { ...scope, panelW: pW, panelH: pH };
    if (!evalCondition(item.enabledWhen, localScope)) continue;

    let baseLX = 0;
    if (item.anchorX === 'left') baseLX = bounds.minX;
    else if (item.anchorX === 'right') baseLX = bounds.maxX;

    let baseLY = 0;
    if (item.anchorY === 'top') baseLY = bounds.minY;
    else if (item.anchorY === 'bottom') baseLY = bounds.maxY;

    const cx = baseLX + evalRule(item.offsetXRule ?? 0, localScope, 0);
    const cy = baseLY + evalRule(item.offsetYRule ?? 0, localScope, 0);
    const shape = item.shape || 'circle';
    const isFold = item.layer === 'fold';

    const emitLocalPath = (ptsLocal, close = false, mirrorX = false) => {
      const emitOne = (pts) => {
        const globalPts = pts.map(p => {
          const [gx, gy] = toGlobal(p.x, p.y);
          const pt = { x: gx, y: gy, r: p.r || 0 };
          if (Array.isArray(p.inCubics) && p.inCubics.length > 0) {
            pt.inCubics = p.inCubics.map(c => {
              const [c1x, c1y] = toGlobal(c[0], c[1]);
              const [c2x, c2y] = toGlobal(c[2], c[3]);
              const [ex, ey] = toGlobal(c[4], c[5]);
              return [c1x, c1y, c2x, c2y, ex, ey];
            });
          }
          return pt;
        });
        if (globalPts.length < 2) return;
        const cmds = buildFilletedPathCmds(globalPts, close);
        if (cmds.length < 2) return;
        if (isFold) folds.push(cmds);
        else cuts.push(cmds);
        pushHitCmds(item, cmds);
      };
      emitOne(ptsLocal);
      if (mirrorX) {
        emitOne(ptsLocal.map(p => ({
          x: -p.x,
          y: p.y,
          r: p.r || 0,
          ...(Array.isArray(p.inCubics) ? {
            inCubics: p.inCubics.map(c => [-c[0], c[1], -c[2], c[3], -c[4], c[5]])
          } : {})
        })));
      }
    };

    const orientOffset = (along, depth, orient = 'down') => {
      if (orient === 'up') return [cx + along, cy - depth];
      if (orient === 'right') return [cx + depth, cy + along];
      if (orient === 'left') return [cx - depth, cy + along];
      return [cx + along, cy + depth];
    };

    if (shape === 'path') {
      const startR = Math.max(0, evalRule(item.startRadiusRule ?? 0, localScope, 0));
      const pts2D = solveCustomPath2D(item.segments || [], cx, cy, localScope, {
        axisBUp: false,
        startRadius: startR
      });
      emitLocalPath(
        pts2D.map(p => ({ x: p.a, y: p.b, r: p.r || 0, ...(p.inCubics ? { inCubics: p.inCubics } : {}) })),
        Boolean(item.close),
        Boolean(item.mirrorX)
      );
    } else if (shape === 'hook_tab') {
      const orient = item.orient || 'down';
      const w = Math.max(2, evalRule(item.widthRule ?? 20, localScope, 20));
      const dep = Math.max(2, evalRule(item.depthRule ?? 22, localScope, 22));
      const bev = clamp(Math.max(0, evalRule(item.bevelRule ?? 2, localScope, 2)), 0, Math.min(0.35 * w, 0.45 * dep));
      const r = Math.max(0, evalRule(item.radiusRule ?? 7.5, localScope, 7.5));
      const raw = bev > 0.05
        ? [[0, 0, 0], [bev, bev, 0], [bev, dep, r], [w - bev, dep, r], [w - bev, bev, 0], [w, 0, 0]]
        : [[0, 0, 0], [0, dep, r], [w, dep, r], [w, 0, 0]];
      const pts = raw.map(([a, d, rad]) => {
        const [px, py] = orientOffset(a, d, orient);
        return { x: px, y: py, r: rad };
      });
      emitLocalPath(pts, false, Boolean(item.mirrorX));
    } else if (shape === 'lock_slot') {
      const orient = item.orient || 'left';
      const span = Math.max(4, evalRule(item.spanRule ?? 25, localScope, 25));
      const dep = Math.max(0.5, evalRule(item.depthRule ?? 3, localScope, 3));
      const bev = clamp(Math.max(0, evalRule(item.bevelRule ?? 3, localScope, 3)), 0, 0.45 * span);
      const r = Math.max(0, evalRule(item.radiusRule ?? 2, localScope, 2));
      const raw = [[0, 0, 0], [bev, dep, r], [span - bev, dep, r], [span, 0, 0]];
      const pts = raw.map(([a, d, rad]) => {
        const [px, py] = orientOffset(a, d, orient);
        return { x: px, y: py, r: rad };
      });
      emitLocalPath(pts, false, Boolean(item.mirrorX));
    } else if (shape === 'u_cut') {
      const orient = item.orient || 'down';
      const w = Math.max(2, evalRule(item.widthRule ?? 22, localScope, 22));
      const dep = Math.max(1, evalRule(item.depthRule ?? 14, localScope, 14));
      const r = Math.max(0, evalRule(item.radiusRule ?? 11, localScope, 11));
      const raw = [[-0.5 * w, 0, 0], [-0.5 * w, dep, r], [0.5 * w, dep, r], [0.5 * w, 0, 0]];
      const pts = raw.map(([a, d, rad]) => {
        const [px, py] = orientOffset(a, d, orient);
        return { x: px, y: py, r: rad };
      });
      emitLocalPath(pts, false, Boolean(item.mirrorX));
    } else if (shape === 'line') {
      let dx = 0;
      let dy = 0;
      if (item.lineMode === 'delta') {
        dx = evalRule(item.dxRule ?? 20, localScope, 20);
        dy = evalRule(item.dyRule ?? 0, localScope, 0);
      } else {
        const len = evalRule(item.lengthRule ?? 25, localScope, 25);
        const ang = evalRule(item.angleRule ?? 0, localScope, 0);
        dx = len * Math.cos(DEG(ang));
        dy = len * Math.sin(DEG(ang));
      }
      const lx2 = cx + dx;
      const ly2 = cy + dy;
      const bulge = evalRule(item.bulgeRule ?? 0, localScope, 0);
      const segLen = Math.hypot(lx2 - cx, ly2 - cy) || 1;
      const lnx = -(ly2 - cy) / segLen;
      const lny = (lx2 - cx) / segLen;
      const curvedLocal = buildCurvedSegmentCmds(cx, cy, lx2, ly2, lnx, lny, bulge);
      if (isFold) {
        if (curvedLocal) {
          const gCmds = transformCmdsByFrame(curvedLocal, toGlobal);
          folds.push(gCmds);
          pushHitCmds(item, gCmds);
        } else {
          const [gx1, gy1] = toGlobal(cx, cy);
          const [gx2, gy2] = toGlobal(lx2, ly2);
          folds.push([gx1, gy1, gx2, gy2]);
          pushHitCmds(item, [gx1, gy1, gx2, gy2]);
        }
      } else {
        const localCmds = curvedLocal || buildPathCmds([cx, cy], [['L', [lx2, ly2]]], { close: false });
        const gCmds = transformCmdsByFrame(localCmds, toGlobal);
        cuts.push(gCmds);
        pushHitCmds(item, gCmds);
      }
    } else if (shape === 'circle') {
      const r = Math.max(0.5, evalRule(item.diameterRule ?? 16, localScope, 16) / 2);
      const els = [
        ...arcCubics(cx, cy, r, 0, 180, 2),
        ...arcCubics(cx, cy, r, 180, 360, 2)
      ];
      const cmds = transformCmdsByFrame(buildPathCmds([cx + r, cy], els, { close: true }), toGlobal);
      if (isFold) folds.push(cmds);
      else cuts.push(cmds);
      pushHitCmds(item, cmds);
    } else if (shape === 'stadium') {
      const sw = Math.max(1, evalRule(item.wRule ?? 60, localScope, 60));
      const sh = Math.max(1, evalRule(item.hRule ?? 18, localScope, 18));
      if (item.openTop && sw >= sh) {
        const r = sh / 2;
        const halfStraight = (sw - sh) / 2;
        const leftCx = cx - halfStraight;
        const rightCx = cx + halfStraight;
        const els = [
          ...arcCubics(leftCx, cy, r, 270, 90, 2),
          ['L', [rightCx, cy + r]],
          ...arcCubics(rightCx, cy, r, 90, -90, 2)
        ];
        const openCmds = transformCmdsByFrame(buildPathCmds([leftCx, cy - r], els, { close: false }), toGlobal);
        if (isFold) folds.push(openCmds);
        else cuts.push(openCmds);
        pushHitCmds(item, openCmds);
        if (item.topCrease && halfStraight > 0.1) {
          const [gx1, gy1] = toGlobal(leftCx, cy - r);
          const [gx2, gy2] = toGlobal(rightCx, cy - r);
          folds.push([gx1, gy1, gx2, gy2]);
        }
      } else {
        const cmds = transformCmdsByFrame(stadiumSlotCmds(cx, cy, sw, sh), toGlobal);
        if (isFold) folds.push(cmds);
        else cuts.push(cmds);
        pushHitCmds(item, cmds);
      }
    } else if (shape === 'polyline' && Array.isArray(item.points) && item.points.length >= 2) {
      const poly = item.points.map(pt => ({
        x: cx + evalRule(pt.xRule ?? pt.x ?? 0, localScope, 0),
        y: cy + evalRule(pt.yRule ?? pt.y ?? 0, localScope, 0),
        r: Math.max(0, evalRule(pt.rRule ?? pt.r ?? 0, localScope, 0))
      }));
      emitLocalPath(poly, Boolean(item.close), Boolean(item.mirrorX));
    } else if (shape === 'rect') {
      const rw = Math.max(2, evalRule(item.wRule ?? 40, localScope, 40));
      const rh = Math.max(2, evalRule(item.hRule ?? 30, localScope, 30));
      const rr = clamp(Math.max(0, evalRule(item.radiusRule ?? 3, localScope, 3)), 0, 0.48 * Math.min(rw, rh));
      const x0 = cx - rw / 2;
      const x1 = cx + rw / 2;
      const y0 = cy - rh / 2;
      const y1 = cy + rh / 2;
      const poly = [
        { x: cx, y: y0, r: 0 },
        { x: x1, y: y0, r: rr },
        { x: x1, y: y1, r: rr },
        { x: x0, y: y1, r: rr },
        { x: x0, y: y0, r: rr },
        { x: cx, y: y0, r: 0 }
      ];
      const els = filletPolylineToElements(poly);
      const cmds = transformCmdsByFrame(buildPathCmds([cx, y0], els, { close: true }), toGlobal);
      if (isFold) folds.push(cmds);
      else cuts.push(cmds);
      pushHitCmds(item, cmds);
    }
  }

  return { folds, cuts, hitCutouts };
}

/**
 * Resolve parameter defaults + runtime values + helper formula variables into a single numeric scope.
 */
export function buildEvaluationScope(blueprint = {}, rawValues = {}) {
  const scope = {
    L: 120,
    W: 80,
    H: 100,
    board: 0.5,
    bleed: 3
  };

  const params = Array.isArray(blueprint.params) ? blueprint.params : [];
  for (const p of params) {
    if (!p || !p.key) continue;
    const def = Number.isFinite(Number(p.def)) ? Number(p.def) : 0;
    const lo = Number.isFinite(Number(p.min)) ? Number(p.min) : -Infinity;
    const hi = Number.isFinite(Number(p.max)) ? Number(p.max) : Infinity;
    const raw = rawValues[p.key] !== undefined ? Number(rawValues[p.key]) : def;
    scope[p.key] = clamp(Number.isFinite(raw) ? raw : def, lo, hi);
  }

  const toNum = v => {
    if (typeof v === 'boolean') return v ? 1 : 0;
    if (v === 'true') return 1;
    if (v === 'false') return 0;
    return Number(v);
  };

  const features = Array.isArray(blueprint.features) ? blueprint.features : [];
  for (const f of features) {
    if (!f || !f.key) continue;
    const def = Number.isFinite(toNum(f.def)) ? toNum(f.def) : 0;
    const raw = rawValues[f.key] !== undefined ? toNum(rawValues[f.key]) : def;
    const lo = Number.isFinite(Number(f.min)) ? Number(f.min) : -Infinity;
    const hi = Number.isFinite(Number(f.max)) ? Number(f.max) : Infinity;
    scope[f.key] = clamp(Number.isFinite(raw) ? raw : def, lo, hi);
  }

  // Board thickness constant fallback if not explicitly in params
  if (rawValues.board !== undefined && Number.isFinite(Number(rawValues.board))) {
    scope.board = Math.max(0, Number(rawValues.board));
  } else if (blueprint.boardDefault !== undefined && scope.board === 0.5) {
    const bd = Number(blueprint.boardDefault);
    if (Number.isFinite(bd) && bd >= 0) scope.board = bd;
  }

  // Override L, W, H directly if passed in rawValues even when params list is minimal
  for (const k of ['L', 'W', 'H', 'bleed']) {
    if (rawValues[k] !== undefined && Number.isFinite(Number(rawValues[k]))) {
      scope[k] = Math.max(k === 'bleed' ? 0 : 1, Number(rawValues[k]));
    }
  }

  // Evaluate ordered helper variables
  const vars = Array.isArray(blueprint.variables) ? blueprint.variables : [];
  for (const vDef of vars) {
    if (!vDef || !vDef.key) continue;
    scope[vDef.key] = evalRule(vDef.rule, scope, 0);
  }

  return scope;
}

function computeCentroid(verts) {
  if (!verts || verts.length === 0) return [0, 0];
  let sx = 0;
  let sy = 0;
  for (const [x, y] of verts) {
    sx += x;
    sy += y;
  }
  return [sx / verts.length, sy / verts.length];
}

function computeLocalBounds(verts, origin, u, v) {
  let minX = Infinity;
  let maxX = -Infinity;
  let minY = Infinity;
  let maxY = -Infinity;
  for (const [px, py] of verts) {
    const dx = px - origin[0];
    const dy = py - origin[1];
    const lx = dx * u[0] + dy * u[1];
    const ly = dx * v[0] + dy * v[1];
    if (lx < minX) minX = lx;
    if (lx > maxX) maxX = lx;
    if (ly < minY) minY = ly;
    if (ly > maxY) maxY = ly;
  }
  if (!Number.isFinite(minX)) return { minX: 0, maxX: 0, minY: 0, maxY: 0 };
  return { minX, maxX, minY, maxY };
}

function computePolyBBox(verts) {
  let xL = Infinity;
  let xR = -Infinity;
  let yT = Infinity;
  let yB = -Infinity;
  for (const [x, y] of verts) {
    if (x < xL) xL = x;
    if (x > xR) xR = x;
    if (y < yT) yT = y;
    if (y > yB) yB = y;
  }
  return { xL, xR, yT, yB };
}

/**
 * Return ordered edge descriptors { key, label } for the tray base panel.
 */
export function getBaseEdgeSpecs(baseCfg = {}) {
  const sh = baseCfg?.shape;
  if (sh === 'polygon' || sh === 'hexagon' || sh === 'octagon') {
    const n = sh === 'hexagon' ? 6 : (sh === 'octagon' ? 8 : clamp(Math.round(Number(baseCfg.sides) || 6), 3, 12));
    return Array.from({ length: n }, (_, i) => ({
      key: `e${i}`,
      label: `Sisi ${i + 1}`
    }));
  }
  return [
    { key: 'top', label: 'Atas' },
    { key: 'right', label: 'Kanan' },
    { key: 'bottom', label: 'Bawah' },
    { key: 'left', label: 'Kiri' }
  ];
}

/**
 * Traverse all active panels in a blueprint (base/strip roots + recursive child panels).
 * Pure read-only helper shared between geometry evaluation, UI outliner, and codegen.
 */
export function walkBlueprintPanels(blueprint = {}) {
  const result = [];
  const topology = blueprint.topology === 'tray' ? 'tray' : 'strip';

  const walkChild = (node, parentId, edgeKey, depth, container) => {
    if (depth > 12 || !node || typeof node !== 'object' || node.enabled === false) return;
    const cid = node.id || (parentId === 'base' ? `wall_${edgeKey}` : `${parentId}_${edgeKey}`);
    let freeEdgeSpecs;
    if (node.shape === 'triangle') {
      freeEdgeSpecs = [
        { key: 'left', label: 'Kiri' },
        { key: 'right', label: 'Kanan' }
      ];
    } else if (node.shape === 'hexagon') {
      freeEdgeSpecs = Array.from({ length: 5 }, (_, idx) => ({ key: `e${idx}`, label: `Sisi ${idx + 1}` }));
    } else if (node.shape === 'octagon') {
      freeEdgeSpecs = Array.from({ length: 7 }, (_, idx) => ({ key: `e${idx}`, label: `Sisi ${idx + 1}` }));
    } else {
      freeEdgeSpecs = [
        { key: 'left', label: 'Kiri' },
        { key: 'outer', label: 'Luar' },
        { key: 'right', label: 'Kanan' }
      ];
    }
    result.push({
      id: cid,
      name: node.name || cid.toUpperCase(),
      role: 'child',
      parentId,
      attachEdgeKey: edgeKey,
      depth,
      node,
      parentChildrenContainer: container,
      freeEdgeSpecs
    });
    const children = node.children && typeof node.children === 'object' ? node.children : {};
    for (const spec of freeEdgeSpecs) {
      if (children[spec.key]) {
        walkChild(children[spec.key], cid, spec.key, depth + 1, children);
      }
    }
  };

  if (topology === 'tray') {
    const base = blueprint.base || {};
    const baseSpecs = getBaseEdgeSpecs(base);
    result.push({
      id: 'base',
      name: base.name || 'ALAS BAWAH',
      role: 'base',
      parentId: null,
      attachEdgeKey: null,
      depth: 0,
      node: base,
      parentChildrenContainer: null,
      freeEdgeSpecs: baseSpecs
    });
    const walls = blueprint.walls && typeof blueprint.walls === 'object' ? blueprint.walls : {};
    for (const spec of baseSpecs) {
      const child = walls[spec.key] || base.children?.[spec.key];
      const container = walls[spec.key] ? walls : (base.children?.[spec.key] ? base.children : walls);
      if (child) {
        walkChild(child, 'base', spec.key, 1, container);
      }
    }
  } else {
    const rawPanels = Array.isArray(blueprint.panels) && blueprint.panels.length > 0
      ? blueprint.panels
      : [];
    for (let i = 0; i < rawPanels.length; i++) {
      const p = rawPanels[i];
      if (!p || typeof p !== 'object') continue;
      const pid = p.id || `p${i + 1}`;
      const freeEdgeSpecs = [];
      if (i === 0) freeEdgeSpecs.push({ key: 'left', label: 'Kiri' });
      if (p.shape === 'hexagon') {
        freeEdgeSpecs.push({ key: 'top_l', label: 'Atas Kiri' });
        freeEdgeSpecs.push({ key: 'top_r', label: 'Atas Kanan' });
        freeEdgeSpecs.push({ key: 'bot_r', label: 'Bawah Kanan' });
        freeEdgeSpecs.push({ key: 'bot_l', label: 'Bawah Kiri' });
      } else if (p.shape === 'octagon') {
        freeEdgeSpecs.push({ key: 'top_l', label: 'Atas Kiri' });
        freeEdgeSpecs.push({ key: 'top', label: 'Atas' });
        freeEdgeSpecs.push({ key: 'top_r', label: 'Atas Kanan' });
        freeEdgeSpecs.push({ key: 'bot_r', label: 'Bawah Kanan' });
        freeEdgeSpecs.push({ key: 'bottom', label: 'Bawah' });
        freeEdgeSpecs.push({ key: 'bot_l', label: 'Bawah Kiri' });
      } else {
        if (p.shape !== 'triangle') freeEdgeSpecs.push({ key: 'top', label: 'Atas' });
        freeEdgeSpecs.push({ key: 'bottom', label: 'Bawah' });
      }
      if (i === rawPanels.length - 1) freeEdgeSpecs.push({ key: 'right', label: 'Kanan' });

      result.push({
        id: pid,
        name: p.name || `PANEL ${i + 1}`,
        role: 'strip',
        parentId: null,
        attachEdgeKey: null,
        depth: 0,
        node: p,
        parentChildrenContainer: null,
        freeEdgeSpecs
      });
      const children = p.children && typeof p.children === 'object' ? p.children : {};
      for (const spec of freeEdgeSpecs) {
        if (children[spec.key]) {
          walkChild(children[spec.key], pid, spec.key, 1, children);
        }
      }
    }
  }

  return result;
}

/**
 * Resolve tray base polygon vertices, CW edge frames, and local panelFrame for cutouts.
 */
function resolveBasePolygon(baseCfg = {}, scope = {}) {
  const shape = baseCfg.shape || 'rect';

  if (shape === 'polygon' || shape === 'hexagon' || shape === 'octagon') {
    const n = shape === 'hexagon' ? 6 : (shape === 'octagon' ? 8 : clamp(Math.round(Number(baseCfg.sides) || 6), 3, 12));
    const rotDeg = evalRule(baseCfg.rotationRule ?? 0, scope, 0);
    let R;
    if (baseCfg.sizeMode === 'radius') {
      R = Math.max(5, evalRule(baseCfg.radiusRule ?? '0.5 * L', scope, 60));
    } else {
      const sideLen = Math.max(6, evalRule(baseCfg.sideLenRule ?? 'L', scope, 80));
      R = sideLen / (2 * Math.sin(Math.PI / n));
    }
    const startAngle = -Math.PI / 2 - Math.PI / n + DEG(rotDeg);
    const rawVerts = [];
    for (let i = 0; i < n; i++) {
      const a = startAngle + (2 * Math.PI * i) / n;
      rawVerts.push([R * Math.cos(a), R * Math.sin(a)]);
    }
    const bbox = computePolyBBox(rawVerts);
    const verts = rawVerts.map(([x, y]) => [x - bbox.xL, y - bbox.yT]);
    const edges = [];
    for (let i = 0; i < n; i++) {
      const pA = verts[i];
      const pB = verts[(i + 1) % n];
      edges.push({
        key: `e${i}`,
        label: `Sisi ${i + 1}`,
        frame: makeEdgeFrame(pA[0], pA[1], pB[0], pB[1], { reverseS: false })
      });
    }
    const origin = computeCentroid(verts);
    const u = [Math.cos(DEG(rotDeg)), Math.sin(DEG(rotDeg))];
    const v = [-Math.sin(DEG(rotDeg)), Math.cos(DEG(rotDeg))];
    const localBounds = computeLocalBounds(verts, origin, u, v);
    return {
      vertices: verts,
      edges,
      centroid: origin,
      panelFrame: {
        origin,
        u,
        v,
        w: localBounds.maxX - localBounds.minX,
        h: localBounds.maxY - localBounds.minY,
        localBounds
      }
    };
  }

  if (shape === 'trapezoid') {
    const wBot = Math.max(8, evalRule(baseCfg.wRule ?? 'L', scope, scope.L || 120));
    const wTop = Math.max(4, evalRule(baseCfg.topWRule ?? '0.75 * L', scope, wBot * 0.75));
    const h = Math.max(8, evalRule(baseCfg.hRule ?? 'W', scope, scope.W || 80));
    const shift = evalRule(baseCfg.topShiftRule ?? 0, scope, 0);
    const halfDiff = (wBot - wTop) / 2;
    const rawVerts = [
      [halfDiff + shift, 0],
      [halfDiff + shift + wTop, 0],
      [wBot, h],
      [0, h]
    ];
    const bbox = computePolyBBox(rawVerts);
    const verts = rawVerts.map(([x, y]) => [x - bbox.xL, y - bbox.yT]);
    const [TL, TR, BR, BL] = verts;
    const edges = [
      { key: 'top', label: 'Atas', frame: makeEdgeFrame(TL[0], TL[1], TR[0], TR[1], { reverseS: false }) },
      { key: 'right', label: 'Kanan', frame: makeEdgeFrame(TR[0], TR[1], BR[0], BR[1], { reverseS: false }) },
      { key: 'bottom', label: 'Bawah', frame: makeEdgeFrame(BR[0], BR[1], BL[0], BL[1], { reverseS: true }) },
      { key: 'left', label: 'Kiri', frame: makeEdgeFrame(BL[0], BL[1], TL[0], TL[1], { reverseS: true }) }
    ];
    const origin = computeCentroid(verts);
    const u = [1, 0];
    const v = [0, 1];
    const localBounds = computeLocalBounds(verts, origin, u, v);
    return {
      vertices: verts,
      edges,
      centroid: origin,
      panelFrame: {
        origin,
        u,
        v,
        w: (wBot + wTop) / 2,
        h,
        localBounds
      }
    };
  }

  // Default: 'rect'
  const baseW = Math.max(8, evalRule(baseCfg.wRule ?? 'L', scope, scope.L || 120));
  const baseH = Math.max(8, evalRule(baseCfg.hRule ?? 'W', scope, scope.W || 80));
  const TL = [0, 0];
  const TR = [baseW, 0];
  const BR = [baseW, baseH];
  const BL = [0, baseH];
  const verts = [TL, TR, BR, BL];
  const edges = [
    { key: 'top', label: 'Atas', frame: makeEdgeFrame(TL[0], TL[1], TR[0], TR[1], { reverseS: false }) },
    { key: 'right', label: 'Kanan', frame: makeEdgeFrame(TR[0], TR[1], BR[0], BR[1], { reverseS: false }) },
    { key: 'bottom', label: 'Bawah', frame: makeEdgeFrame(BR[0], BR[1], BL[0], BL[1], { reverseS: true }) },
    { key: 'left', label: 'Kiri', frame: makeEdgeFrame(BL[0], BL[1], TL[0], TL[1], { reverseS: true }) }
  ];
  const origin = [baseW / 2, baseH / 2];
  return {
    vertices: verts,
    edges,
    centroid: origin,
    panelFrame: {
      origin,
      u: [1, 0],
      v: [0, 1],
      w: baseW,
      h: baseH,
      localBounds: {
        minX: -baseW / 2,
        maxX: baseW / 2,
        minY: -baseH / 2,
        maxY: baseH / 2
      }
    }
  };
}

/**
 * Resolve child panel polygon, CW free edge frames, and local panelFrame from parent EdgeFrame.
 */
function resolveChildPanelGeometry(childNode, parentFrame, scope, clampOpts = {}) {
  const parentEdgeLen = Math.max(1, parentFrame.len);
  const localScope = { ...scope, edgeLen: parentEdgeLen, parentEdgeLen };

  let inS = 0;
  let inE = 0;
  if (childNode.attachMode === 'width') {
    const reqW = clamp(
      Math.max(2, evalRule(childNode.attachWidthRule ?? parentEdgeLen, localScope, parentEdgeLen)),
      2,
      Math.max(parentEdgeLen * 4, 2000)
    );
    const align = childNode.attachAlign || 'center';
    if (align === 'start') {
      inS = 0;
      inE = parentEdgeLen - reqW;
    } else if (align === 'end') {
      inS = parentEdgeLen - reqW;
      inE = 0;
    } else {
      inS = (parentEdgeLen - reqW) / 2;
      inE = inS;
    }
  } else {
    // Negative inset widens child panel past parent edge (+board overhang); keep remaining span >= 2mm
    const maxOverhang = -Math.max(20, parentEdgeLen * 1.5);
    inS = clamp(evalRule(childNode.insetStartRule ?? 0, localScope, 0), maxOverhang, parentEdgeLen * 0.45);
    inE = clamp(evalRule(childNode.insetEndRule ?? 0, localScope, 0), maxOverhang, parentEdgeLen * 0.45);
  }

  let inA = parentFrame.reverseS ? inE : inS;
  let inB = parentFrame.reverseS ? inS : inE;

  // Prevent 180° collinear cut-backtracking spikes and physical corner overlap when an adjacent
  // parent edge at the shared corner hosts an active sibling wall/child panel.
  if (clampOpts.blockOverhangA && inA < 0) inA = 0;
  if (clampOpts.blockOverhangB && inB < 0) inB = 0;

  const P0 = [
    parentFrame.ax + parentFrame.ux * inA,
    parentFrame.ay + parentFrame.uy * inA
  ];
  const P3 = [
    parentFrame.bx - parentFrame.ux * inB,
    parentFrame.by - parentFrame.uy * inB
  ];
  const seamStartT = clamp(inA, 0, parentEdgeLen);
  const seamEndT = clamp(parentEdgeLen - inB, 0, parentEdgeLen);
  const seamP0 = [
    parentFrame.ax + parentFrame.ux * seamStartT,
    parentFrame.ay + parentFrame.uy * seamStartT
  ];
  const seamP3 = [
    parentFrame.ax + parentFrame.ux * seamEndT,
    parentFrame.ay + parentFrame.uy * seamEndT
  ];
  const baseLen = Math.max(2, Math.hypot(P3[0] - P0[0], P3[1] - P0[1]));
  const childScope = { ...localScope, baseLen };
  const shape = childNode.shape || 'rect';
  const defaultDepthFallback = shape === 'hexagon'
    ? baseLen * Math.sqrt(3)
    : (shape === 'octagon' ? baseLen * (1 + Math.SQRT2) : (scope.H || 50));
  const d = Math.max(3, evalRule(childNode.depthRule ?? 'H', childScope, defaultDepthFallback));

  let poly;
  let freeEdges;

  if (shape === 'hexagon') {
    const k = childNode.propMode === 'custom' ? d / (baseLen * Math.sqrt(3)) : 1;
    const dx = baseLen * 0.5;
    const dy = baseLen * Math.sqrt(3) * 0.5 * k;
    const V1 = [P0[0] - parentFrame.ux * dx + parentFrame.nx * dy, P0[1] - parentFrame.uy * dx + parentFrame.ny * dy];
    const V2 = [P0[0] + parentFrame.nx * (2 * dy), P0[1] + parentFrame.ny * (2 * dy)];
    const V3 = [P3[0] + parentFrame.nx * (2 * dy), P3[1] + parentFrame.ny * (2 * dy)];
    const V4 = [P3[0] + parentFrame.ux * dx + parentFrame.nx * dy, P3[1] + parentFrame.uy * dx + parentFrame.ny * dy];
    poly = [P0, V1, V2, V3, V4, P3];
    const ptsSeq = [P0, V1, V2, V3, V4, P3];
    freeEdges = [];
    for (let ei = 0; ei < 5; ei++) {
      const kIdx = parentFrame.reverseS ? 4 - ei : ei;
      freeEdges.push({
        key: `e${kIdx}`,
        frame: makeEdgeFrame(ptsSeq[ei][0], ptsSeq[ei][1], ptsSeq[ei + 1][0], ptsSeq[ei + 1][1], { reverseS: false })
      });
    }
  } else if (shape === 'octagon') {
    const k = childNode.propMode === 'custom' ? d / (baseLen * (1 + Math.SQRT2)) : 1;
    const c = baseLen * Math.SQRT1_2;
    const dy1 = c * k;
    const dy2 = baseLen * k;
    const totH = 2 * dy1 + dy2;
    const V1 = [P0[0] - parentFrame.ux * c + parentFrame.nx * dy1, P0[1] - parentFrame.uy * c + parentFrame.ny * dy1];
    const V2 = [P0[0] - parentFrame.ux * c + parentFrame.nx * (dy1 + dy2), P0[1] - parentFrame.uy * c + parentFrame.ny * (dy1 + dy2)];
    const V3 = [P0[0] + parentFrame.nx * totH, P0[1] + parentFrame.ny * totH];
    const V4 = [P3[0] + parentFrame.nx * totH, P3[1] + parentFrame.ny * totH];
    const V5 = [P3[0] + parentFrame.ux * c + parentFrame.nx * (dy1 + dy2), P3[1] + parentFrame.uy * c + parentFrame.ny * (dy1 + dy2)];
    const V6 = [P3[0] + parentFrame.ux * c + parentFrame.nx * dy1, P3[1] + parentFrame.uy * c + parentFrame.ny * dy1];
    poly = [P0, V1, V2, V3, V4, V5, V6, P3];
    const ptsSeq = [P0, V1, V2, V3, V4, V5, V6, P3];
    freeEdges = [];
    for (let ei = 0; ei < 7; ei++) {
      const kIdx = parentFrame.reverseS ? 6 - ei : ei;
      freeEdges.push({
        key: `e${kIdx}`,
        frame: makeEdgeFrame(ptsSeq[ei][0], ptsSeq[ei][1], ptsSeq[ei + 1][0], ptsSeq[ei + 1][1], { reverseS: false })
      });
    }
  } else if (shape === 'triangle') {
    const apexShift = evalRule(childNode.apexOffsetRule ?? 0, childScope, 0);
    const signedShift = (parentFrame.reverseS ? -1 : 1) * apexShift;
    const midBase = [(P0[0] + P3[0]) / 2, (P0[1] + P3[1]) / 2];
    const Apex = [
      midBase[0] + parentFrame.ux * signedShift + parentFrame.nx * d,
      midBase[1] + parentFrame.uy * signedShift + parentFrame.ny * d
    ];
    poly = [P0, Apex, P3];
    const edgeKeyFirst = parentFrame.reverseS ? 'right' : 'left';
    const edgeKeyLast = parentFrame.reverseS ? 'left' : 'right';
    freeEdges = [
      { key: edgeKeyFirst, frame: makeEdgeFrame(P0[0], P0[1], Apex[0], Apex[1], { reverseS: false }) },
      { key: edgeKeyLast, frame: makeEdgeFrame(Apex[0], Apex[1], P3[0], P3[1], { reverseS: false }) }
    ];
  } else {
    let flareA = 0;
    let flareB = 0;
    if (shape === 'trapezoid') {
      if (childNode.taperMode === 'angles') {
        const angL = clamp(evalRule(childNode.angleLeftRule ?? 0, childScope, 0), -75, 75);
        const angR = clamp(evalRule(childNode.angleRightRule ?? 0, childScope, 0), -75, 75);
        const fStart = d * Math.tan(DEG(angL));
        const fEnd = d * Math.tan(DEG(angR));
        flareA = parentFrame.reverseS ? fEnd : fStart;
        flareB = parentFrame.reverseS ? fStart : fEnd;
      } else {
        const outerW = Math.max(1, evalRule(childNode.outerWidthRule ?? baseLen, childScope, baseLen));
        const shift = evalRule(childNode.topShiftRule ?? 0, childScope, 0);
        const signedShift = (parentFrame.reverseS ? -1 : 1) * shift;
        const halfDiff = (outerW - baseLen) / 2;
        flareA = halfDiff - signedShift;
        flareB = halfDiff + signedShift;
      }
      const totalOuter = baseLen + flareA + flareB;
      if (totalOuter < 1) {
        const fix = (1 - totalOuter) / 2;
        flareA += fix;
        flareB += fix;
      }
    }

    const P1 = [
      P0[0] - parentFrame.ux * flareA + parentFrame.nx * d,
      P0[1] - parentFrame.uy * flareA + parentFrame.ny * d
    ];
    const P2 = [
      P3[0] + parentFrame.ux * flareB + parentFrame.nx * d,
      P3[1] + parentFrame.uy * flareB + parentFrame.ny * d
    ];
    poly = [P0, P1, P2, P3];
    const edgeKeyFirst = parentFrame.reverseS ? 'right' : 'left';
    const edgeKeyLast = parentFrame.reverseS ? 'left' : 'right';
    freeEdges = [
      { key: edgeKeyFirst, frame: makeEdgeFrame(P0[0], P0[1], P1[0], P1[1], { reverseS: false }) },
      { key: 'outer', frame: makeEdgeFrame(P1[0], P1[1], P2[0], P2[1], { reverseS: false }) },
      { key: edgeKeyLast, frame: makeEdgeFrame(P2[0], P2[1], P3[0], P3[1], { reverseS: false }) }
    ];
  }

  const centroid = computeCentroid(poly);
  const uPanel = parentFrame.reverseS
    ? [-parentFrame.ux, -parentFrame.uy]
    : [parentFrame.ux, parentFrame.uy];
  const vPanel = parentFrame.reverseS
    ? [parentFrame.nx, parentFrame.ny]
    : [-parentFrame.nx, -parentFrame.ny];
  const localBounds = computeLocalBounds(poly, centroid, uPanel, vPanel);

  return {
    inA,
    inB,
    P0,
    P3,
    seamP0,
    seamP3,
    poly,
    freeEdges,
    centroid,
    panelFrame: {
      origin: centroid,
      u: uPanel,
      v: vPanel,
      w: localBounds.maxX - localBounds.minX,
      h: localBounds.maxY - localBounds.minY,
      localBounds
    }
  };
}

/**
 * Evaluate a blueprint into a centered MAHAFOLD geometry descriptor output.
 * When options.includeHitMap is true, also returns `hitMap` (shifted panel & edge targets for interactive UI).
 */
export function evaluateBlueprint(blueprint = {}, values = {}, options = {}) {
  const scope = buildEvaluationScope(blueprint, values);
  const topology = blueprint.topology === 'tray' ? 'tray' : 'strip';

  const outerElements = [];
  let startPt = [0, 0];
  const folds = [];
  const cuts = [];
  const labels = [];
  const dims = [];
  const panelMap = new Map();
  const rawHitPanels = [];
  const rawHitEdges = [];
  const rawHitSeamFolds = [];
  const wantRigData = Boolean(options.includeRigData);
  const rawRigPanels = wantRigData ? [] : null;
  const rawRigFlaps = wantRigData ? [] : null;
  const panelFolds = blueprint.panelFolds && typeof blueprint.panelFolds === 'object' ? blueprint.panelFolds : {};

  const flattenElementsToPoly = (startX, startY, elements, endX, endY) => {
    const pts = [[round3(startX), round3(startY)]];
    const pushPt = (x, y) => {
      const rx = round3(x);
      const ry = round3(y);
      const prev = pts[pts.length - 1];
      if (!prev || Math.hypot(rx - prev[0], ry - prev[1]) > 0.01) {
        pts.push([rx, ry]);
      }
    };
    let cx = startX;
    let cy = startY;
    for (const el of elements || []) {
      if (!Array.isArray(el) || el.length < 2) continue;
      if (el[0] === 'L' && Array.isArray(el[1])) {
        pushPt(el[1][0], el[1][1]);
        cx = el[1][0];
        cy = el[1][1];
      } else if (el[0] === 'C' && Array.isArray(el[1]) && Array.isArray(el[2]) && Array.isArray(el[3])) {
        const [x1, y1] = el[1];
        const [x2, y2] = el[2];
        const [x3, y3] = el[3];
        const steps = 8;
        for (let s = 1; s <= steps; s++) {
          const t = s / steps;
          const u = 1 - t;
          const px = u * u * u * cx + 3 * u * u * t * x1 + 3 * u * t * t * x2 + t * t * t * x3;
          const py = u * u * u * cy + 3 * u * u * t * y1 + 3 * u * t * t * y2 + t * t * t * y3;
          pushPt(px, py);
        }
        cx = x3;
        cy = y3;
      }
    }
    if (Math.hypot(endX - pts[pts.length - 1][0], endY - pts[pts.length - 1][1]) > 0.05) {
      pushPt(endX, endY);
    }
    return pts;
  };

  const emitControlledSeamFold = (seamId, label, x1, y1, x2, y2) => {
    const cfg = panelFolds[seamId] && typeof panelFolds[seamId] === 'object' ? panelFolds[seamId] : {};
    const enabled = cfg.enabled !== false && evalCondition(cfg.enabledWhen, scope);
    const mode = cfg.mode === 'cut' ? 'cut' : 'fold';
    const dx = x2 - x1;
    const dy = y2 - y1;
    const seamLen = Math.hypot(dx, dy);
    if (seamLen < 0.2) return;

    const ux = dx / seamLen;
    const uy = dy / seamLen;
    const nx = -uy;
    const ny = ux;
    const seamScope = { ...scope, seamLen };
    const offset = evalRule(cfg.offsetRule ?? 0, seamScope, 0);
    const bulge = evalRule(cfg.bulgeRule ?? 0, seamScope, 0);
    const startIn = clamp(evalRule(cfg.startInsetRule ?? 0, seamScope, 0), -seamLen, seamLen * 0.49);
    const endIn = clamp(evalRule(cfg.endInsetRule ?? 0, seamScope, 0), -seamLen, seamLen * 0.49);

    const ax = round3(x1 + ux * startIn + nx * offset);
    const ay = round3(y1 + uy * startIn + ny * offset);
    const bx = round3(x2 - ux * endIn + nx * offset);
    const by = round3(y2 - uy * endIn + ny * offset);

    rawHitSeamFolds.push({
      id: seamId,
      label,
      enabled,
      mode,
      x1: ax,
      y1: ay,
      x2: bx,
      y2: by
    });

    if (enabled && Math.hypot(bx - ax, by - ay) >= 0.2) {
      const curved = buildCurvedSegmentCmds(ax, ay, bx, by, nx, ny, bulge);
      if (mode === 'cut') {
        cuts.push(curved || buildPathCmds([ax, ay], [['L', [bx, by]]], { close: false }));
      } else {
        folds.push(curved || [ax, ay, bx, by]);
      }
    }
  };

  const recordEdgeHit = (panelId, panelName, edgeKey, frame, att) => {
    rawHitEdges.push({
      panelId,
      panelName,
      edgeKey,
      side: edgeKey,
      type: att?.type || 'none',
      edgeLen: round3(frame.len),
      x1: round3(frame.ax),
      y1: round3(frame.ay),
      x2: round3(frame.bx),
      y2: round3(frame.by)
    });
  };

  const registerPanelEntry = (id, name, verts, panelFrame) => {
    const bbox = computePolyBBox(verts);
    panelMap.set(id, {
      id,
      name,
      ...bbox,
      ...panelFrame
    });
    rawHitPanels.push({
      id,
      name,
      ...bbox,
      polygon: verts.map(([x, y]) => [round3(x), round3(y)])
    });
  };

  const emitEdgeOrChildPanel = (frame, parentId, parentName, edgeKey, edgeAtt, childNode, depth = 0, clampOpts = {}) => {
    if (depth < 12 && childNode && typeof childNode === 'object' && childNode.enabled !== false) {
      const childId = childNode.id || (parentId === 'base' ? `wall_${edgeKey}` : `${parentId}_${edgeKey}`);
      const childName = childNode.name || childId.toUpperCase();
      const geom = resolveChildPanelGeometry(childNode, frame, scope, clampOpts);

      registerPanelEntry(childId, childName, geom.poly, geom.panelFrame);
      if (wantRigData) {
        rawRigPanels.push({
          id: childId,
          name: childName,
          parentId,
          attachEdgeKey: edgeKey,
          depth: depth + 1,
          hinge: [round3(geom.seamP0[0]), round3(geom.seamP0[1]), round3(geom.seamP3[0]), round3(geom.seamP3[1])],
          polygon: geom.poly.map(([x, y]) => [round3(x), round3(y)])
        });
      }
      labels.push({ x: round3(geom.centroid[0]), y: round3(geom.centroid[1]), t: childName });

      if (Math.abs(geom.inA) > 1e-4) {
        outerElements.push(['L', [round3(geom.P0[0]), round3(geom.P0[1])]]);
      } else if (outerElements.length > 0) {
        const lastEl = outerElements[outerElements.length - 1];
        const prevExit = lastEl[0] === 'C' ? lastEl[3] : lastEl[1];
        if (prevExit && Math.hypot(frame.ax - prevExit[0], frame.ay - prevExit[1]) > 1e-4) {
          outerElements.push(['L', [round3(frame.ax), round3(frame.ay)]]);
        }
      }

      const cEdges = childNode.edges && typeof childNode.edges === 'object' ? childNode.edges : {};
      const cChildren = childNode.children && typeof childNode.children === 'object' ? childNode.children : {};
      for (let feIdx = 0; feIdx < geom.freeEdges.length; feIdx++) {
        const fe = geom.freeEdges[feIdx];
        const prevFe = feIdx > 0 ? geom.freeEdges[feIdx - 1] : null;
        const nextFe = feIdx < geom.freeEdges.length - 1 ? geom.freeEdges[feIdx + 1] : null;
        const feClampOpts = {
          blockOverhangA: Boolean(prevFe && cChildren[prevFe.key] && cChildren[prevFe.key].enabled !== false),
          blockOverhangB: Boolean(nextFe && cChildren[nextFe.key] && cChildren[nextFe.key].enabled !== false)
        };
        emitEdgeOrChildPanel(
          fe.frame,
          childId,
          childName,
          fe.key,
          cEdges[fe.key] || { type: 'none' },
          cChildren[fe.key] || null,
          depth + 1,
          feClampOpts
        );
      }

      if (Math.abs(geom.inB) > 1e-4) {
        outerElements.push(['L', [round3(frame.bx), round3(frame.by)]]);
      }

      emitControlledSeamFold(
        `seam:${parentId}:${childId}`,
        `Lipat ${parentName} | ${childName}`,
        round3(geom.seamP0[0]),
        round3(geom.seamP0[1]),
        round3(geom.seamP3[0]),
        round3(geom.seamP3[1])
      );
      return;
    }

    const att = edgeAtt || { type: 'none' };
    const res = buildEdgeAttachment(att, frame, scope);
    outerElements.push(...res.elements);
    folds.push(...res.folds);
    cuts.push(...res.cuts);
    recordEdgeHit(parentId, parentName, edgeKey, frame, att);
    if (wantRigData && att && att.type && att.type !== 'none') {
      const poly = flattenElementsToPoly(frame.ax, frame.ay, res.elements, frame.bx, frame.by);
      if (poly.length >= 3) {
        const effAtt = resolveEdgeAttachment(att, { ...scope, edgeLen: Math.max(1, frame.len) }).att || att;
        rawRigFlaps.push({
          id: `flap:${parentId}:${edgeKey}`,
          parentId,
          edgeKey,
          label: `${parentName} · ${edgeKey.toUpperCase()}`,
          type: effAtt.type || att.type,
          hasCrease: effAtt.hasCrease !== false && res.folds.length > 0,
          foldCount: res.folds.length,
          hinge: [round3(frame.ax), round3(frame.ay), round3(frame.bx), round3(frame.by)],
          polygon: poly
        });
      }
    }
  };

  const edgeEntryPt = (frame, edgeAtt) => {
    const lScope = { ...scope, edgeLen: Math.max(1, frame.len) };
    const effAtt = resolveEdgeAttachment(edgeAtt, lScope).att;
    if (
      effAtt &&
      effAtt.type === 'custom' &&
      (effAtt.startD !== undefined ||
        effAtt.endD !== undefined ||
        effAtt.startS !== undefined ||
        effAtt.endS !== undefined)
    ) {
      const sD = evalRule(effAtt.startD ?? 0, lScope, 0);
      const eD = effAtt.mirror ? sD : evalRule(effAtt.endD ?? 0, lScope, 0);
      const sS = effAtt.startS !== undefined ? evalRule(effAtt.startS, lScope, 0) : 0;
      const eS = effAtt.mirror
        ? frame.len - sS
        : (effAtt.endS !== undefined ? evalRule(effAtt.endS, lScope, frame.len) : frame.len);
      return edgeFramePointToXY(frame, frame.reverseS ? eS : sS, frame.reverseS ? eD : sD);
    }
    return [round3(frame.ax), round3(frame.ay)];
  };

  const connectToEdgeEntry = (frame, edgeAtt) => {
    const entry = edgeEntryPt(frame, edgeAtt);
    const prevExit = outerElements.length > 0
      ? (outerElements[outerElements.length - 1][0] === 'C'
        ? outerElements[outerElements.length - 1][3]
        : outerElements[outerElements.length - 1][1])
      : startPt;
    if (Math.hypot(entry[0] - prevExit[0], entry[1] - prevExit[1]) > 1e-4) {
      outerElements.push(['L', entry]);
    }
  };

  if (topology === 'strip') {
    const rawPanels = Array.isArray(blueprint.panels) && blueprint.panels.length > 0
      ? blueprint.panels
      : [{ id: 'p1', name: 'PANEL A', wRule: 'L', edges: {} }];

    const defaultH = Math.max(5, evalRule(blueprint.stripHeightRule ?? 'H', scope, scope.H || 100));
    const resolved = [];
    let anyRotated = false;

    const lerpPt = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];

    for (let i = 0; i < rawPanels.length; i++) {
      const p = rawPanels[i];
      const pid = p.id || `p${i + 1}`;
      const pName = p.name || `PANEL ${i + 1}`;
      const wBot = Math.max(4, evalRule(p.wRule ?? 'L', scope, 80));
      const hasCustomH = p.hRule !== undefined && p.hRule !== '' && p.hRule !== null;
      const pH = hasCustomH ? Math.max(5, evalRule(p.hRule, scope, defaultH)) : defaultH;
      const topIn = clamp(evalRule(p.topInsetRule ?? 0, scope, 0), 0, pH * 0.4);
      const botIn = clamp(evalRule(p.bottomInsetRule ?? 0, scope, 0), 0, pH * 0.4);
      const shape = p.shape || 'rect';

      const baseBL = [0, pH];
      const baseBR = [wBot, pH];
      let baseTL;
      let baseTR;
      let localTL;
      let localTR;
      let localBL;
      let localBR;
      let localTopVerts = [];
      let localBotVerts = [];

      if (shape === 'hexagon') {
        const availH = Math.max(4, pH - topIn - botIn);
        const maxCh = availH * 0.45;
        const ch = clamp(evalRule(p.chamferRule ?? 0.25 * availH, { ...scope, baseLen: wBot }, availH * 0.25), Math.min(2, maxCh), maxCh);
        const apexShift = evalRule(p.apexOffsetRule ?? 0, { ...scope, baseLen: wBot }, 0);
        const apexTop = [clamp(wBot / 2 + apexShift, 1, wBot - 1), topIn];
        const apexBot = [clamp(wBot / 2 + apexShift, 1, wBot - 1), pH - botIn];
        localTL = [0, topIn + ch];
        localTR = [wBot, topIn + ch];
        localBR = [wBot, pH - botIn - ch];
        localBL = [0, pH - botIn - ch];
        baseTL = [0, 0];
        baseTR = [wBot, 0];
        localTopVerts = [localTL, apexTop, localTR];
        localBotVerts = [localBR, apexBot, localBL];
      } else if (shape === 'octagon') {
        const availH = Math.max(4, pH - topIn - botIn);
        const maxCh = Math.min(wBot * 0.42, availH * 0.45);
        const ch = clamp(evalRule(p.chamferRule ?? 0.2 * Math.min(wBot, availH), { ...scope, baseLen: wBot }, Math.min(wBot, availH) * 0.2), Math.min(2, maxCh), maxCh);
        localTL = [0, topIn + ch];
        localTR = [wBot, topIn + ch];
        localBR = [wBot, pH - botIn - ch];
        localBL = [0, pH - botIn - ch];
        const TL_t = [ch, topIn];
        const TR_t = [wBot - ch, topIn];
        const BR_b = [wBot - ch, pH - botIn];
        const BL_b = [ch, pH - botIn];
        baseTL = [0, 0];
        baseTR = [wBot, 0];
        localTopVerts = [localTL, TL_t, TR_t, localTR];
        localBotVerts = [localBR, BR_b, BL_b, localBL];
      } else if (shape === 'triangle') {
        const apexShift = evalRule(p.apexOffsetRule ?? 0, { ...scope, baseLen: wBot }, 0);
        const apex = [wBot / 2 + apexShift, topIn];
        baseTL = apex;
        baseTR = apex;
        localTL = apex;
        localTR = apex;
        localBL = [0, pH - botIn];
        localBR = [wBot, pH - botIn];
        localTopVerts = [apex];
        localBotVerts = [localBR, localBL];
      } else {
        let flareL = 0;
        let flareR = 0;
        if (shape === 'trapezoid') {
          const pScope = { ...scope, baseLen: wBot };
          if (p.taperMode === 'angles') {
            const angL = clamp(evalRule(p.angleLeftRule ?? 0, pScope, 0), -75, 75);
            const angR = clamp(evalRule(p.angleRightRule ?? 0, pScope, 0), -75, 75);
            flareL = pH * Math.tan(DEG(angL));
            flareR = pH * Math.tan(DEG(angR));
          } else {
            const outerW = Math.max(1, evalRule(p.outerWidthRule ?? wBot, pScope, wBot));
            const shift = evalRule(p.topShiftRule ?? 0, pScope, 0);
            const halfDiff = (outerW - wBot) / 2;
            flareL = halfDiff - shift;
            flareR = halfDiff + shift;
          }
          const totalTop = wBot + flareL + flareR;
          if (totalTop < 1) {
            const fix = (1 - totalTop) / 2;
            flareL += fix;
            flareR += fix;
          }
        }
        baseTL = [-flareL, 0];
        baseTR = [wBot + flareR, 0];
        const tBot = botIn / pH;
        const tTop = 1 - topIn / pH;
        localBL = lerpPt(baseBL, baseTL, tBot);
        localTL = lerpPt(baseBL, baseTL, tTop);
        localBR = lerpPt(baseBR, baseTR, tBot);
        localTR = lerpPt(baseBR, baseTR, tTop);
        localTopVerts = [localTL, localTR];
        localBotVerts = [localBR, localBL];
      }

      const seamInStart = baseBL;
      const seamInEnd = baseTL;
      const seamOutStart = baseBR;
      const seamOutEnd = baseTR;

      let rot = 0;
      let tx = 0;
      let ty = 0;
      if (i > 0) {
        const prev = resolved[i - 1];
        const pvx = prev.seamOutEnd[0] - prev.seamOutStart[0];
        const pvy = prev.seamOutEnd[1] - prev.seamOutStart[1];
        const cvx = seamInEnd[0] - seamInStart[0];
        const cvy = seamInEnd[1] - seamInStart[1];
        rot = Math.atan2(pvy, pvx) - Math.atan2(cvy, cvx);
        tx = prev.seamOutStart[0];
        ty = prev.seamOutStart[1];
      }

      if (Math.abs(rot) > 1e-5) anyRotated = true;
      const cosR = Math.cos(rot);
      const sinR = Math.sin(rot);
      const xform = pt => {
        const dx = pt[0] - seamInStart[0];
        const dy = pt[1] - seamInStart[1];
        return [tx + dx * cosR - dy * sinR, ty + dx * sinR + dy * cosR];
      };

      const topVerts = localTopVerts.map(xform);
      const botVerts = localBotVerts.map(xform);
      const TL = topVerts[0];
      const TR = topVerts[topVerts.length - 1];
      const BR = botVerts[0];
      const BL = botVerts[botVerts.length - 1];
      const gSeamOutStart = xform(seamOutStart);
      const gSeamOutEnd = xform(seamOutEnd);
      const poly = [...topVerts, ...botVerts];
      const topKeys = shape === 'hexagon'
        ? ['top_l', 'top_r']
        : (shape === 'octagon' ? ['top_l', 'top', 'top_r'] : (shape === 'triangle' ? [] : ['top']));
      const botKeys = shape === 'hexagon'
        ? ['bot_r', 'bot_l']
        : (shape === 'octagon' ? ['bot_r', 'bottom', 'bot_l'] : ['bottom']);
      const topSegs = topKeys.map((k, idx) => ({ key: k, a: topVerts[idx], b: topVerts[idx + 1] }));
      const botSegs = botKeys.map((k, idx) => ({ key: k, a: botVerts[idx], b: botVerts[idx + 1] }));
      const u = [cosR, sinR];
      const v = [-sinR, cosR];
      const origin = shape === 'rect'
        ? [(TL[0] + BR[0]) / 2, (TL[1] + BR[1]) / 2]
        : computeCentroid(poly);
      const localBounds = computeLocalBounds(poly, origin, u, v);

      const panelInfo = {
        id: pid,
        name: pName,
        shape,
        wBot,
        pH,
        TL,
        TR,
        BR,
        BL,
        topSegs,
        botSegs,
        seamOutStart: gSeamOutStart,
        seamOutEnd: gSeamOutEnd,
        edges: p.edges || {},
        children: p.children || {}
      };
      resolved.push(panelInfo);

      registerPanelEntry(pid, pName, poly, {
        origin,
        u,
        v,
        w: localBounds.maxX - localBounds.minX,
        h: localBounds.maxY - localBounds.minY,
        localBounds
      });
      if (wantRigData) {
        rawRigPanels.push({
          id: pid,
          name: pName,
          parentId: null,
          attachEdgeKey: null,
          depth: 0,
          isStrip: true,
          stripIndex: i,
          hinge: null,
          polygon: poly.map(([x, y]) => [round3(x), round3(y)])
        });
      }
      labels.push({ x: round3(origin[0]), y: round3(origin[1]), t: pName });

      if (Math.abs(rot) < 1e-5 && shape === 'rect') {
        dims.push({
          x1: BL[0],
          y1: -12,
          x2: BR[0],
          y2: -12,
          t: `${round3(wBot)}`,
          horiz: true
        });
      }
    }

    if (!anyRotated && resolved.every(r => r.shape === 'rect')) {
      dims.push({
        x1: -14,
        y1: 0,
        x2: -14,
        y2: defaultH,
        t: `H: ${round3(defaultH)}`,
        horiz: false
      });
    } else if (resolved.length > 0) {
      const r0 = resolved[0];
      dims.push({
        x1: r0.BL[0],
        y1: r0.BL[1] + 12,
        x2: r0.BR[0],
        y2: r0.BR[1] + 12,
        t: `${round3(r0.wBot)}`,
        horiz: true
      });
    }

    startPt = [round3(resolved[0].TL[0]), round3(resolved[0].TL[1])];

    // Top edges left -> right
    let startedTop = false;
    for (let i = 0; i < resolved.length; i++) {
      const r = resolved[i];
      if (r.topSegs.length > 0) {
        for (let sIdx = 0; sIdx < r.topSegs.length; sIdx++) {
          const seg = r.topSegs[sIdx];
          if (Math.hypot(seg.b[0] - seg.a[0], seg.b[1] - seg.a[1]) <= 0.2) continue;
          const topFrame = makeEdgeFrame(seg.a[0], seg.a[1], seg.b[0], seg.b[1], { reverseS: false });
          const att = r.edges[seg.key];
          if (!startedTop) {
            startPt = edgeEntryPt(topFrame, att);
            startedTop = true;
          } else {
            connectToEdgeEntry(topFrame, att);
          }
          emitEdgeOrChildPanel(topFrame, r.id, r.name, seg.key, att, r.children?.[seg.key], 0);
        }
      } else if (i > 0 && Math.hypot(r.TL[0] - resolved[i - 1].TR[0], r.TL[1] - resolved[i - 1].TR[1]) > 1e-4) {
        outerElements.push(['L', [round3(r.TL[0]), round3(r.TL[1])]]);
        startedTop = true;
      }
    }

    // Far-right outer edge
    {
      const last = resolved[resolved.length - 1];
      const rightFrame = makeEdgeFrame(last.TR[0], last.TR[1], last.BR[0], last.BR[1], { reverseS: false });
      connectToEdgeEntry(rightFrame, last.edges.right);
      emitEdgeOrChildPanel(rightFrame, last.id, last.name, 'right', last.edges.right, last.children?.right, 0);
    }

    // Bottom edges right -> left
    for (let i = resolved.length - 1; i >= 0; i--) {
      const r = resolved[i];
      for (const seg of r.botSegs) {
        if (Math.hypot(seg.b[0] - seg.a[0], seg.b[1] - seg.a[1]) <= 0.2) continue;
        const botFrame = makeEdgeFrame(seg.a[0], seg.a[1], seg.b[0], seg.b[1], { reverseS: true });
        const att = r.edges[seg.key];
        connectToEdgeEntry(botFrame, att);
        emitEdgeOrChildPanel(botFrame, r.id, r.name, seg.key, att, r.children?.[seg.key], 0);
      }
    }

    // Far-left outer edge
    {
      const first = resolved[0];
      const leftFrame = makeEdgeFrame(first.BL[0], first.BL[1], first.TL[0], first.TL[1], { reverseS: true });
      connectToEdgeEntry(leftFrame, first.edges.left);
      emitEdgeOrChildPanel(leftFrame, first.id, first.name, 'left', first.edges.left, first.children?.left, 0);
    }

    // Internal panel seam creases (controllable via blueprint.panelFolds)
    for (let i = 1; i < resolved.length; i++) {
      const prev = resolved[i - 1];
      const cur = resolved[i];
      const sdx = prev.seamOutEnd[0] - prev.seamOutStart[0];
      const sdy = prev.seamOutEnd[1] - prev.seamOutStart[1];
      const sLen = Math.hypot(sdx, sdy) || 1;
      const sux = sdx / sLen;
      const suy = sdy / sLen;
      const proj = pt => (pt[0] - prev.seamOutStart[0]) * sux + (pt[1] - prev.seamOutStart[1]) * suy;
      const tStart = Math.max(proj(prev.BR), proj(cur.BL));
      const tEnd = Math.min(proj(prev.TR), proj(cur.TL));
      if (tEnd - tStart >= 0.2) {
        emitControlledSeamFold(
          `seam:${prev.id}:${cur.id}`,
          `Lipat ${prev.name} | ${cur.name}`,
          round3(prev.seamOutStart[0] + sux * tEnd),
          round3(prev.seamOutStart[1] + suy * tEnd),
          round3(prev.seamOutStart[0] + sux * tStart),
          round3(prev.seamOutStart[1] + suy * tStart)
        );
      }
    }
  } else {
    // TRAY / POLYGON / RECURSIVE PANEL TREE TOPOLOGY
    const baseCfg = blueprint.base || {};
    const baseName = baseCfg.name || 'ALAS (BASE)';
    const baseRes = resolveBasePolygon(baseCfg, scope);

    registerPanelEntry('base', baseName, baseRes.vertices, baseRes.panelFrame);
    if (wantRigData) {
      rawRigPanels.push({
        id: 'base',
        name: baseName,
        parentId: null,
        attachEdgeKey: null,
        depth: 0,
        hinge: null,
        polygon: baseRes.vertices.map(([x, y]) => [round3(x), round3(y)])
      });
    }
    labels.push({ x: round3(baseRes.centroid[0]), y: round3(baseRes.centroid[1]), t: baseName });

    const baseBBox = computePolyBBox(baseRes.vertices);
    dims.push({
      x1: round3(baseBBox.xL),
      y1: round3(baseRes.centroid[1] - 10),
      x2: round3(baseBBox.xR),
      y2: round3(baseRes.centroid[1] - 10),
      t: `L: ${round3(baseBBox.xR - baseBBox.xL)}`,
      horiz: true
    });

    const walls = blueprint.walls || {};
    startPt = [round3(baseRes.vertices[0][0]), round3(baseRes.vertices[0][1])];

    for (let i = 0; i < baseRes.edges.length; i++) {
      const edgeSpec = baseRes.edges[i];
      const prevEdge = baseRes.edges[(i - 1 + baseRes.edges.length) % baseRes.edges.length];
      const nextEdge = baseRes.edges[(i + 1) % baseRes.edges.length];
      const wallChild = walls[edgeSpec.key] || baseCfg.children?.[edgeSpec.key] || null;
      const prevWall = walls[prevEdge.key] || baseCfg.children?.[prevEdge.key] || null;
      const nextWall = walls[nextEdge.key] || baseCfg.children?.[nextEdge.key] || null;
      const baseAtt = baseCfg.edges?.[edgeSpec.key] || { type: 'none' };
      if (!wallChild || wallChild.enabled === false) {
        if (i === 0) {
          startPt = edgeEntryPt(edgeSpec.frame, baseAtt);
        } else {
          connectToEdgeEntry(edgeSpec.frame, baseAtt);
        }
      }
      emitEdgeOrChildPanel(edgeSpec.frame, 'base', baseName, edgeSpec.key, baseAtt, wallChild, 0, {
        blockOverhangA: Boolean(prevWall && prevWall.enabled !== false),
        blockOverhangB: Boolean(nextWall && nextWall.enabled !== false)
      });
    }
  }

  // Internal cutouts & extra panel creases
  const cutoutGeom = buildPanelCutouts(blueprint.cutouts, panelMap, scope);
  folds.push(...cutoutGeom.folds);
  cuts.push(...cutoutGeom.cuts);

  const outerCmds = buildPathCmds(startPt, outerElements, { close: true });
  const rawBBox = computeCmdsBBox([outerCmds]);
  const ox = (rawBBox.minX + rawBBox.maxX) / 2;
  const oy = (rawBBox.minY + rawBBox.maxY) / 2;

  // Position top dimension callouts cleanly above actual top extent
  const adjustedDims = dims.map(d => {
    if (d.horiz && d.y1 === -12) {
      const yLine = rawBBox.minY - 12;
      return { ...d, y1: yLine, y2: yLine };
    }
    if (!d.horiz && d.x1 === -14) {
      const xLine = rawBBox.minX - 14;
      return { ...d, x1: xLine, x2: xLine };
    }
    return d;
  });

  const centered = centerGeometry({
    outlines: [outerCmds],
    folds,
    cuts,
    labels,
    dims: adjustedDims
  });

  if (options.includeHitMap) {
    centered.scope = scope;
    centered.hitMap = {
      panels: rawHitPanels.map(p => ({
        ...p,
        xL: round3(p.xL - ox),
        xR: round3(p.xR - ox),
        yT: round3(p.yT - oy),
        yB: round3(p.yB - oy),
        polygon: Array.isArray(p.polygon)
          ? p.polygon.map(([px, py]) => [round3(px - ox), round3(py - oy)])
          : undefined
      })),
      edges: rawHitEdges.map(e => ({
        ...e,
        x1: round3(e.x1 - ox),
        y1: round3(e.y1 - oy),
        x2: round3(e.x2 - ox),
        y2: round3(e.y2 - oy)
      })),
      seamFolds: rawHitSeamFolds.map(sf => ({
        ...sf,
        x1: round3(sf.x1 - ox),
        y1: round3(sf.y1 - oy),
        x2: round3(sf.x2 - ox),
        y2: round3(sf.y2 - oy)
      })),
      cutouts: (cutoutGeom.hitCutouts || []).map(hc => ({
        ...hc,
        cmds: hc.cmds.map(cmd => {
          if (!Array.isArray(cmd) || cmd.length === 0) return cmd;
          if (cmd[0] === 'Z' || cmd[0] === 'z') return ['Z'];
          const shifted = [cmd[0]];
          for (let i = 1; i + 1 < cmd.length; i += 2) {
            shifted.push(round3(cmd[i] - ox), round3(cmd[i + 1] - oy));
          }
          return shifted;
        })
      }))
    };
  }

  if (wantRigData) {
    const shiftPt = ([px, py]) => [round3(px - ox), round3(py - oy)];
    const shiftHinge = (h) => h ? [round3(h[0] - ox), round3(h[1] - oy), round3(h[2] - ox), round3(h[3] - oy)] : null;
    const rawRigSlits = [];
    for (const hc of (cutoutGeom.hitCutouts || [])) {
      if (!hc || hc.mode === 'fold' || !Array.isArray(hc.cmds) || hc.cmds.length < 2) continue;
      if (hc.cmds[0]?.[0] === 'M' && hc.cmds[1]?.[0] === 'L' && hc.cmds.length === 2) {
        rawRigSlits.push({
          id: hc.id,
          panelId: hc.panelId,
          label: hc.label || hc.id,
          x1: round3(hc.cmds[0][1] - ox),
          y1: round3(hc.cmds[0][2] - oy),
          x2: round3(hc.cmds[1][1] - ox),
          y2: round3(hc.cmds[1][2] - oy)
        });
      }
    }
    centered.rigData = {
      topology,
      scope,
      panels: rawRigPanels.map(p => ({
        ...p,
        hinge: shiftHinge(p.hinge),
        polygon: p.polygon.map(shiftPt)
      })),
      flaps: rawRigFlaps.map(f => ({
        ...f,
        hinge: shiftHinge(f.hinge),
        polygon: f.polygon.map(shiftPt)
      })),
      seams: rawHitSeamFolds.map(sf => ({
        ...sf,
        x1: round3(sf.x1 - ox),
        y1: round3(sf.y1 - oy),
        x2: round3(sf.x2 - ox),
        y2: round3(sf.y2 - oy)
      })),
      slits: rawRigSlits
    };
  }

  return centered;
}

export const STRESS_TEST_CASES = [
  { id: 'default', label: 'Ukuran Standar (Default)', values: null },
  { id: 'small', label: 'Kecil (60 × 45 × 55 mm)', values: { L: 60, W: 45, H: 55 } },
  { id: 'large', label: 'Besar (280 × 180 × 220 mm)', values: { L: 280, W: 180, H: 220 } },
  { id: 'flat', label: 'Pipih / Rendah (220 × 150 × 35 mm)', values: { L: 220, W: 150, H: 35 } },
  { id: 'tall', label: 'Tinggi / Ramping (85 × 65 × 230 mm)', values: { L: 85, W: 65, H: 230 } },
  { id: 'narrow', label: 'Lebar > Panjang (75 × 140 × 95 mm)', values: { L: 75, W: 140, H: 95 } }
];

/**
 * Return editable numeric dimension parameter definitions (excluding bleed),
 * falling back to standard L, W, H when minimal blueprints omit params.
 */
export function getEditableParamDefs(blueprint = {}) {
  const list = Array.isArray(blueprint.params)
    ? blueprint.params.filter(p => p && p.key && p.key !== 'bleed')
    : [];
  if (list.length > 0) return list;
  return [
    { key: 'L', label: 'Length (L)', unit: 'mm', def: 120, min: 10, max: 2000, step: 1, type: 'number' },
    { key: 'W', label: 'Width (W)', unit: 'mm', def: 80, min: 10, max: 2000, step: 1, type: 'number' },
    { key: 'H', label: 'Height (H)', unit: 'mm', def: 100, min: 10, max: 2000, step: 1, type: 'number' }
  ];
}

/**
 * Run geometry validation across stress-test cases to ensure non-degenerate, finite, closed paths.
 */
export function validateBlueprintGeometry(blueprint, customCases = null) {
  const results = [];
  let allOk = true;
  const activeCases = Array.isArray(customCases)
    ? customCases
    : (Array.isArray(blueprint?.stressCases) && blueprint.stressCases.length > 0
        ? blueprint.stressCases
        : STRESS_TEST_CASES);

  const allowedVars = new Set([
    'L', 'W', 'H', 'board', 'bleed', 'edgeLen', 'parentEdgeLen', 'baseLen', 'seamLen', 'panelW', 'panelH'
  ]);
  for (const p of blueprint.params || []) {
    if (p?.key) allowedVars.add(p.key);
  }
  for (const f of blueprint.features || []) {
    if (f?.key) allowedVars.add(f.key);
  }

  const formulaErrors = [];
  for (const v of blueprint.variables || []) {
    if (!v?.key) continue;
    const vr = validateRule(v.rule, allowedVars);
    if (!vr.ok) formulaErrors.push(`Variabel "${v.key}": ${vr.error}`);
    allowedVars.add(v.key);
  }

  for (const tc of activeCases) {
    const vals = tc.values || {};
    const issues = [...formulaErrors];
    let geom = null;
    try {
      geom = evaluateBlueprint(blueprint, vals, { includeHitMap: true });
      if (!Number.isFinite(geom.w) || !Number.isFinite(geom.h) || geom.w <= 1 || geom.h <= 1) {
        issues.push('Ukuran bentangan (w × h) tidak valid atau nol');
      }
      const out = geom.outlines?.[0];
      if (!Array.isArray(out) || out.length < 4 || out[out.length - 1]?.[0] !== 'Z') {
        issues.push('Garis potong luar belum tertutup rapat');
      } else {
        for (const cmd of out) {
          for (let i = 1; i < cmd.length; i++) {
            if (!Number.isFinite(cmd[i])) {
              issues.push('Terdapat koordinat NaN / Infinity pada garis luar');
              break;
            }
          }
        }
      }
    } catch (err) {
      issues.push(err.message || 'Gagal menghitung geometri');
    }

    const resolvedVals = {
      L: geom?.scope?.L ?? Number(vals.L ?? 120),
      W: geom?.scope?.W ?? Number(vals.W ?? 80),
      H: geom?.scope?.H ?? Number(vals.H ?? 100)
    };
    for (const p of blueprint.params || []) {
      if (!p?.key || p.key === 'bleed') continue;
      resolvedVals[p.key] = geom?.scope?.[p.key] ?? Number(vals[p.key] ?? p.def ?? 0);
    }
    const cRes = checkConstraintRules(resolvedVals, blueprint.constraints || []);
    const constraintErrors = cRes.errors.map(e => e.message);
    const constraintWarnings = cRes.warnings.map(w => w.message);

    const ok = issues.length === 0;
    if (!ok) allOk = false;
    results.push({
      id: tc.id,
      label: tc.label,
      values: resolvedVals,
      ok,
      issues,
      constraintsOk: constraintErrors.length === 0,
      constraintErrors,
      constraintWarnings,
      geom
    });
  }

  return { ok: allOk, formulaErrors, results };
}

/**
 * Built-in Starter Templates for Generator Studio
 */
export function createStarterBlueprint(templateId = 'rte_carton') {
  const baseParams = [
    { key: 'L', label: 'Length (L)', unit: 'mm', def: 120, min: 30, max: 2000, step: 1, type: 'number' },
    { key: 'W', label: 'Width (W)', unit: 'mm', def: 60, min: 20, max: 2000, step: 1, type: 'number' },
    { key: 'H', label: 'Height (H)', unit: 'mm', def: 160, min: 25, max: 2000, step: 1, type: 'number' },
    { key: 'bleed', label: 'Bleed', unit: 'mm', def: 3, min: 0, max: 20, step: 0.5, type: 'number' }
  ];

  if (templateId === 'custom_lines_demo') {
    return {
      schemaVersion: 1,
      id: 'custom_line_carton',
      label: 'Custom Line Carton',
      code: 'DL-CST-101',
      role: 'STUDIO / CUSTOM LINE',
      keywords: 'custom folding carton line studio tuck',
      bleedMode: 'offset',
      boardDefault: 0.5,
      icon: DEFAULT_STUDIO_ICON,
      params: baseParams,
      features: [],
      variables: [
        {
          key: 'dustH',
          label: 'Tinggi Kuping (Dust Flap)',
          rule: { mode: 'formula', expr: '0.5 * W + 6', minExpr: '10', maxExpr: '0.5 * L' }
        },
        {
          key: 'tongueT',
          label: 'Tinggi Lidah Kuncian',
          rule: {
            mode: 'tiers',
            param: 'L',
            tiers: [{ max: 95, expr: '13' }, { max: 160, expr: '16' }],
            elseExpr: '22',
            minExpr: '',
            maxExpr: ''
          }
        }
      ],
      topology: 'strip',
      stripHeightRule: { mode: 'formula', expr: 'H', minExpr: '', maxExpr: '' },
      panels: [
        {
          id: 'p1',
          name: 'DEPAN (A)',
          wRule: { mode: 'formula', expr: 'L', minExpr: '', maxExpr: '' },
          topInsetRule: { mode: 'fixed', value: 0 },
          bottomInsetRule: { mode: 'fixed', value: 0 },
          edges: {
            left: {
              type: 'custom',
              hasCrease: true,
              mirror: true,
              startInset: { mode: 'fixed', value: 0 },
              segments: [
                {
                  kind: 'angle',
                  angleRef: 'normal',
                  driveBy: 'out',
                  dirOut: 'out',
                  dirAlong: 'forward',
                  angle: { mode: 'fixed', value: 15 },
                  span: { mode: 'fixed', value: 15 },
                  radius: { mode: 'fixed', value: 2 }
                }
              ]
            },
            top: {
              type: 'custom',
              hasCrease: true,
              mirror: true,
              startInset: { mode: 'fixed', value: 0 },
              segments: [
                {
                  kind: 'dir',
                  dir: 'out',
                  length: { mode: 'formula', expr: 'W - board', minExpr: '10', maxExpr: '' },
                  radius: { mode: 'fixed', value: 0 }
                },
                {
                  kind: 'dir',
                  dir: 'forward',
                  length: { mode: 'formula', expr: 'board * 2', minExpr: '', maxExpr: '' },
                  radius: { mode: 'fixed', value: 0 }
                },
                {
                  kind: 'angle',
                  angleRef: 'normal',
                  driveBy: 'out',
                  dirOut: 'out',
                  dirAlong: 'forward',
                  angle: { mode: 'fixed', value: 8 },
                  span: { mode: 'formula', expr: 'tongueT', minExpr: '', maxExpr: '' },
                  radius: { mode: 'fixed', value: 7 }
                }
              ]
            },
            bottom: { type: 'none' },
            right: { type: 'none' }
          }
        },
        {
          id: 'p2',
          name: 'SAMPING KIRI (B)',
          wRule: { mode: 'formula', expr: 'W', minExpr: '', maxExpr: '' },
          topInsetRule: { mode: 'formula', expr: 'board', minExpr: '', maxExpr: '' },
          bottomInsetRule: { mode: 'formula', expr: 'board', minExpr: '', maxExpr: '' },
          edges: {
            top: {
              type: 'custom',
              hasCrease: true,
              mirror: true,
              startInset: { mode: 'fixed', value: 0.5 },
              segments: [
                {
                  kind: 'angle',
                  angleRef: 'normal',
                  driveBy: 'out',
                  dirOut: 'out',
                  dirAlong: 'forward',
                  angle: { mode: 'fixed', value: 14 },
                  span: { mode: 'formula', expr: 'dustH', minExpr: '', maxExpr: '' },
                  radius: { mode: 'fixed', value: 4 }
                }
              ]
            },
            bottom: {
              type: 'custom',
              hasCrease: true,
              mirror: true,
              startInset: { mode: 'fixed', value: 0.5 },
              segments: [
                {
                  kind: 'angle',
                  angleRef: 'normal',
                  driveBy: 'out',
                  dirOut: 'out',
                  dirAlong: 'forward',
                  angle: { mode: 'fixed', value: 14 },
                  span: { mode: 'formula', expr: 'dustH', minExpr: '', maxExpr: '' },
                  radius: { mode: 'fixed', value: 4 }
                }
              ]
            },
            left: { type: 'none' },
            right: { type: 'none' }
          }
        },
        {
          id: 'p3',
          name: 'BELAKANG (C)',
          wRule: { mode: 'formula', expr: 'L', minExpr: '', maxExpr: '' },
          topInsetRule: { mode: 'fixed', value: 0 },
          bottomInsetRule: { mode: 'fixed', value: 0 },
          edges: {
            top: { type: 'none' },
            bottom: {
              type: 'tuck_end',
              lidDepthRule: { mode: 'formula', expr: 'W - 0.75', minExpr: '10', maxExpr: '' },
              tongueDepthRule: { mode: 'formula', expr: 'tongueT', minExpr: '', maxExpr: '' },
              tongueRadiusRule: { mode: 'fixed', value: 8 },
              boardClearanceRule: { mode: 'formula', expr: 'board', minExpr: '', maxExpr: '' },
              hasLockSlits: true,
              slitLenRule: { mode: 'fixed', value: 8 },
              hasThumbNotch: false,
              notchRadiusRule: { mode: 'fixed', value: 8 }
            },
            left: { type: 'none' },
            right: { type: 'none' }
          }
        },
        {
          id: 'p4',
          name: 'SAMPING KANAN (D)',
          wRule: { mode: 'formula', expr: 'W - board', minExpr: '10', maxExpr: '' },
          topInsetRule: { mode: 'formula', expr: 'board', minExpr: '', maxExpr: '' },
          bottomInsetRule: { mode: 'formula', expr: 'board', minExpr: '', maxExpr: '' },
          edges: {
            top: {
              type: 'custom',
              hasCrease: true,
              mirror: true,
              startInset: { mode: 'fixed', value: 0.5 },
              segments: [
                {
                  kind: 'angle',
                  angleRef: 'normal',
                  driveBy: 'out',
                  dirOut: 'out',
                  dirAlong: 'forward',
                  angle: { mode: 'fixed', value: 14 },
                  span: { mode: 'formula', expr: 'dustH', minExpr: '', maxExpr: '' },
                  radius: { mode: 'fixed', value: 4 }
                }
              ]
            },
            bottom: {
              type: 'custom',
              hasCrease: true,
              mirror: true,
              startInset: { mode: 'fixed', value: 0.5 },
              segments: [
                {
                  kind: 'angle',
                  angleRef: 'normal',
                  driveBy: 'out',
                  dirOut: 'out',
                  dirAlong: 'forward',
                  angle: { mode: 'fixed', value: 14 },
                  span: { mode: 'formula', expr: 'dustH', minExpr: '', maxExpr: '' },
                  radius: { mode: 'fixed', value: 4 }
                }
              ]
            },
            left: { type: 'none' },
            right: { type: 'none' }
          }
        }
      ],
      cutouts: [
        {
          id: 'c1',
          name: 'Jendela Depan',
          panelId: 'p1',
          shape: 'rect',
          layer: 'cut',
          anchorX: 'center',
          offsetXRule: { mode: 'fixed', value: 0 },
          anchorY: 'center',
          offsetYRule: { mode: 'fixed', value: 0 },
          wRule: { mode: 'formula', expr: '0.55 * L', minExpr: '16', maxExpr: '' },
          hRule: { mode: 'formula', expr: '0.45 * H', minExpr: '16', maxExpr: '' },
          radiusRule: { mode: 'fixed', value: 5 }
        }
      ],
      constraints: [
        {
          type: 'ratio',
          num: 'L',
          den: 'W',
          min: 0.5,
          max: 6,
          severity: 'warn',
          message: 'Perbandingan Panjang (L) terhadap Lebar (W) di luar proporsi umum karton lipat.'
        }
      ]
    };
  }

  if (templateId === 'mailer_tray') {
    return {
      schemaVersion: 1,
      id: 'custom_tray_box',
      label: 'Custom Tray Carton',
      code: 'DL-TRY-102',
      role: 'STUDIO / TRAY',
      keywords: 'tray mailer cross folding carton',
      bleedMode: 'offset',
      boardDefault: 0.5,
      icon: DEFAULT_STUDIO_ICON,
      params: [
        { key: 'L', label: 'Length (L)', unit: 'mm', def: 180, min: 40, max: 2000, step: 1, type: 'number' },
        { key: 'W', label: 'Width (W)', unit: 'mm', def: 120, min: 40, max: 2000, step: 1, type: 'number' },
        { key: 'H', label: 'Height (H)', unit: 'mm', def: 50, min: 15, max: 2000, step: 1, type: 'number' },
        { key: 'bleed', label: 'Bleed', unit: 'mm', def: 3, min: 0, max: 20, step: 0.5, type: 'number' }
      ],
      features: [],
      variables: [
        {
          key: 'earW',
          label: 'Panjang Kuping Sudut',
          rule: { mode: 'formula', expr: '0.65 * H', minExpr: '12', maxExpr: '0.45 * W' }
        }
      ],
      topology: 'tray',
      base: {
        name: 'ALAS BAWAH',
        wRule: { mode: 'formula', expr: 'L', minExpr: '', maxExpr: '' },
        hRule: { mode: 'formula', expr: 'W', minExpr: '', maxExpr: '' },
        edges: {}
      },
      walls: {
        top: {
          enabled: true,
          name: 'BELAKANG',
          depthRule: { mode: 'formula', expr: 'H', minExpr: '', maxExpr: '' },
          insetStartRule: { mode: 'fixed', value: 0 },
          insetEndRule: { mode: 'fixed', value: 0 },
          edges: {
            left: { type: 'glue', widthRule: { mode: 'formula', expr: 'earW' }, angleRule: { mode: 'fixed', value: 12 }, cornerRadiusRule: { mode: 'fixed', value: 3 } },
            outer: {
              type: 'tuck_end',
              lidDepthRule: { mode: 'formula', expr: 'W - board' },
              tongueDepthRule: { mode: 'formula', expr: '0.6 * H', minExpr: '14', maxExpr: '35' },
              tongueRadiusRule: { mode: 'fixed', value: 8 },
              boardClearanceRule: { mode: 'formula', expr: 'board' },
              hasLockSlits: true,
              slitLenRule: { mode: 'fixed', value: 10 },
              hasThumbNotch: true,
              notchRadiusRule: { mode: 'fixed', value: 9 }
            },
            right: { type: 'glue', widthRule: { mode: 'formula', expr: 'earW' }, angleRule: { mode: 'fixed', value: 12 }, cornerRadiusRule: { mode: 'fixed', value: 3 } }
          }
        },
        bottom: {
          enabled: true,
          name: 'DEPAN',
          depthRule: { mode: 'formula', expr: 'H', minExpr: '', maxExpr: '' },
          insetStartRule: { mode: 'fixed', value: 0 },
          insetEndRule: { mode: 'fixed', value: 0 },
          edges: {
            left: { type: 'glue', widthRule: { mode: 'formula', expr: 'earW' }, angleRule: { mode: 'fixed', value: 12 }, cornerRadiusRule: { mode: 'fixed', value: 3 } },
            outer: { type: 'none' },
            right: { type: 'glue', widthRule: { mode: 'formula', expr: 'earW' }, angleRule: { mode: 'fixed', value: 12 }, cornerRadiusRule: { mode: 'fixed', value: 3 } }
          }
        },
        left: {
          enabled: true,
          name: 'KIRI',
          depthRule: { mode: 'formula', expr: 'H', minExpr: '', maxExpr: '' },
          insetStartRule: { mode: 'formula', expr: 'board' },
          insetEndRule: { mode: 'formula', expr: 'board' },
          edges: {
            left: { type: 'none' },
            outer: { type: 'rect_flap', heightRule: { mode: 'fixed', value: 16 }, taperAngleRule: { mode: 'fixed', value: 15 }, cornerRadiusRule: { mode: 'fixed', value: 2 } },
            right: { type: 'none' }
          }
        },
        right: {
          enabled: true,
          name: 'KANAN',
          depthRule: { mode: 'formula', expr: 'H', minExpr: '', maxExpr: '' },
          insetStartRule: { mode: 'formula', expr: 'board' },
          insetEndRule: { mode: 'formula', expr: 'board' },
          edges: {
            left: { type: 'none' },
            outer: { type: 'rect_flap', heightRule: { mode: 'fixed', value: 16 }, taperAngleRule: { mode: 'fixed', value: 15 }, cornerRadiusRule: { mode: 'fixed', value: 2 } },
            right: { type: 'none' }
          }
        }
      },
      cutouts: [],
      constraints: []
    };
  }

  if (templateId === 'tapered_strip') {
    return {
      schemaVersion: 1,
      id: 'tapered_frustum_box',
      label: 'Box Mengerucut (Trapesium)',
      code: 'DL-TPR-103',
      role: 'STUDIO / TAPERED',
      keywords: 'tapered frustum trapezoid cup sleeve carton',
      bleedMode: 'offset',
      boardDefault: 0.5,
      icon: DEFAULT_STUDIO_ICON,
      params: [
        { key: 'L', label: 'Length (L)', unit: 'mm', def: 120, min: 30, max: 2000, step: 1, type: 'number' },
        { key: 'W', label: 'Width (W)', unit: 'mm', def: 80, min: 20, max: 2000, step: 1, type: 'number' },
        { key: 'H', label: 'Height (H)', unit: 'mm', def: 140, min: 25, max: 2000, step: 1, type: 'number' },
        { key: 'bleed', label: 'Bleed', unit: 'mm', def: 3, min: 0, max: 20, step: 0.5, type: 'number' }
      ],
      features: [],
      variables: [],
      topology: 'strip',
      stripHeightRule: { mode: 'formula', expr: 'H', minExpr: '', maxExpr: '' },
      panels: [
        {
          id: 'p1',
          name: 'DEPAN',
          shape: 'trapezoid',
          taperMode: 'outer_width',
          wRule: normalizeRule('L'),
          outerWidthRule: normalizeRule('0.72 * L'),
          topShiftRule: normalizeRule(0),
          topInsetRule: normalizeRule(0),
          bottomInsetRule: normalizeRule(0),
          edges: {
            left: { type: 'glue', widthRule: normalizeRule(14), angleRule: normalizeRule(15), cornerRadiusRule: normalizeRule(2) },
            top: {
              type: 'tuck_end',
              lidDepthRule: normalizeRule('0.72 * W - 0.75'),
              tongueDepthRule: normalizeRule(15),
              tongueRadiusRule: normalizeRule(6),
              boardClearanceRule: normalizeRule('board'),
              hasLockSlits: true,
              slitLenRule: normalizeRule(7),
              hasThumbNotch: false,
              notchRadiusRule: normalizeRule(8)
            },
            bottom: { type: 'none' },
            right: { type: 'none' }
          }
        },
        {
          id: 'p2',
          name: 'KIRI',
          shape: 'trapezoid',
          taperMode: 'outer_width',
          wRule: normalizeRule('W'),
          outerWidthRule: normalizeRule('0.72 * W'),
          topShiftRule: normalizeRule(0),
          topInsetRule: normalizeRule('board'),
          bottomInsetRule: normalizeRule('board'),
          edges: {
            top: { type: 'dust_tapered', orientation: 'left_inner', heightRule: { mode: 'formula', expr: '0.4 * W', minExpr: '10', maxExpr: '0.5 * L' }, angleRule: normalizeRule(14), notchRule: normalizeRule(3), insetRule: normalizeRule(0.3), cornerRadiusRule: normalizeRule(2) },
            bottom: { type: 'none' },
            left: { type: 'none' },
            right: { type: 'none' }
          }
        },
        {
          id: 'p3',
          name: 'BELAKANG',
          shape: 'trapezoid',
          taperMode: 'outer_width',
          wRule: normalizeRule('L'),
          outerWidthRule: normalizeRule('0.72 * L'),
          topShiftRule: normalizeRule(0),
          topInsetRule: normalizeRule(0),
          bottomInsetRule: normalizeRule(0),
          edges: {
            top: { type: 'none' },
            bottom: { type: 'rect_flap', heightRule: normalizeRule('0.55 * W'), taperAngleRule: normalizeRule(10), cornerRadiusRule: normalizeRule(2) },
            left: { type: 'none' },
            right: { type: 'none' }
          }
        },
        {
          id: 'p4',
          name: 'KANAN',
          shape: 'trapezoid',
          taperMode: 'outer_width',
          wRule: normalizeRule('W - board'),
          outerWidthRule: normalizeRule('0.72 * W - board'),
          topShiftRule: normalizeRule(0),
          topInsetRule: normalizeRule('board'),
          bottomInsetRule: normalizeRule('board'),
          edges: {
            top: { type: 'dust_tapered', orientation: 'right_inner', heightRule: { mode: 'formula', expr: '0.4 * W', minExpr: '10', maxExpr: '0.5 * L' }, angleRule: normalizeRule(14), notchRule: normalizeRule(3), insetRule: normalizeRule(0.3), cornerRadiusRule: normalizeRule(2) },
            bottom: { type: 'none' },
            left: { type: 'none' },
            right: { type: 'none' }
          }
        }
      ],
      cutouts: [],
      constraints: []
    };
  }

  if (templateId === 'pyramid_tray') {
    return {
      schemaVersion: 1,
      id: 'pyramid_gift_box',
      label: 'Box Limas (Segi-4)',
      code: 'DL-PYR-104',
      role: 'STUDIO / PYRAMID',
      keywords: 'pyramid limas triangle gift box tray',
      bleedMode: 'offset',
      boardDefault: 0.5,
      icon: DEFAULT_STUDIO_ICON,
      params: [
        { key: 'L', label: 'Length (L)', unit: 'mm', def: 100, min: 30, max: 2000, step: 1, type: 'number' },
        { key: 'W', label: 'Width (W)', unit: 'mm', def: 100, min: 30, max: 2000, step: 1, type: 'number' },
        { key: 'H', label: 'Height (H)', unit: 'mm', def: 110, min: 20, max: 2000, step: 1, type: 'number' },
        { key: 'bleed', label: 'Bleed', unit: 'mm', def: 3, min: 0, max: 20, step: 0.5, type: 'number' }
      ],
      features: [],
      variables: [],
      topology: 'tray',
      base: {
        name: 'ALAS LIMAS',
        shape: 'rect',
        wRule: normalizeRule('L'),
        hRule: normalizeRule('W'),
        edges: {}
      },
      walls: {
        top: {
          enabled: true,
          name: 'SISI BELAKANG',
          shape: 'triangle',
          depthRule: { mode: 'formula', expr: 'hypot(H, 0.5 * W)', minExpr: '', maxExpr: '' },
          insetStartRule: normalizeRule(0),
          insetEndRule: normalizeRule(0),
          apexOffsetRule: normalizeRule(0),
          edges: {
            left: { type: 'glue', widthRule: normalizeRule(12), angleRule: normalizeRule(18), cornerRadiusRule: normalizeRule(2) },
            right: { type: 'none' }
          }
        },
        right: {
          enabled: true,
          name: 'SISI KANAN',
          shape: 'triangle',
          depthRule: { mode: 'formula', expr: 'hypot(H, 0.5 * L)', minExpr: '', maxExpr: '' },
          insetStartRule: normalizeRule(0),
          insetEndRule: normalizeRule(0),
          apexOffsetRule: normalizeRule(0),
          edges: {
            left: { type: 'glue', widthRule: normalizeRule(12), angleRule: normalizeRule(18), cornerRadiusRule: normalizeRule(2) },
            right: { type: 'none' }
          }
        },
        bottom: {
          enabled: true,
          name: 'SISI DEPAN',
          shape: 'triangle',
          depthRule: { mode: 'formula', expr: 'hypot(H, 0.5 * W)', minExpr: '', maxExpr: '' },
          insetStartRule: normalizeRule(0),
          insetEndRule: normalizeRule(0),
          apexOffsetRule: normalizeRule(0),
          edges: {
            left: { type: 'glue', widthRule: normalizeRule(12), angleRule: normalizeRule(18), cornerRadiusRule: normalizeRule(2) },
            right: { type: 'none' }
          }
        },
        left: {
          enabled: true,
          name: 'SISI KIRI',
          shape: 'triangle',
          depthRule: { mode: 'formula', expr: 'hypot(H, 0.5 * L)', minExpr: '', maxExpr: '' },
          insetStartRule: normalizeRule(0),
          insetEndRule: normalizeRule(0),
          apexOffsetRule: normalizeRule(0),
          edges: {
            left: { type: 'glue', widthRule: normalizeRule(12), angleRule: normalizeRule(18), cornerRadiusRule: normalizeRule(2) },
            right: { type: 'none' }
          }
        }
      },
      cutouts: [],
      constraints: []
    };
  }

  if (templateId === 'blank_strip') {
    return {
      schemaVersion: 1,
      id: 'new_carton_box',
      label: 'New Folding Carton',
      code: 'DL-NEW-001',
      role: 'STUDIO / CARTON',
      keywords: 'custom carton box',
      bleedMode: 'offset',
      boardDefault: 0.5,
      icon: DEFAULT_STUDIO_ICON,
      params: baseParams,
      features: [],
      variables: [],
      topology: 'strip',
      stripHeightRule: { mode: 'formula', expr: 'H', minExpr: '', maxExpr: '' },
      panels: [
        { id: 'p1', name: 'PANEL 1', wRule: normalizeRule('L'), topInsetRule: normalizeRule(0), bottomInsetRule: normalizeRule(0), edges: { left: { type: 'glue', widthRule: normalizeRule(15), angleRule: normalizeRule(15), cornerRadiusRule: normalizeRule(0) }, top: { type: 'none' }, bottom: { type: 'none' }, right: { type: 'none' } } },
        { id: 'p2', name: 'PANEL 2', wRule: normalizeRule('W'), topInsetRule: normalizeRule(0), bottomInsetRule: normalizeRule(0), edges: { top: { type: 'none' }, bottom: { type: 'none' }, left: { type: 'none' }, right: { type: 'none' } } },
        { id: 'p3', name: 'PANEL 3', wRule: normalizeRule('L'), topInsetRule: normalizeRule(0), bottomInsetRule: normalizeRule(0), edges: { top: { type: 'none' }, bottom: { type: 'none' }, left: { type: 'none' }, right: { type: 'none' } } },
        { id: 'p4', name: 'PANEL 4', wRule: normalizeRule('W - board'), topInsetRule: normalizeRule(0), bottomInsetRule: normalizeRule(0), edges: { top: { type: 'none' }, bottom: { type: 'none' }, left: { type: 'none' }, right: { type: 'none' } } }
      ],
      cutouts: [],
      constraints: []
    };
  }

  // Default: 'rte_carton' (Reverse Tuck End Folding Carton)
  return {
    schemaVersion: 1,
    id: 'studio_rte_carton',
    label: 'Studio RTE Carton',
    code: 'DL-STU-001',
    role: 'ECMA A20 / STUDIO RTE',
    keywords: 'rte reverse tuck end folding carton cosmetics retail',
    bleedMode: 'offset',
    boardDefault: 0.5,
    icon: DEFAULT_STUDIO_ICON,
    params: baseParams,
    features: [],
    variables: [
      {
        key: 'tongueT',
        label: 'Tinggi Lidah Tutup (T)',
        rule: {
          mode: 'tiers',
          param: 'L',
          tiers: [{ max: 95, expr: '13' }, { max: 150, expr: '16' }],
          elseExpr: '22',
          minExpr: '',
          maxExpr: ''
        }
      },
      {
        key: 'dustH',
        label: 'Tinggi Dust Flap',
        rule: { mode: 'formula', expr: '0.5 * W + 7.5', minExpr: '10', maxExpr: '0.5 * L' }
      }
    ],
    topology: 'strip',
    stripHeightRule: { mode: 'formula', expr: 'H', minExpr: '', maxExpr: '' },
    panels: [
      {
        id: 'p1',
        name: 'BELAKANG (A)',
        wRule: normalizeRule('L'),
        topInsetRule: normalizeRule(0),
        bottomInsetRule: normalizeRule('board'),
        edges: {
          left: {
            type: 'glue',
            widthRule: { mode: 'tiers', param: 'L', tiers: [{ max: 70, expr: '13' }, { max: 199, expr: '16' }], elseExpr: '25', minExpr: '', maxExpr: '' },
            angleRule: normalizeRule(15),
            cornerRadiusRule: normalizeRule(0)
          },
          top: {
            type: 'tuck_end',
            lidDepthRule: normalizeRule('W - 0.75'),
            tongueDepthRule: normalizeRule('tongueT'),
            tongueRadiusRule: normalizeRule(8),
            boardClearanceRule: normalizeRule('board'),
            hasLockSlits: true,
            slitLenRule: normalizeRule(8),
            hasThumbNotch: true,
            notchRadiusRule: normalizeRule(8)
          },
          bottom: { type: 'none' },
          right: { type: 'none' }
        }
      },
      {
        id: 'p2',
        name: 'SAMPING KIRI (B)',
        wRule: normalizeRule('W'),
        topInsetRule: normalizeRule('board'),
        bottomInsetRule: normalizeRule('board'),
        edges: {
          top: {
            type: 'dust_stepped',
            orientation: 'left_inner',
            heightRule: normalizeRule('dustH'),
            stepRule: normalizeRule(6),
            bevelRule: normalizeRule(3),
            slopeAngleRule: normalizeRule(77),
            cornerRadiusRule: normalizeRule(6),
            insetRule: normalizeRule(0.3),
            notchRule: normalizeRule(3.5)
          },
          bottom: {
            type: 'dust_stepped',
            orientation: 'right_inner',
            heightRule: normalizeRule('dustH'),
            stepRule: normalizeRule(6),
            bevelRule: normalizeRule(3),
            slopeAngleRule: normalizeRule(77),
            cornerRadiusRule: normalizeRule(6),
            insetRule: normalizeRule(0.3),
            notchRule: normalizeRule(3.5)
          },
          left: { type: 'none' },
          right: { type: 'none' }
        }
      },
      {
        id: 'p3',
        name: 'DEPAN (C)',
        wRule: normalizeRule('L'),
        topInsetRule: normalizeRule('board'),
        bottomInsetRule: normalizeRule(0),
        edges: {
          top: { type: 'none' },
          bottom: {
            type: 'tuck_end',
            lidDepthRule: normalizeRule('W - 0.75'),
            tongueDepthRule: normalizeRule('tongueT'),
            tongueRadiusRule: normalizeRule(8),
            boardClearanceRule: normalizeRule('board'),
            hasLockSlits: true,
            slitLenRule: normalizeRule(8),
            hasThumbNotch: false,
            notchRadiusRule: normalizeRule(8)
          },
          left: { type: 'none' },
          right: { type: 'none' }
        }
      },
      {
        id: 'p4',
        name: 'SAMPING KANAN (D)',
        wRule: normalizeRule('W - board'),
        topInsetRule: normalizeRule('board'),
        bottomInsetRule: normalizeRule('board'),
        edges: {
          top: {
            type: 'dust_stepped',
            orientation: 'left_inner',
            heightRule: normalizeRule('dustH'),
            stepRule: normalizeRule(6),
            bevelRule: normalizeRule(3),
            slopeAngleRule: normalizeRule(77),
            cornerRadiusRule: normalizeRule(6),
            insetRule: normalizeRule(0.3),
            notchRule: normalizeRule(3.5)
          },
          bottom: {
            type: 'dust_stepped',
            orientation: 'left_inner',
            heightRule: normalizeRule('dustH'),
            stepRule: normalizeRule(6),
            bevelRule: normalizeRule(3),
            slopeAngleRule: normalizeRule(77),
            cornerRadiusRule: normalizeRule(6),
            insetRule: normalizeRule(0.3),
            notchRule: normalizeRule(3.5)
          },
          left: { type: 'none' },
          right: { type: 'none' }
        }
      }
    ],
    cutouts: [],
    constraints: [
      {
        id: 'rte-min-w',
        terms: { W: 1 },
        op: '>=',
        rhs: 20,
        severity: 'warn',
        message: 'Lebar (W) di bawah 20 mm cukup sempit terhadap kedalaman lidah kuncian.'
      }
    ]
  };
}

function ruleToExpr(rule, fallback = 0) {
  if (typeof rule === 'number' && Number.isFinite(rule)) return String(rule);
  if (typeof rule === 'string') return rule.trim() || String(fallback);
  if (rule && typeof rule === 'object') {
    if (rule.mode === 'fixed') return String(Number(rule.value ?? fallback) || 0);
    if (rule.mode === 'formula') {
      let expr = String(rule.expr ?? fallback).trim() || String(fallback);
      const minE = String(rule.minExpr ?? '').trim();
      const maxE = String(rule.maxExpr ?? '').trim();
      if (minE) expr = `max(${minE}, ${expr})`;
      if (maxE) expr = `min(${maxE}, ${expr})`;
      return expr;
    }
  }
  return String(fallback);
}

/**
 * Convert an edge extraFold preset (`hook_tab`, `lock_slot`, `u_cut`) into an editable custom `path`.
 */
export function convertExtraFoldPresetToPath(ef = {}) {
  const kind = ef.kind;
  const base = {
    kind: 'path',
    layer: ef.layer || 'cut',
    mirror: Boolean(ef.mirror),
    close: false,
    ...(ef.enabledWhen ? { enabledWhen: ef.enabledWhen } : {})
  };

  if (kind === 'hook_tab') {
    const outDir = ef.pointDir === 'out' ? 'out' : 'in';
    const retDir = outDir === 'out' ? 'in' : 'out';
    const wE = ruleToExpr(ef.widthRule, 20);
    const dE = ruleToExpr(ef.depthRule, 22);
    const bE = ruleToExpr(ef.bevelRule, 2);
    const rRule = normalizeRule(ef.radiusRule ?? 7.5);
    const bevVal = Number(bE);
    const segments = Number.isFinite(bevVal) && bevVal <= 0.05
      ? [
          { kind: 'dir', dir: outDir, length: normalizeRule(ef.depthRule ?? 22), radius: rRule },
          { kind: 'dir', dir: 'forward', length: normalizeRule(ef.widthRule ?? 20), radius: rRule },
          { kind: 'dir', dir: retDir, length: normalizeRule(ef.depthRule ?? 22), radius: { mode: 'fixed', value: 0 } }
        ]
      : [
          {
            kind: 'delta',
            ds: normalizeRule(ef.bevelRule ?? 2),
            dd: outDir === 'out' ? normalizeRule(ef.bevelRule ?? 2) : normalizeRule(`-(${bE})`),
            radius: { mode: 'fixed', value: 0 }
          },
          { kind: 'dir', dir: outDir, length: normalizeRule(`max(0.5, (${dE}) - (${bE}))`), radius: rRule },
          { kind: 'dir', dir: 'forward', length: normalizeRule(`max(1, (${wE}) - 2 * (${bE}))`), radius: rRule },
          { kind: 'dir', dir: retDir, length: normalizeRule(`max(0.5, (${dE}) - (${bE}))`), radius: { mode: 'fixed', value: 0 } },
          {
            kind: 'delta',
            ds: normalizeRule(ef.bevelRule ?? 2),
            dd: outDir === 'out' ? normalizeRule(`-(${bE})`) : normalizeRule(ef.bevelRule ?? 2),
            radius: { mode: 'fixed', value: 0 }
          }
        ];
    return {
      ...base,
      startSRule: normalizeRule(ef.sRule ?? 15),
      startDRule: normalizeRule(ef.dRule ?? 30),
      segments
    };
  }

  if (kind === 'lock_slot') {
    const isFwd = ef.bulgeDir === 'forward';
    const spE = ruleToExpr(ef.spanRule, 25);
    const depE = ruleToExpr(ef.depthRule, 3);
    const bevE = ruleToExpr(ef.bevelRule, 3);
    const rRule = normalizeRule(ef.radiusRule ?? 2);
    return {
      ...base,
      startSRule: normalizeRule(ef.sRule ?? 18),
      startDRule: normalizeRule(ef.dRule ?? 15),
      segments: [
        {
          kind: 'delta',
          ds: normalizeRule(isFwd ? depE : `-(${depE})`),
          dd: normalizeRule(ef.bevelRule ?? 3),
          radius: rRule
        },
        {
          kind: 'dir',
          dir: 'out',
          length: normalizeRule(`max(0.5, (${spE}) - 2 * (${bevE}))`),
          radius: rRule
        },
        {
          kind: 'delta',
          ds: normalizeRule(isFwd ? `-(${depE})` : depE),
          dd: normalizeRule(ef.bevelRule ?? 3),
          radius: { mode: 'fixed', value: 0 }
        }
      ]
    };
  }

  if (kind === 'u_cut') {
    const outDir = ef.pointDir === 'out' ? 'out' : 'in';
    const retDir = outDir === 'out' ? 'in' : 'out';
    const sE = ruleToExpr(ef.sRule, '0.5 * edgeLen');
    const wE = ruleToExpr(ef.widthRule, 22);
    const rRule = normalizeRule(ef.radiusRule ?? 11);
    return {
      ...base,
      startSRule: normalizeRule(`(${sE}) - 0.5 * (${wE})`),
      startDRule: normalizeRule(ef.dRule ?? 20),
      segments: [
        { kind: 'dir', dir: outDir, length: normalizeRule(ef.depthRule ?? 14), radius: rRule },
        { kind: 'dir', dir: 'forward', length: normalizeRule(ef.widthRule ?? 22), radius: rRule },
        { kind: 'dir', dir: retDir, length: normalizeRule(ef.depthRule ?? 14), radius: { mode: 'fixed', value: 0 } }
      ]
    };
  }

  return ef;
}

/**
 * Convert a panel cutout preset (`hook_tab`, `lock_slot`, `u_cut`) into an editable custom `path`.
 */
export function convertCutoutPresetToPath(item = {}) {
  const shape = item.shape;
  const orient = item.orient || (shape === 'lock_slot' ? 'left' : 'down');
  const mapDelta = (dAlongExpr, dDepthExpr, radiusRule) => {
    let dsExpr = '0';
    let ddExpr = '0';
    if (orient === 'down') {
      dsExpr = dAlongExpr;
      ddExpr = dDepthExpr;
    } else if (orient === 'up') {
      dsExpr = dAlongExpr;
      ddExpr = `-(${dDepthExpr})`;
    } else if (orient === 'right') {
      dsExpr = dDepthExpr;
      ddExpr = dAlongExpr;
    } else {
      dsExpr = `-(${dDepthExpr})`;
      ddExpr = dAlongExpr;
    }
    return {
      kind: 'delta',
      ds: normalizeRule(dsExpr),
      dd: normalizeRule(ddExpr),
      radius: radiusRule
    };
  };

  let segments = null;
  let offsetXRule = item.offsetXRule ?? 0;
  let offsetYRule = item.offsetYRule ?? 0;

  if (shape === 'hook_tab') {
    const wE = ruleToExpr(item.widthRule, 20);
    const dE = ruleToExpr(item.depthRule, 22);
    const bE = ruleToExpr(item.bevelRule, 2);
    const rRule = normalizeRule(item.radiusRule ?? 7.5);
    const bevVal = Number(bE);
    segments = Number.isFinite(bevVal) && bevVal <= 0.05
      ? [
          mapDelta('0', dE, rRule),
          mapDelta(wE, '0', rRule),
          mapDelta('0', `-(${dE})`, { mode: 'fixed', value: 0 })
        ]
      : [
          mapDelta(bE, bE, { mode: 'fixed', value: 0 }),
          mapDelta('0', `max(0.5, (${dE}) - (${bE}))`, rRule),
          mapDelta(`max(1, (${wE}) - 2 * (${bE}))`, '0', rRule),
          mapDelta('0', `-(max(0.5, (${dE}) - (${bE})))`, { mode: 'fixed', value: 0 }),
          mapDelta(bE, `-(${bE})`, { mode: 'fixed', value: 0 })
        ];
  } else if (shape === 'lock_slot') {
    const spE = ruleToExpr(item.spanRule, 25);
    const depE = ruleToExpr(item.depthRule, 3);
    const bevE = ruleToExpr(item.bevelRule, 3);
    const rRule = normalizeRule(item.radiusRule ?? 2);
    segments = [
      mapDelta(bevE, depE, rRule),
      mapDelta(`max(0.5, (${spE}) - 2 * (${bevE}))`, '0', rRule),
      mapDelta(bevE, `-(${depE})`, { mode: 'fixed', value: 0 })
    ];
  } else if (shape === 'u_cut') {
    const wE = ruleToExpr(item.widthRule, 22);
    const dE = ruleToExpr(item.depthRule, 14);
    const rRule = normalizeRule(item.radiusRule ?? 11);
    const oxE = ruleToExpr(offsetXRule, 0);
    const oyE = ruleToExpr(offsetYRule, 0);
    if (orient === 'down' || orient === 'up') {
      offsetXRule = normalizeRule(`(${oxE}) - 0.5 * (${wE})`);
    } else {
      offsetYRule = normalizeRule(`(${oyE}) - 0.5 * (${wE})`);
    }
    segments = [
      mapDelta('0', dE, rRule),
      mapDelta(wE, '0', rRule),
      mapDelta('0', `-(${dE})`, { mode: 'fixed', value: 0 })
    ];
  }

  if (!segments) return item;
  return {
    id: item.id,
    name: item.name,
    panelId: item.panelId,
    shape: 'path',
    layer: item.layer || 'cut',
    anchorX: item.anchorX || 'center',
    offsetXRule: normalizeRule(offsetXRule),
    anchorY: item.anchorY || 'center',
    offsetYRule: normalizeRule(offsetYRule),
    close: false,
    mirrorX: Boolean(item.mirrorX),
    startRadiusRule: { mode: 'fixed', value: 0 },
    segments,
    ...(item.enabledWhen ? { enabledWhen: item.enabledWhen } : {})
  };
}
