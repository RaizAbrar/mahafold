/**
 * Lightweight Flap Over-Travel & 3D Panel Clash Detector
 * Pure math + optional Three.js world-space OBB / interior point check.
 * Runs in <0.5 ms without any physics engine overhead.
 */

/**
 * Compute 2D polygon centroid and area (signed).
 * @param {Array<[number, number]>} pts
 */
export function polygonCentroid2D(pts) {
  if (!Array.isArray(pts) || pts.length === 0) return [0, 0];
  if (pts.length < 3) {
    const sx = pts.reduce((s, p) => s + p[0], 0) / pts.length;
    const sy = pts.reduce((s, p) => s + p[1], 0) / pts.length;
    return [sx, sy];
  }
  let area2 = 0;
  let cx = 0;
  let cy = 0;
  for (let i = 0; i < pts.length; i++) {
    const [x0, y0] = pts[i];
    const [x1, y1] = pts[(i + 1) % pts.length];
    const cross = x0 * y1 - x1 * y0;
    area2 += cross;
    cx += (x0 + x1) * cross;
    cy += (y0 + y1) * cross;
  }
  if (Math.abs(area2) < 1e-6) {
    const sx = pts.reduce((s, p) => s + p[0], 0) / pts.length;
    const sy = pts.reduce((s, p) => s + p[1], 0) / pts.length;
    return [sx, sy];
  }
  return [cx / (3 * area2), cy / (3 * area2)];
}

/**
 * Evaluate analytical over-travel checks declared by a foldRig at a given fold progress.
 * Works in pure Node/browser unit tests without WebGL.
 *
 * @param {Object} rig Output of getFoldRig(boxId, values, caliper)
 * @param {number} progress01 Fold slider progress in [0, 1]
 * @returns {{ hasCollision: boolean, collidingIds: Set<string>, messages: string[] }}
 */
export function evaluateRigCollisions(rig, progress01 = 1) {
  const collidingIds = new Set();
  const messages = [];
  if (!rig || !rig.root) {
    return { hasCollision: false, collidingIds, messages };
  }

  const checks = Array.isArray(rig.checks) ? rig.checks : [];
  for (const chk of checks) {
    if (!chk) continue;
    const minProg = typeof chk.minProgress === 'number' ? chk.minProgress : 0.55;
    if (progress01 < minProg) continue;
    if (chk.violated) {
      if (Array.isArray(chk.panels)) {
        chk.panels.forEach(id => collidingIds.add(id));
      }
      if (chk.message) {
        messages.push(chk.message);
      }
    }
  }

  return {
    hasCollision: collidingIds.size > 0,
    collidingIds,
    messages
  };
}

/**
 * Augment analytical checks with live 3D world-space panel-to-panel penetration test
 * between non-related / non-hinge-sharing panels when folded (`progress >= 0.72`).
 *
 * Tests interior sample points of panel A transformed into local frame of panel B:
 * if an interior point of A lies strictly inside B's 2D polygon (inset by margin)
 * AND within B's thickness slab `[-caliper - tol, +tol]`, the two flaps penetrate.
 *
 * @param {Array<Object>} builtPanels Array of panel records from rig-builder
 * @param {number} caliperMm Board thickness in mm
 * @param {number} progress01 Fold progress in [0, 1]
 * @param {{ hasCollision: boolean, collidingIds: Set<string>, messages: string[] }} baseResult
 */
export function detectWorldMeshClashes(builtPanels, caliperMm, progress01, baseResult, THREE) {
  const collidingIds = new Set(baseResult?.collidingIds || []);
  const messages = [...(baseResult?.messages || [])];

  if (!THREE || progress01 < 0.72 || !Array.isArray(builtPanels) || builtPanels.length < 2) {
    return { hasCollision: collidingIds.size > 0, collidingIds, messages };
  }

  const invMatrices = new Map();
  const worldSamplePts = new Map();
  const tmpVec = new THREE.Vector3();

  for (const p of builtPanels) {
    p.contentGroup.updateWorldMatrix(true, false);
    const inv = p.contentGroup.matrixWorld.clone().invert();
    invMatrices.set(p.id, inv);

    const pts = p.samplePoints2D.map(([sx, sy]) => {
      const v = new THREE.Vector3(sx, sy, -caliperMm * 0.5);
      v.applyMatrix4(p.contentGroup.matrixWorld);
      return v;
    });
    worldSamplePts.set(p.id, pts);
  }

  const zMin = -caliperMm * 0.85;
  const zMax = -caliperMm * 0.15;

  for (let i = 0; i < builtPanels.length; i++) {
    const a = builtPanels[i];
    if (a.skipClash) continue;
    for (let j = i + 1; j < builtPanels.length; j++) {
      const b = builtPanels[j];
      if (b.skipClash) continue;

      // Skip direct parent-child or sibling hinges that are designed to touch/interlock
      if (a.parentId === b.id || b.parentId === a.id) continue;
      if (a.allowTouch && a.allowTouch.includes(b.id)) continue;
      if (b.allowTouch && b.allowTouch.includes(a.id)) continue;

      // Quick 3D AABB reject
      if (!a.worldBox.intersectsBox(b.worldBox)) continue;

      const invB = invMatrices.get(b.id);
      const ptsA = worldSamplePts.get(a.id);
      let clashed = false;

      for (let k = 0; k < ptsA.length; k++) {
        tmpVec.copy(ptsA[k]).applyMatrix4(invB);
        if (tmpVec.z >= zMin && tmpVec.z <= zMax) {
          if (pointInPolygonInset(tmpVec.x, tmpVec.y, b.outline, b.bbox2D, Math.max(1.5, caliperMm * 1.5))) {
            clashed = true;
            break;
          }
        }
      }

      if (!clashed) {
        const invA = invMatrices.get(a.id);
        const ptsB = worldSamplePts.get(b.id);
        for (let k = 0; k < ptsB.length; k++) {
          tmpVec.copy(ptsB[k]).applyMatrix4(invA);
          if (tmpVec.z >= zMin && tmpVec.z <= zMax) {
            if (pointInPolygonInset(tmpVec.x, tmpVec.y, a.outline, a.bbox2D, Math.max(1.5, caliperMm * 1.5))) {
              clashed = true;
              break;
            }
          }
        }
      }

      if (clashed) {
        collidingIds.add(a.id);
        collidingIds.add(b.id);
        const msg = `Flap interference between ${a.label || a.id} and ${b.label || b.id}.`;
        if (!messages.includes(msg) && messages.length < 3) {
          messages.push(msg);
        }
      }
    }
  }

  return {
    hasCollision: collidingIds.size > 0,
    collidingIds,
    messages
  };
}

function pointInPolygonInset(x, y, poly, bbox, inset) {
  if (
    x <= bbox.minX + inset ||
    x >= bbox.maxX - inset ||
    y <= bbox.minY + inset ||
    y >= bbox.maxY - inset
  ) {
    return false;
  }
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const xi = poly[i][0], yi = poly[i][1];
    const xj = poly[j][0], yj = poly[j][1];
    const intersect = ((yi > y) !== (yj > y)) &&
      (x < ((xj - xi) * (y - yi)) / (yj - yi + 1e-12) + xi);
    if (intersect) inside = !inside;
  }
  return inside;
}
