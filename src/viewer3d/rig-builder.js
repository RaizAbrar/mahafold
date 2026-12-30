/**
 * Kinematic Hinge Tree -> Three.js Extruded Carton Builder
 *
 * Coordinate Convention:
 * - All panel outlines & hinge segments are authored in one flat unfolded 2D sheet
 *   coordinate system (X right, Y up/back).
 * - Root wrapper rotates -90° around X so the base panel rests horizontally on XZ,
 *   with local +Z pointing UP into the carton interior and local -Z facing the exterior.
 * - Each panel is extruded by `caliper` mm along Z from `-caliper` (outer printed stock)
 *   to `0` (inner liner surface), with automatic 3-material face assignment.
 */

import { polygonCentroid2D, evaluateRigCollisions, detectWorldMeshClashes } from './collision.js';

function smoothstep01(t) {
  const c = Math.max(0, Math.min(1, t));
  return c * c * (3 - 2 * c);
}

function deriveBoardPalette(THREE, hexStock) {
  const outer = new THREE.Color(hexStock || '#E1D5C9');
  const hsl = { h: 0, s: 0, l: 0 };
  outer.getHSL(hsl);

  // Realistic inner paperboard liner: slightly warmer/lighter kraft or off-white backer
  const inner = hsl.l < 0.25
    ? new THREE.Color('#2C2A27')
    : new THREE.Color('#E5DDD0').lerp(outer, 0.35);

  const edge = outer.clone().lerp(new THREE.Color('#6E6254'), 0.38);
  const line = hsl.l < 0.28 ? new THREE.Color('#78736B') : new THREE.Color('#5A534A');

  return { outer, inner, edge, line };
}

function assignDualSidedGroups(geometry) {
  const pos = geometry.attributes.position;
  const norm = geometry.attributes.normal;
  if (!pos || !norm) return;

  geometry.clearGroups();
  const vertCount = pos.count;
  let currentMat = -1;
  let groupStart = 0;

  for (let i = 0; i < vertCount; i += 3) {
    const nz = (norm.getZ(i) + norm.getZ(i + 1) + norm.getZ(i + 2)) / 3;
    // nz < -0.5 => z = -caliper cap (outer printed stock)
    // nz > +0.5 => z = 0 cap (inner liner)
    // else      => paperboard cut edge
    const matIdx = nz < -0.5 ? 0 : (nz > 0.5 ? 1 : 2);
    if (matIdx !== currentMat) {
      if (currentMat !== -1) {
        geometry.addGroup(groupStart, i - groupStart, currentMat);
      }
      currentMat = matIdx;
      groupStart = i;
    }
  }
  if (currentMat !== -1 && vertCount > groupStart) {
    geometry.addGroup(groupStart, vertCount - groupStart, currentMat);
  }
}

function compute2DBBox(pts) {
  let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
  for (const [x, y] of pts) {
    if (x < minX) minX = x;
    if (x > maxX) maxX = x;
    if (y < minY) minY = y;
    if (y > maxY) maxY = y;
  }
  return { minX, maxX, minY, maxY };
}

function normalizePanelMatchKey(raw) {
  const s = String(raw || '').toLowerCase().trim().replace(/[^a-z0-9]+/g, '_');
  if (s === 'front' || s === 'front_panel' || s === 'panel_1') return 'front';
  if (s === 'back' || s === 'back_panel' || s === 'panel_3') return 'back';
  if (s === 'side1' || s === 'side_left' || s === 'side_l' || s === 'left_side') return 'side1';
  if (s === 'side2' || s === 'side_right' || s === 'side_r' || s === 'right_side') return 'side2';
  if (s === 'lid' || s === 'top_lid' || s === 'top_closure') return 'lid';
  if (s === 'bot_lid' || s === 'bot_closure') return 'bot_lid';
  if (s === 'base' || s === 'base_floor') return 'base';
  if (s === 'front_wall') return 'front_wall';
  if (s === 'back_wall') return 'back_wall';
  if (s === 'col2') return 'col2';
  if (s === 'col4') return 'col4';
  return s;
}

function pointInPoly2D(px, py, poly) {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const xi = poly[i][0], yi = poly[i][1];
    const xj = poly[j][0], yj = poly[j][1];
    const intersect = ((yi > py) !== (yj > py)) &&
      (px < ((xj - xi) * (py - yi)) / ((yj - yi) || 1e-12) + xi);
    if (intersect) inside = !inside;
  }
  return inside;
}

function minEdgeDist2D(px, py, poly) {
  let minD = Infinity;
  for (let i = 0; i < poly.length; i++) {
    const a = poly[i];
    const b = poly[(i + 1) % poly.length];
    const vx = b[0] - a[0];
    const vy = b[1] - a[1];
    const l2 = vx * vx + vy * vy;
    const t = l2 > 1e-9 ? Math.max(0, Math.min(1, ((px - a[0]) * vx + (py - a[1]) * vy) / l2)) : 0;
    const d = Math.hypot(px - (a[0] + t * vx), py - (a[1] + t * vy));
    if (d < minD) minD = d;
  }
  return minD;
}

function projectCustomCutoutsForNode(node, customCutouts = []) {
  if (!Array.isArray(customCutouts) || customCutouts.length === 0) return [];
  const nodeKey = normalizePanelMatchKey(node.id);
  const labelKey = normalizePanelMatchKey(node.label);

  const nodeBBox = compute2DBBox(node.outline);
  const nodeW = nodeBBox.maxX - nodeBBox.minX;
  const nodeH = nodeBBox.maxY - nodeBBox.minY;
  const nodeCx = (nodeBBox.minX + nodeBBox.maxX) / 2;
  const nodeCy = (nodeBBox.minY + nodeBBox.maxY) / 2;
  if (nodeW < 2 || nodeH < 2) return [];

  const holes = [];
  for (const item of customCutouts) {
    if (!item || !Array.isArray(item.polygonsLocal) || !item.panel || item.panel.isFree) continue;
    const itemKey = normalizePanelMatchKey(item.panel.id);
    if (itemKey !== nodeKey && itemKey !== labelKey) continue;

    const p = item.panel;
    const swapped = (p.w > p.h * 1.15 && nodeH > nodeW * 1.15) || (p.h > p.w * 1.15 && nodeW > nodeH * 1.15);

    for (const polyLocal of item.polygonsLocal) {
      if (!Array.isArray(polyLocal) || polyLocal.length < 3) continue;
      const mapped = polyLocal.map(([lx, ly]) => (
        swapped ? [nodeCx + ly, nodeCy + lx] : [nodeCx + lx, nodeCy - ly]
      ));
      const allInside = mapped.every(([mx, my]) =>
        pointInPoly2D(mx, my, node.outline) && minEdgeDist2D(mx, my, node.outline) >= 0.35
      );
      if (allInside) holes.push(mapped);
    }
  }
  return holes;
}

function buildSamplePoints2D(outline, bbox) {
  const c = polygonCentroid2D(outline);
  const pts = [c];
  const dx = (bbox.maxX - bbox.minX) * 0.28;
  const dy = (bbox.maxY - bbox.minY) * 0.28;
  const candidates = [
    [c[0] - dx, c[1]],
    [c[0] + dx, c[1]],
    [c[0], c[1] - dy],
    [c[0], c[1] + dy]
  ];
  for (const pt of candidates) {
    pts.push(pt);
  }
  return pts;
}

/**
 * Build a disposable Three.js carton rig assembly.
 */
export function createCartonAssembly(THREE, rig, options = {}) {
  const caliper = Math.max(0.2, Math.min(6, Number(options.caliper) || rig.caliperDefault || 0.5));
  const palette = deriveBoardPalette(THREE, options.fillColor || '#E1D5C9');

  const normalMaterials = [
    new THREE.MeshStandardMaterial({ color: palette.outer, roughness: 0.78, metalness: 0.04 }),
    new THREE.MeshStandardMaterial({ color: palette.inner, roughness: 0.86, metalness: 0.02 }),
    new THREE.MeshStandardMaterial({ color: palette.edge, roughness: 0.9, metalness: 0.0 })
  ];

  const clashMaterials = [
    new THREE.MeshStandardMaterial({ color: 0xd92d20, emissive: 0x450a0a, roughness: 0.6, metalness: 0.05 }),
    new THREE.MeshStandardMaterial({ color: 0xf04438, emissive: 0x450a0a, roughness: 0.7, metalness: 0.02 }),
    new THREE.MeshStandardMaterial({ color: 0x912018, roughness: 0.8, metalness: 0.0 })
  ];

  const edgeMaterial = new THREE.LineBasicMaterial({
    color: palette.line,
    transparent: true,
    opacity: 0.55
  });

  const rootWrapper = new THREE.Group();
  rootWrapper.name = 'CartonRootWrapper';
  // Lay unfolded XY plane flat onto world XZ with +Z pointing UP (+Y in world)
  rootWrapper.rotation.x = -Math.PI / 2;

  const disposables = [...normalMaterials, ...clashMaterials, edgeMaterial];
  const builtPanels = [];
  const hingeControllers = [];

  function buildNode(node, parentContentGroup, parentId = null) {
    if (!node || !Array.isArray(node.outline) || node.outline.length < 3) return;

    const pivotGroup = new THREE.Group();
    const contentGroup = new THREE.Group();
    const centroid = polygonCentroid2D(node.outline);

    if (node.hinge && Array.isArray(node.hinge) && node.hinge.length === 2) {
      const [p1, p2] = node.hinge;
      const hx = p2[0] - p1[0];
      const hy = p2[1] - p1[1];
      const hLen = Math.hypot(hx, hy) || 1;

      // Auto-orient hinge vector so positive angle lifts centroid toward +Z (interior valley fold)
      const dx = centroid[0] - p1[0];
      const dy = centroid[1] - p1[1];
      const crossZ = hx * dy - hy * dx;
      const sign = crossZ >= 0 ? 1 : -1;
      const axis = new THREE.Vector3((hx / hLen) * sign, (hy / hLen) * sign, 0);

      // Automatic Z pivot clearance for 180° roll-over folds so inner plies never Z-fight
      const absMax = Math.abs(Number(node.maxAngleDeg) || 0);
      const defaultZOff = absMax >= 150 ? caliper * 0.65 + 0.12 : 0;
      const zOff = typeof node.zOffset === 'number' ? node.zOffset : defaultZOff;

      pivotGroup.position.set(p1[0], p1[1], zOff);
      contentGroup.position.set(-p1[0], -p1[1], -zOff);

      hingeControllers.push({
        id: node.id,
        pivotGroup,
        axis,
        maxAngleRad: ((Number(node.maxAngleDeg) || 0) * Math.PI) / 180,
        stage: Array.isArray(node.stage) ? node.stage : [0, 1],
        angleFn: typeof node.angleFn === 'function' ? node.angleFn : null
      });
    }

    // Build 2D Shape + cutouts
    const shape = new THREE.Shape();
    node.outline.forEach(([x, y], idx) => {
      if (idx === 0) shape.moveTo(x, y);
      else shape.lineTo(x, y);
    });
    shape.closePath();

    const extraCustomHoles = projectCustomCutoutsForNode(node, options.customCutouts);
    const allHoles = [
      ...(Array.isArray(node.holes) ? node.holes : []),
      ...extraCustomHoles
    ];
    for (const holePts of allHoles) {
      if (!Array.isArray(holePts) || holePts.length < 3) continue;
      const holePath = new THREE.Path();
      holePts.forEach(([hx, hy], idx) => {
        if (idx === 0) holePath.moveTo(hx, hy);
        else holePath.lineTo(hx, hy);
      });
      holePath.closePath();
      shape.holes.push(holePath);
    }

    const panelDepth = typeof node.thicknessScale === 'number' ? caliper * node.thicknessScale : caliper;
    const geom = new THREE.ExtrudeGeometry(shape, {
      depth: panelDepth,
      steps: 1,
      bevelEnabled: false,
      curveSegments: 8
    });
    // Shift so inner face is at z = 0 and outer printed stock is at z = -panelDepth
    geom.translate(0, 0, -panelDepth);
    geom.computeVertexNormals();
    assignDualSidedGroups(geom);
    disposables.push(geom);

    const mesh = new THREE.Mesh(geom, normalMaterials);
    contentGroup.add(mesh);

    const edgesGeom = new THREE.EdgesGeometry(geom, 24);
    disposables.push(edgesGeom);
    const edgeLines = new THREE.LineSegments(edgesGeom, edgeMaterial);
    contentGroup.add(edgeLines);

    // Optional open cut-slit lines etched cleanly on both outer & inner faces
    if (Array.isArray(node.slits) && node.slits.length > 0) {
      const slitPositions = [];
      const zInner = 0.08;
      const zOuter = -panelDepth - 0.08;
      for (const s of node.slits) {
        if (!Array.isArray(s) || s.length < 4) continue;
        slitPositions.push(s[0], s[1], zInner, s[2], s[3], zInner);
        slitPositions.push(s[0], s[1], zOuter, s[2], s[3], zOuter);
      }
      if (slitPositions.length > 0) {
        const slitGeom = new THREE.BufferGeometry();
        slitGeom.setAttribute('position', new THREE.Float32BufferAttribute(slitPositions, 3));
        disposables.push(slitGeom);
        const slitLines = new THREE.LineSegments(slitGeom, edgeMaterial);
        contentGroup.add(slitLines);
      }
    }

    pivotGroup.add(contentGroup);
    parentContentGroup.add(pivotGroup);

    const bbox2D = compute2DBBox(node.outline);
    builtPanels.push({
      id: node.id,
      label: node.label || node.id,
      parentId,
      allowTouch: node.allowTouch || [],
      skipClash: Boolean(node.skipClash),
      mesh,
      contentGroup,
      outline: node.outline,
      bbox2D,
      samplePoints2D: buildSamplePoints2D(node.outline, bbox2D),
      worldBox: new THREE.Box3()
    });

    if (Array.isArray(node.children)) {
      for (const child of node.children) {
        buildNode(child, contentGroup, node.id);
      }
    }
  }

  buildNode(rig.root, rootWrapper, null);

  function setFoldProgress(progress01) {
    const p = Math.max(0, Math.min(1, Number(progress01) || 0));

    // Upright cartons/bags lie flat at 0% and smoothly stand upright as body walls fold
    if (rig.orientation === 'upright') {
      const standT = smoothstep01((p - 0.1) / 0.45);
      rootWrapper.rotation.x = -Math.PI / 2 * (1 - standT);
    } else {
      rootWrapper.rotation.x = -Math.PI / 2;
    }

    for (const h of hingeControllers) {
      let angleRad;
      if (h.angleFn) {
        angleRad = (h.angleFn(p) * Math.PI) / 180;
      } else {
        const [t0, t1] = h.stage;
        const span = Math.max(1e-4, t1 - t0);
        const localT = smoothstep01((p - t0) / span);
        angleRad = h.maxAngleRad * localT;
      }
      h.pivotGroup.quaternion.setFromAxisAngle(h.axis, angleRad);
    }

    rootWrapper.updateMatrixWorld(true);
    for (const panel of builtPanels) {
      panel.worldBox.setFromObject(panel.mesh);
    }

    const baseClash = evaluateRigCollisions(rig, p);
    const clash = detectWorldMeshClashes(builtPanels, caliper, p, baseClash, THREE);

    for (const panel of builtPanels) {
      panel.mesh.material = clash.collidingIds.has(panel.id) ? clashMaterials : normalMaterials;
    }

    return clash;
  }

  function updateBoardColor(hexStock) {
    const next = deriveBoardPalette(THREE, hexStock);
    normalMaterials[0].color.copy(next.outer);
    normalMaterials[1].color.copy(next.inner);
    normalMaterials[2].color.copy(next.edge);
    edgeMaterial.color.copy(next.line);
  }

  function dispose() {
    for (const d of disposables) {
      if (d && typeof d.dispose === 'function') d.dispose();
    }
    disposables.length = 0;
  }

  return {
    rootWrapper,
    setFoldProgress,
    updateBoardColor,
    dispose
  };
}
