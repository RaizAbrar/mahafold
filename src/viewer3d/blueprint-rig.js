/**
 * Stage 1 Auto-Rig Adapter: STUDIO_BLUEPRINT -> rig-builder.js Kinematic Hinge Tree
 *
 * Uses `evaluateBlueprint(blueprint, values, { includeRigData: true })` as the
 * single source of truth for panel outlines, flap polygons, hinge segments, and slits.
 *
 * Features:
 * - Flips Y (`[x, y] -> [x, -y]`) from SVG Y-down to 3D sheet Y-up/back.
 * - Splices `hasCrease === false` rigid custom edges (e.g. inward anchor lock tabs)
 *   directly into the parent panel outline so notches/tabs are true 3D cutouts.
 * - Auto-layers coplanar folded flaps with clean `zOffset` increments, fold stages,
 *   and `allowTouch` pairs to eliminate Z-fighting and false clash alerts.
 * - Attaches open slit cut-lines (`node.slits`) onto host panel nodes.
 */

import { evaluateBlueprint } from '../studio/blueprint.js';

function flipY(pt) {
  return [pt[0], -pt[1]];
}

function flipHinge(h) {
  if (!h || h.length < 4) return null;
  return [[h[0], -h[1]], [h[2], -h[3]]];
}

function dist2D(a, b) {
  return Math.hypot(a[0] - b[0], a[1] - b[1]);
}

function polygonAreaAbs(poly) {
  if (!Array.isArray(poly) || poly.length < 3) return 0;
  let sum = 0;
  for (let i = 0; i < poly.length; i++) {
    const a = poly[i];
    const b = poly[(i + 1) % poly.length];
    sum += a[0] * b[1] - b[0] * a[1];
  }
  return Math.abs(sum) * 0.5;
}

function polyCentroid2D(pts) {
  let sx = 0;
  let sy = 0;
  for (const [x, y] of pts) {
    sx += x;
    sy += y;
  }
  return [sx / Math.max(1, pts.length), sy / Math.max(1, pts.length)];
}

function hasNonFinite(poly) {
  if (!Array.isArray(poly)) return true;
  for (const pt of poly) {
    if (!Array.isArray(pt) || !Number.isFinite(pt[0]) || !Number.isFinite(pt[1])) {
      return true;
    }
  }
  return false;
}

/**
 * Splice a non-creased flap's profiled path into its parent panel's outline
 * by replacing the matching straight hinge edge `[a, b]` with the flap's interior vertices.
 */
function spliceRigidEdgeIntoParentOutline(parentOutline, hinge, flapOutline) {
  if (!Array.isArray(parentOutline) || parentOutline.length < 3) return false;
  if (!hinge || !Array.isArray(flapOutline) || flapOutline.length < 3) return false;

  const [ha, hb] = hinge;
  const tol = 0.75;
  const n = parentOutline.length;

  for (let i = 0; i < n; i++) {
    const va = parentOutline[i];
    const vb = parentOutline[(i + 1) % n];

    const forwardMatch = dist2D(va, ha) <= tol && dist2D(vb, hb) <= tol;
    const reverseMatch = dist2D(va, hb) <= tol && dist2D(vb, ha) <= tol;
    if (!forwardMatch && !reverseMatch) continue;

    // flapOutline starts near ha and ends near hb
    let innerPts = flapOutline.slice(1, -1);
    if (innerPts.length === 0) return false;

    // Ensure orientation goes from va -> vb
    const flapStartsAtHa = dist2D(flapOutline[0], ha) <= dist2D(flapOutline[0], hb);
    const shouldReverse = (forwardMatch && !flapStartsAtHa) || (reverseMatch && flapStartsAtHa);
    if (shouldReverse) innerPts = innerPts.slice().reverse();

    // Insert innerPts right after index i
    parentOutline.splice(i + 1, 0, ...innerPts);
    return true;
  }
  return false;
}

function defaultPanelStage(depth) {
  if (depth <= 1) return [0.0, 0.45];
  if (depth === 2) return [0.45, 0.78];
  return [0.68, 0.96];
}

function defaultFlapStage(parentDepth) {
  if (parentDepth <= 0) return [0.05, 0.45];
  if (parentDepth === 1) return [0.22, 0.58];
  return [0.58, 0.92];
}

function pickStripRootId(panels, requestedRootId) {
  if (requestedRootId && panels.some(p => p.id === requestedRootId)) {
    return requestedRootId;
  }
  let best = panels[0];
  let bestArea = -1;
  for (const p of panels) {
    const a = polygonAreaAbs(p.polygon);
    if (a > bestArea) {
      bestArea = a;
      best = p;
    }
  }
  return best ? best.id : null;
}

function buildStripTree(panels, seams, rootId) {
  const adj = new Map();
  for (const p of panels) adj.set(p.id, []);
  for (const s of seams) {
    if (!s || typeof s.id !== 'string' || !s.id.startsWith('seam:')) continue;
    const parts = s.id.split(':');
    if (parts.length < 3) continue;
    const [, a, b] = parts;
    if (!adj.has(a) || !adj.has(b)) continue;
    const hinge = [s.x1, s.y1, s.x2, s.y2];
    adj.get(a).push({ neighbor: b, seam: s, hinge });
    adj.get(b).push({ neighbor: a, seam: s, hinge });
  }

  const parentOf = new Map();
  const depthOf = new Map();
  const queue = [rootId];
  depthOf.set(rootId, 0);

  while (queue.length > 0) {
    const cur = queue.shift();
    const curDepth = depthOf.get(cur);
    for (const edge of adj.get(cur) || []) {
      if (depthOf.has(edge.neighbor)) continue;
      depthOf.set(edge.neighbor, curDepth + 1);
      parentOf.set(edge.neighbor, {
        parentId: cur,
        hinge: edge.hinge,
        seam: edge.seam
      });
      queue.push(edge.neighbor);
    }
  }

  return { parentOf, depthOf };
}

/* ---------- Lightweight 3D Forward Kinematics for Coplanar Flap Detection ---------- */
function rotateAroundAxis3D(p, a, dir, angleRad) {
  const px = p[0] - a[0];
  const py = p[1] - a[1];
  const pz = p[2] - a[2];
  const c = Math.cos(angleRad);
  const s = Math.sin(angleRad);
  const dot = px * dir[0] + py * dir[1] + pz * dir[2];
  const cx = dir[1] * pz - dir[2] * py;
  const cy = dir[2] * px - dir[0] * pz;
  const cz = dir[0] * py - dir[1] * px;
  return [
    a[0] + px * c + cx * s + dir[0] * dot * (1 - c),
    a[1] + py * c + cy * s + dir[1] * dot * (1 - c),
    a[2] + pz * c + cz * s + dir[2] * dot * (1 - c)
  ];
}

function computeFullFoldTransform(node) {
  if (!node.hinge || !node.maxAngleDeg) return null;
  const [p1, p2] = node.hinge;
  const hx = p2[0] - p1[0];
  const hy = p2[1] - p1[1];
  const hLen = Math.hypot(hx, hy) || 1;
  let ux = hx / hLen;
  let uy = hy / hLen;

  const [cx, cy] = polyCentroid2D(node.outline);
  const crossZ = hx * (cy - p1[1]) - hy * (cx - p1[0]);
  if (crossZ < 0) {
    ux = -ux;
    uy = -uy;
  }
  return {
    origin: [p1[0], p1[1], 0],
    dir: [ux, uy, 0],
    angleRad: (node.maxAngleDeg * Math.PI) / 180
  };
}

function applyTransformStack(pt, stack) {
  let cur = [pt[0], pt[1], 0];
  for (let i = stack.length - 1; i >= 0; i--) {
    const tf = stack[i];
    if (tf) cur = rotateAroundAxis3D(cur, tf.origin, tf.dir, tf.angleRad);
  }
  return cur;
}

function computeWorldPlaneKey(worldPts) {
  if (!Array.isArray(worldPts) || worldPts.length < 3) return null;
  const p0 = worldPts[0];

  // Pick the pair of vertices spanning the largest triangle area to avoid collinear normal jitter
  let bestNx = 0, bestNy = 0, bestNz = 0, bestMag = 0;
  for (let i = 1; i < worldPts.length - 1; i++) {
    const ax = worldPts[i][0] - p0[0];
    const ay = worldPts[i][1] - p0[1];
    const az = worldPts[i][2] - p0[2];
    for (let j = i + 1; j < worldPts.length; j++) {
      const bx = worldPts[j][0] - p0[0];
      const by = worldPts[j][1] - p0[1];
      const bz = worldPts[j][2] - p0[2];
      const cx = ay * bz - az * by;
      const cy = az * bx - ax * bz;
      const cz = ax * by - ay * bx;
      const mag = Math.hypot(cx, cy, cz);
      if (mag > bestMag) {
        bestMag = mag;
        bestNx = cx;
        bestNy = cy;
        bestNz = cz;
      }
    }
  }
  if (bestMag < 1e-4) return null;

  let nx = bestNx / bestMag;
  let ny = bestNy / bestMag;
  let nz = bestNz / bestMag;

  // Canonicalize normal sign so opposite-facing coplanar flaps (e.g. 60° hex / 45° oct walls) share one key
  const ax = Math.abs(nx), ay = Math.abs(ny), az = Math.abs(nz);
  const signRef = ax >= ay && ax >= az ? nx : (ay >= az ? ny : nz);
  if (signRef < 0) {
    nx = -nx;
    ny = -ny;
    nz = -nz;
  }

  const planeDist = nx * p0[0] + ny * p0[1] + nz * p0[2];
  for (const pt of worldPts) {
    const dev = Math.abs(nx * pt[0] + ny * pt[1] + nz * pt[2] - planeDist);
    if (dev >= 1.5) return null;
  }

  const qnx = Math.round(nx * 20) || 0;
  const qny = Math.round(ny * 20) || 0;
  const qnz = Math.round(nz * 20) || 0;
  const bucket = Math.round(planeDist / 2) * 2 || 0;
  return `N:${qnx},${qny},${qnz}:${bucket}`;
}

function autoLayerCoplanarFlaps(root, caliper, overrides) {
  const flapEntries = [];

  function walk(node, stack, parentDepth) {
    const tf = computeFullFoldTransform(node);
    const nextStack = [...stack, tf];
    if (node.kind === 'flap' && node.hasCrease && Math.abs(node.maxAngleDeg) >= 45) {
      const worldPts = node.outline.map(pt => applyTransformStack(pt, nextStack));
      const planeKey = computeWorldPlaneKey(worldPts);

      if (planeKey) {
        flapEntries.push({
          node,
          planeKey,
          parentDepth,
          area: polygonAreaAbs(node.outline)
        });
      }
    }
    for (const ch of node.children || []) {
      walk(ch, nextStack, node.kind === 'panel' ? node.depth : parentDepth);
    }
  }

  walk(root, [], 0);

  const groups = new Map();
  for (const entry of flapEntries) {
    if (!groups.has(entry.planeKey)) groups.set(entry.planeKey, []);
    groups.get(entry.planeKey).push(entry);
  }

  let layeredCount = 0;
  for (const list of groups.values()) {
    if (list.length < 2) continue;

    // Order from innermost tuck to outermost cover:
    // 1) Wall corner ears (parentDepth === 1 or smallest area)
    // 2) Base side flaps (parentDepth === 0)
    // 3) Lid / front-top outer flaps (parentDepth >= 2)
    const rankOf = (e) => {
      if (e.parentDepth === 1) return 0;
      if (e.parentDepth === 0) return 1;
      return 2 + e.parentDepth * 0.1;
    };
    list.sort((a, b) => {
      const rDiff = rankOf(a) - rankOf(b);
      if (Math.abs(rDiff) > 1e-4) return rDiff;
      return a.area - b.area;
    });

    // Assign distinct tier index per rank so symmetric ears (e.g. wall_top & wall_bottom) share tier 0
    const allIds = list.map(e => e.node.id);
    const stepZ = Math.max(0.35, caliper * 1.15);

    for (const entry of list) {
      const ov = overrides[entry.node.id] || {};
      const tier = entry.parentDepth === 1 ? 0 : (entry.parentDepth === 0 ? 1 : 2);

      if (!Number.isFinite(ov.zOffset)) {
        // Negative zOffset pushes outward along panel exterior normal; positive pulls inward
        entry.node.zOffset = Number(((1 - tier) * stepZ).toFixed(3));
      }
      if (!Array.isArray(ov.stage)) {
        if (tier === 0) entry.node.stage = [0.16, 0.46];
        else if (tier === 1) entry.node.stage = [0.36, 0.66];
        else entry.node.stage = [0.66, 0.96];
      }
      if (ov.allowTouch === undefined) {
        const existing = Array.isArray(entry.node.allowTouch) ? entry.node.allowTouch : [];
        entry.node.allowTouch = [...new Set([...existing, ...allIds.filter(id => id !== entry.node.id)])];
      }
      layeredCount++;
    }
  }

  return layeredCount;
}

/**
 * Build a `rig-builder.js`-compatible rig descriptor from a `STUDIO_BLUEPRINT`.
 *
 * @param {object} blueprint - STUDIO_BLUEPRINT definition
 * @param {object} values - parameter values (e.g. { L: 180, W: 50, H: 40 })
 * @param {number} [caliper=0.5] - board thickness in mm
 * @param {object} [options] - { fold3d?: overrideConfig }
 * @returns {{ root: object, orientation: string, diagnostics: object, rigData: object }}
 */
export function buildBlueprintRig(blueprint, values = {}, caliper = 0.5, options = {}) {
  const fold3d = {
    ...(blueprint?.fold3d && typeof blueprint.fold3d === 'object' ? blueprint.fold3d : {}),
    ...(options?.fold3d && typeof options.fold3d === 'object' ? options.fold3d : {})
  };
  const overrides = fold3d.overrides && typeof fold3d.overrides === 'object' ? fold3d.overrides : {};

  const evalValues = { ...values };
  if (evalValues.board === undefined && Number.isFinite(caliper)) {
    evalValues.board = caliper;
  }

  const evaluated = evaluateBlueprint(blueprint, evalValues, {
    includeRigData: true,
    includeHitMap: false
  });
  const rigData = evaluated.rigData;
  const warnings = [];

  if (!rigData || !Array.isArray(rigData.panels) || rigData.panels.length === 0) {
    throw new Error('Blueprint produced no panels for 3D auto-rig.');
  }

  const seamById = new Map();
  for (const s of rigData.seams || []) {
    seamById.set(s.id, s);
  }

  const slitsByPanel = new Map();
  for (const sl of rigData.slits || []) {
    if (!sl || !sl.panelId) continue;
    if (!slitsByPanel.has(sl.panelId)) slitsByPanel.set(sl.panelId, []);
    slitsByPanel.get(sl.panelId).push([sl.x1, -sl.y1, sl.x2, -sl.y2]);
  }

  const nodeMap = new Map();
  const depthMap = new Map();

  let rootId = null;
  let stripInfo = null;
  if (rigData.topology === 'strip') {
    rootId = pickStripRootId(rigData.panels, fold3d.rootPanelId);
    stripInfo = buildStripTree(rigData.panels, rigData.seams || [], rootId);
  } else {
    rootId = (fold3d.rootPanelId && rigData.panels.some(p => p.id === fold3d.rootPanelId))
      ? fold3d.rootPanelId
      : (rigData.panels.find(p => !p.parentId)?.id || rigData.panels[0].id);
  }

  // Create panel nodes
  for (const p of rigData.panels) {
    const ov = overrides[p.id] || {};
    const outline = p.polygon.map(flipY);
    const area = polygonAreaAbs(outline);
    if (hasNonFinite(outline)) warnings.push(`Panel ${p.id}: contains non-finite coordinates.`);
    if (area < 0.5) warnings.push(`Panel ${p.id}: very small area (${area.toFixed(2)} mm^2).`);

    let hinge = null;
    let depth = p.depth || 0;
    let seamDisabled = false;

    if (p.id !== rootId) {
      if (rigData.topology === 'strip' && stripInfo) {
        const link = stripInfo.parentOf.get(p.id);
        depth = stripInfo.depthOf.get(p.id) ?? 1;
        if (link) {
          hinge = flipHinge(link.hinge);
          if (link.seam && (link.seam.enabled === false || link.seam.mode === 'cut')) {
            seamDisabled = true;
          }
        }
      } else {
        hinge = flipHinge(p.hinge);
        const seam = seamById.get(`seam:${p.parentId}:${p.id}`);
        if (seam && (seam.enabled === false || seam.mode === 'cut')) {
          seamDisabled = true;
        }
      }
      if (!hinge) {
        warnings.push(`Panel ${p.id}: missing hinge segment; skipping fold.`);
      }
    }

    const maxAngleDeg = ov.enabled === false || seamDisabled || !hinge
      ? 0
      : (Number.isFinite(ov.angleDeg) ? ov.angleDeg : (p.id === rootId ? 0 : 90));

    const stage = Array.isArray(ov.stage) && ov.stage.length === 2
      ? ov.stage
      : (p.id === rootId ? [0, 1] : defaultPanelStage(depth));

    const node = {
      id: p.id,
      label: p.name || p.id.toUpperCase(),
      kind: 'panel',
      depth,
      outline,
      hinge,
      maxAngleDeg,
      stage,
      holes: [],
      slits: slitsByPanel.get(p.id) || [],
      children: []
    };
    if (Number.isFinite(ov.zOffset)) node.zOffset = ov.zOffset;
    if (ov.allowTouch !== undefined) node.allowTouch = ov.allowTouch;
    if (ov.skipClash !== undefined) node.skipClash = Boolean(ov.skipClash);

    nodeMap.set(p.id, node);
    depthMap.set(p.id, depth);
  }

  // Link child panels to parents
  for (const p of rigData.panels) {
    if (p.id === rootId) continue;
    const node = nodeMap.get(p.id);
    if (!node) continue;

    let parentId = null;
    if (rigData.topology === 'strip' && stripInfo) {
      parentId = stripInfo.parentOf.get(p.id)?.parentId || null;
    } else {
      parentId = p.parentId;
    }

    const parent = parentId ? nodeMap.get(parentId) : null;
    if (parent && node.hinge) {
      parent.children.push(node);
    } else if (p.id !== rootId) {
      warnings.push(`Panel ${p.id}: detached from root (parent=${parentId || 'none'}).`);
    }
  }

  // Attach flaps to parent panels (splice rigid non-creased edges directly into parent outline)
  let rigidSplicedCount = 0;
  let rigidChildCount = 0;
  let hingedFlapCount = 0;

  for (const f of rigData.flaps || []) {
    const parent = nodeMap.get(f.parentId);
    if (!parent) {
      warnings.push(`Flap ${f.id}: parent panel ${f.parentId} not found.`);
      continue;
    }
    const ov = overrides[f.id] || {};
    const outline = f.polygon.map(flipY);
    const area = polygonAreaAbs(outline);
    const hinge = flipHinge(f.hinge);
    const hingeLen = hinge
      ? Math.hypot(hinge[1][0] - hinge[0][0], hinge[1][1] - hinge[0][1])
      : 0;

    if (hasNonFinite(outline)) warnings.push(`Flap ${f.id}: contains non-finite coordinates.`);
    if (area < 0.25) warnings.push(`Flap ${f.id}: degenerate area (${area.toFixed(2)} mm^2).`);
    if (hingeLen < 0.2) warnings.push(`Flap ${f.id}: hinge too short (${hingeLen.toFixed(2)} mm).`);

    const isRigid = !f.hasCrease;
    if (isRigid && ov.angleDeg === undefined && ov.enabled !== false) {
      if (spliceRigidEdgeIntoParentOutline(parent.outline, hinge, outline)) {
        rigidSplicedCount++;
        continue;
      }
    }

    if (isRigid) rigidChildCount++;
    else hingedFlapCount++;

    const parentDepth = depthMap.get(f.parentId) ?? 0;
    const maxAngleDeg = ov.enabled === false || !hinge || hingeLen < 0.2
      ? 0
      : (Number.isFinite(ov.angleDeg) ? ov.angleDeg : (isRigid ? 0 : 90));

    const stage = Array.isArray(ov.stage) && ov.stage.length === 2
      ? ov.stage
      : (isRigid ? [0, 1] : defaultFlapStage(parentDepth));

    const flapNode = {
      id: f.id,
      label: f.label || f.id,
      kind: 'flap',
      flapType: f.type,
      hasCrease: f.hasCrease,
      outline,
      hinge,
      maxAngleDeg,
      stage,
      holes: [],
      children: []
    };
    if (isRigid) flapNode.skipClash = true;
    if (Number.isFinite(ov.zOffset)) flapNode.zOffset = ov.zOffset;
    if (ov.allowTouch !== undefined) flapNode.allowTouch = ov.allowTouch;
    if (ov.skipClash !== undefined) flapNode.skipClash = Boolean(ov.skipClash);

    parent.children.push(flapNode);
  }

  const root = nodeMap.get(rootId);
  const layeredFlapCount = autoLayerCoplanarFlaps(root, caliper, overrides);
  const orientation = fold3d.orientation === 'upright'
    ? 'upright'
    : (fold3d.orientation === 'flat' ? 'flat' : (rigData.topology === 'strip' ? 'upright' : 'flat'));

  return {
    root,
    orientation,
    rigData,
    diagnostics: {
      topology: rigData.topology,
      orientation,
      rootId,
      panelCount: rigData.panels.length,
      flapCount: hingedFlapCount + rigidChildCount,
      hingedFlapCount,
      rigidSplicedCount,
      rigidChildCount,
      layeredFlapCount,
      seamCount: (rigData.seams || []).length,
      slitsCount: (rigData.slits || []).length,
      warningCount: warnings.length,
      warnings
    }
  };
}
