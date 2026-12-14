import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

import { computeCmdsBBox } from '../src/primitives.js';
import {
  evalExpr,
  evalRule,
  validateRule,
  compileRuleToJS
} from '../src/studio/expr.js';
import {
  makeEdgeFrame,
  solveCustomFlapSD,
  mapEdgeSDToClockwiseXY,
  mapEdgeFrameSDToClockwiseXY,
  filletPolylineToElements
} from '../src/studio/contour.js';
import {
  buildEdgeAttachment,
  evaluateBlueprint,
  getEditableParamDefs,
  validateBlueprintGeometry,
  createStarterBlueprint,
  walkBlueprintPanels
} from '../src/studio/blueprint.js';
import {
  generateStudioDescriptorCode,
  extractBlueprintFromCode
} from '../src/studio/codegen.js';
import { migrateRecord } from '../src/registry.js';

// 1. Test Expression Engine (src/studio/expr.js)
{
  const scope = { L: 120, W: 60, H: 160, board: 0.5 };
  assert.equal(evalExpr('2 * L + 2 * W - board', scope), 359.5);
  assert.equal(evalExpr('min(0.5 * L, 0.5 × W + 7.5)', scope), 37.5);
  assert.equal(evalExpr('min(0.5 * L, 0.5 * W + 7.5)', { L: 50, W: 80, H: 100 }), 25);
  assert.equal(evalExpr('clamp(25, 10, 20)', scope), 20);
  assert.equal(evalExpr('10 / 0', scope), 0); // Safe division by zero

  const clampedFormula = {
    mode: 'formula',
    expr: '0.5 * W + 7.5',
    minExpr: '12',
    maxExpr: '0.5 * L'
  };
  assert.equal(evalRule(clampedFormula, { L: 60, W: 90 }), 30);
  assert.equal(evalRule(clampedFormula, { L: 120, W: 4 }), 12);

  const tierRule = {
    mode: 'tiers',
    param: 'L',
    tiers: [
      { max: 95, expr: '13' },
      { max: 150, expr: '16' }
    ],
    elseExpr: '22',
    minExpr: '',
    maxExpr: ''
  };
  assert.equal(evalRule(tierRule, { L: 80 }), 13);
  assert.equal(evalRule(tierRule, { L: 120 }), 16);
  assert.equal(evalRule(tierRule, { L: 200 }), 22);

  const badVar = validateRule({ mode: 'formula', expr: 'L + unknownParam' }, ['L', 'W', 'H']);
  assert.equal(badVar.ok, false);

  const compiledJS = compileRuleToJS(clampedFormula);
  assert.ok(compiledJS.includes('Math.min') && compiledJS.includes('Math.max'));

  // Trigonometry, atan / atand / atan2 / atan2d, sqrt / hypot, PI
  assert.ok(Math.abs(evalExpr('atan(1) * 180 / PI', scope) - 45) < 1e-6);
  assert.ok(Math.abs(evalExpr('atand(1)', scope) - 45) < 1e-6);
  assert.ok(Math.abs(evalExpr('atan2d(W, L)', { L: 100, W: 100 }) - 45) < 1e-6);
  assert.ok(Math.abs(evalExpr('tand(45)', scope) - 1) < 1e-6);
  assert.ok(Math.abs(evalExpr('sind(30)', scope) - 0.5) < 1e-6);
  assert.ok(Math.abs(evalExpr('hypot(3, 4) + sqrt(9)', scope) - 8) < 1e-6);
  assert.equal(validateRule({ mode: 'formula', expr: 'atan(W / L) * 180 / PI' }, ['L', 'W']).ok, true);
  assert.equal(validateRule({ mode: 'formula', expr: 'atand(W / L)' }, ['L', 'W']).ok, true);
  assert.ok(compileRuleToJS({ mode: 'formula', expr: 'atan(W / L) * 180 / PI' }).includes('Math.atan'));
}

// 2. Test Contour & Auto Corner-Fillet Solver (src/studio/contour.js)
{
  const customSymFlap = {
    type: 'custom',
    mirror: true,
    startInset: { mode: 'fixed', value: 2 },
    segments: [
      {
        kind: 'angle',
        angleRef: 'normal',
        driveBy: 'out',
        dirOut: 'out',
        dirAlong: 'forward',
        angle: { mode: 'fixed', value: 15 },
        span: { mode: 'fixed', value: 20 },
        radius: { mode: 'fixed', value: 6 }
      }
    ]
  };

  const ptsSD = solveCustomFlapSD(customSymFlap, 100, { L: 100, W: 60, H: 120 });
  assert.equal(ptsSD[0].s, 0);
  assert.equal(ptsSD[0].d, 0);
  assert.equal(ptsSD[ptsSD.length - 1].s, 100);
  assert.equal(ptsSD[ptsSD.length - 1].d, 0);

  const xyTop = mapEdgeSDToClockwiseXY('top', { xL: 0, xR: 100, yT: 0, yB: 80 }, ptsSD);
  const elsTop = filletPolylineToElements(xyTop);
  assert.ok(elsTop.some(el => el[0] === 'C'), 'Expected rounded corner cubic Beziers');

  // Extreme tiny edge (12 mm) with huge requested radius (50 mm) must safely clamp without NaN
  const tinyPts = solveCustomFlapSD(
    {
      mirror: true,
      segments: [{ kind: 'dir', dir: 'out', length: 8, radius: 50 }]
    },
    12,
    {}
  );
  const tinyEls = filletPolylineToElements(
    mapEdgeSDToClockwiseXY('bottom', { xL: 0, xR: 12, yT: 0, yB: 20 }, tinyPts)
  );
  for (const el of tinyEls) {
    for (let i = 1; i < el.length; i++) {
      assert.ok(Number.isFinite(el[i][0]) && Number.isFinite(el[i][1]), 'Coordinates must be finite');
    }
  }
}

// 3. Test All Starter Blueprints Across 6 Stress Sizes
for (const tplId of ['rte_carton', 'custom_lines_demo', 'mailer_tray', 'tapered_strip', 'pyramid_tray', 'blank_strip']) {
  const bp = createStarterBlueprint(tplId);
  const report = validateBlueprintGeometry(bp);
  assert.equal(report.ok, true, `Starter "${tplId}" failed stress validation: ${JSON.stringify(report.formulaErrors)}`);

  const geom = evaluateBlueprint(bp, { L: 140, W: 75, H: 165 }, { includeHitMap: true });
  assert.ok(geom.w > 10 && geom.h > 10);
  assert.equal(geom.outlines.length, 1);
  assert.equal(geom.outlines[0][geom.outlines[0].length - 1][0], 'Z');
  assert.ok(geom.folds.length >= 3);
  assert.ok(geom.hitMap.edges.length >= 4);

  const bbox = computeCmdsBBox(geom.outlines);
  assert.ok(Math.abs((bbox.minX + bbox.maxX) / 2) < 0.02, 'Outline must be horizontally centered at 0');
  assert.ok(Math.abs((bbox.minY + bbox.maxY) / 2) < 0.02, 'Outline must be vertically centered at 0');

  // Test Registry migration compatibility
  const migrated = migrateRecord({
    id: bp.id,
    label: bp.label,
    params: bp.params,
    constraints: bp.constraints,
    blueprint: bp
  });
  assert.ok(migrated && migrated.blueprint, 'migrateRecord must preserve blueprint');
}

// 4. Test Round-Trip JS Code Generation, Safe Re-Import, and Dynamic ES Module Execution
{
  const bp = createStarterBlueprint('custom_lines_demo');
  const jsCode = generateStudioDescriptorCode(bp);
  assert.ok(jsCode.includes('export const STUDIO_BLUEPRINT ='));
  assert.ok(jsCode.includes('export default createDescriptor('));

  const extracted = extractBlueprintFromCode(jsCode);
  assert.equal(extracted.ok, true, extracted.error || '');
  assert.equal(extracted.blueprint.id, bp.id);

  // Dynamically import generated module inside src/generators/ to verify real runtime compatibility
  const tmpModulePath = path.join(process.cwd(), 'src', 'generators', '_tmp_studio_verify.js');
  try {
    fs.writeFileSync(tmpModulePath, jsCode, 'utf8');
    const mod = await import(pathToFileURL(tmpModulePath).href);
    const desc = mod.default;
    assert.equal(desc.id, bp.id);
    const gFromModule = desc.geometry({ L: 135, W: 65, H: 155 });
    const gDirect = evaluateBlueprint(bp, { L: 135, W: 65, H: 155 });
    assert.deepEqual(gFromModule, gDirect);
  } finally {
    fs.rmSync(tmpModulePath, { force: true });
  }
  // Test full red fold controls: seam disable, seam -> cut, flap base crease off, extraFolds (across + mirrored diagonal)
  const foldBp = createStarterBlueprint('blank_strip');
  const baselineGeom = evaluateBlueprint(foldBp, { L: 120, W: 60, H: 100 }, { includeHitMap: true });
  assert.equal(baselineGeom.hitMap.seamFolds.length, 3);
  const baseFoldCount = baselineGeom.folds.length;
  const baseCutCount = baselineGeom.cuts.length;

  foldBp.panelFolds = {
    'seam:p1:p2': { enabled: false },
    'seam:p2:p3': { enabled: true, mode: 'cut', startInsetRule: 5, endInsetRule: 5 }
  };
  foldBp.panels[0].edges.left.hasCrease = false;
  foldBp.panels[0].edges.top = {
    type: 'custom',
    hasCrease: true,
    creaseBulgeRule: { mode: 'formula', expr: '-0.25 * W' },
    mirror: true,
    segments: [{ kind: 'dir', dir: 'out', length: 30, radius: 3 }],
    extraFolds: [
      { kind: 'across', layer: 'fold', dRule: 15, startInsetRule: 2, endInsetRule: 2 },
      { kind: 'segment', segMode: 'angle', layer: 'fold', mirror: true, s1Rule: 0, d1Rule: 0, lengthRule: 20, angleRule: 'atand(1)' }
    ]
  };
  const customFoldGeom = evaluateBlueprint(foldBp, { L: 120, W: 60, H: 100 }, { includeHitMap: true });
  // Removed 2 seam folds + 1 glue base crease (-3), added 1 curved top base crease + 1 across fold + 2 mirrored diagonal folds (+4) => +1 net fold
  assert.equal(customFoldGeom.folds.length, baseFoldCount + 1);
  assert.ok(
    customFoldGeom.folds.some(f => Array.isArray(f) && Array.isArray(f[0]) && f[0][0] === 'M' && f.some(c => c[0] === 'C')),
    'Expected curved circular-arc fold path commands'
  );
  // Converted 1 seam fold into a cut line => +1 net cut
  assert.equal(customFoldGeom.cuts.length, baseCutCount + 1);
  // Test circular Arch / Pillow Flap (Box Kebab) on top & bottom edges
  foldBp.panels[1].edges.top = {
    type: 'arch_flap',
    heightRule: { mode: 'formula', expr: '0.5 * H' },
    insetRule: { mode: 'fixed', value: 0 },
    hasCrease: true,
    creaseBulgeRule: { mode: 'formula', expr: '-0.5 * H' }
  };
  foldBp.panels[1].edges.bottom = {
    type: 'arch_flap',
    heightRule: { mode: 'formula', expr: '0.5 * H' },
    insetRule: { mode: 'fixed', value: 0 },
    hasCrease: true,
    creaseBulgeRule: { mode: 'formula', expr: '-0.5 * H' }
  };
  const archGeom = evaluateBlueprint(foldBp, { L: 120, W: 87, H: 51 });
  assert.equal(archGeom.outlines[0][archGeom.outlines[0].length - 1][0], 'Z');
  assert.ok(archGeom.outlines[0].some(c => c[0] === 'C'), 'Expected true circular arc curves on arch_flap outline');
}

// 5. Test Directed EdgeFrame on 45° Slanted Edge
{
  const slanted = makeEdgeFrame(0, 0, 60, 60, { reverseS: false });
  assert.ok(Math.abs(slanted.ux - Math.SQRT1_2) < 1e-6);
  assert.ok(Math.abs(slanted.ny - (-Math.SQRT1_2)) < 1e-6);

  for (const att of [
    { type: 'glue', widthRule: 12, angleRule: 15, cornerRadiusRule: 2 },
    { type: 'tuck_end', lidDepthRule: 30, tongueDepthRule: 12, tongueRadiusRule: 4, boardClearanceRule: 0.5, hasLockSlits: true, slitLenRule: 6, hasThumbNotch: true, notchRadiusRule: 5 },
    { type: 'arch_flap', heightRule: 18, insetRule: 4 },
    { type: 'custom', mirror: true, segments: [{ kind: 'dir', dir: 'out', length: 16, radius: 2 }] }
  ]) {
    const res = buildEdgeAttachment(att, slanted, { L: 100, W: 60, H: 80, board: 0.5 });
    assert.ok(res.elements.length >= 1);
    for (const el of res.elements) {
      for (let i = 1; i < el.length; i++) {
        assert.ok(Number.isFinite(el[i][0]) && Number.isFinite(el[i][1]), `Slanted ${att.type} must stay finite`);
      }
    }
  }
}

// 6. Test Recursive Tray Panel Tree & Round-Trip Codegen
{
  const treeBp = createStarterBlueprint('mailer_tray');
  treeBp.id = 'recursive_tray_test';
  treeBp.walls.top.children = {
    outer: {
      id: 'lid',
      enabled: true,
      name: 'TUTUP ATAS',
      shape: 'rect',
      depthRule: { mode: 'formula', expr: 'W' },
      insetStartRule: 0,
      insetEndRule: 0,
      edges: { left: { type: 'none' }, outer: { type: 'none' }, right: { type: 'none' } },
      children: {
        outer: {
          id: 'front_flap',
          enabled: true,
          name: 'LIDAH DEPAN',
          shape: 'trapezoid',
          taperMode: 'outer_width',
          outerWidthRule: { mode: 'formula', expr: '0.8 * baseLen' },
          depthRule: { mode: 'formula', expr: '0.5 * H', minExpr: '10', maxExpr: '' },
          edges: {
            left: { type: 'none' },
            outer: { type: 'tuck_end', lidDepthRule: 20, tongueDepthRule: 12, hasLockSlits: false, hasThumbNotch: true },
            right: { type: 'none' }
          }
        },
        left: {
          id: 'side_ear',
          enabled: true,
          name: 'KUPING SAMPING',
          shape: 'rect',
          attachMode: 'width',
          attachWidthRule: { mode: 'formula', expr: '0.6 * parentEdgeLen' },
          attachAlign: 'center',
          depthRule: 14,
          edges: { left: { type: 'none' }, outer: { type: 'none' }, right: { type: 'none' } }
        }
      }
    }
  };

  const walked = walkBlueprintPanels(treeBp);
  assert.equal(walked.length, 8); // base + 4 walls + lid + front_flap + side_ear
  const treeReport = validateBlueprintGeometry(treeBp);
  assert.equal(treeReport.ok, true, `Recursive tray tree failed stress test: ${JSON.stringify(treeReport.results.map(r => r.issues))}`);

  const treeGeom = evaluateBlueprint(treeBp, { L: 180, W: 120, H: 50 }, { includeHitMap: true });
  assert.equal(treeGeom.hitMap.panels.length, 8);
  assert.ok(treeGeom.hitMap.seamFolds.some(sf => sf.id === 'seam:wall_top:lid'));
  assert.ok(treeGeom.hitMap.seamFolds.some(sf => sf.id === 'seam:lid:front_flap'));
  assert.ok(treeGeom.hitMap.seamFolds.some(sf => sf.id === 'seam:lid:side_ear'));

  const jsCode = generateStudioDescriptorCode(treeBp);
  assert.ok(jsCode.includes('Tray Panel Tree:'));
  const extracted = extractBlueprintFromCode(jsCode);
  assert.equal(extracted.ok, true, extracted.error || '');

  const tmpModulePath = path.join(process.cwd(), 'src', 'generators', '_tmp_tree_verify.js');
  try {
    fs.writeFileSync(tmpModulePath, jsCode, 'utf8');
    const mod = await import(pathToFileURL(tmpModulePath).href);
    const gMod = mod.default.geometry({ L: 180, W: 120, H: 50 });
    const gDirect = evaluateBlueprint(treeBp, { L: 180, W: 120, H: 50 });
    assert.deepEqual(gMod, gDirect);
  } finally {
    fs.rmSync(tmpModulePath, { force: true });
  }
}

// 7. Test Non-Rectangular Bases (Polygon N-gon & Trapezoid) + Slanted Walls
{
  const hexBp = createStarterBlueprint('mailer_tray');
  hexBp.base = {
    name: 'ALAS HEKSAGON',
    shape: 'polygon',
    sides: 6,
    sizeMode: 'side',
    sideLenRule: { mode: 'formula', expr: '0.5 * L' },
    rotationRule: 0,
    edges: {}
  };
  hexBp.walls = {};
  for (let i = 0; i < 6; i++) {
    hexBp.walls[`e${i}`] = {
      id: `hex_w_${i}`,
      enabled: true,
      name: `SISI ${i + 1}`,
      shape: 'trapezoid',
      taperMode: 'angles',
      angleLeftRule: 12,
      angleRightRule: 12,
      depthRule: { mode: 'formula', expr: 'H' },
      edges: { left: { type: 'none' }, outer: { type: 'none' }, right: { type: 'none' } }
    };
  }
  const hexReport = validateBlueprintGeometry(hexBp);
  assert.equal(hexReport.ok, true, `Hexagonal tray failed: ${JSON.stringify(hexReport.results.map(r => r.issues))}`);

  const triPyBp = createStarterBlueprint('pyramid_tray');
  triPyBp.base = {
    name: 'ALAS SEGITIGA',
    shape: 'polygon',
    sides: 3,
    sizeMode: 'side',
    sideLenRule: { mode: 'formula', expr: 'L' },
    edges: {}
  };
  triPyBp.walls = {
    e0: { id: 'w0', enabled: true, name: 'S1', shape: 'triangle', depthRule: 'hypot(H, 0.3 * L)', edges: { left: { type: 'glue', widthRule: 10, angleRule: 15 }, right: { type: 'none' } } },
    e1: { id: 'w1', enabled: true, name: 'S2', shape: 'triangle', depthRule: 'hypot(H, 0.3 * L)', edges: { left: { type: 'glue', widthRule: 10, angleRule: 15 }, right: { type: 'none' } } },
    e2: { id: 'w2', enabled: true, name: 'S3', shape: 'triangle', depthRule: 'hypot(H, 0.3 * L)', edges: { left: { type: 'none' }, right: { type: 'none' } } }
  };
  const triReport = validateBlueprintGeometry(triPyBp);
  assert.equal(triReport.ok, true);

  const trapBaseBp = createStarterBlueprint('mailer_tray');
  trapBaseBp.base = {
    name: 'ALAS TRAPESIUM',
    shape: 'trapezoid',
    wRule: 'L',
    topWRule: '0.7 * L',
    hRule: 'W',
    topShiftRule: 0,
    edges: {}
  };
  const trapReport = validateBlueprintGeometry(trapBaseBp);
  assert.equal(trapReport.ok, true);
}

// 8. Test Strip Pyramid Unfolding, Strip Child Panels & Rotated Cutouts on Slanted Panels
{
  const pyrStrip = createStarterBlueprint('blank_strip');
  pyrStrip.panels = [
    { id: 'p1', name: 'S1', shape: 'triangle', wRule: 'L', edges: { left: { type: 'glue', widthRule: 12, angleRule: 15 }, bottom: { type: 'none' } }, children: { bottom: { id: 'bot1', enabled: true, name: 'ALAS', shape: 'rect', depthRule: '0.5 * W', edges: { left: { type: 'none' }, outer: { type: 'none' }, right: { type: 'none' } } } } },
    { id: 'p2', name: 'S2', shape: 'triangle', wRule: 'L', edges: { bottom: { type: 'none' } } },
    { id: 'p3', name: 'S3', shape: 'triangle', wRule: 'L', edges: { bottom: { type: 'none' }, right: { type: 'none' } } }
  ];
  const pyrStripReport = validateBlueprintGeometry(pyrStrip);
  assert.equal(pyrStripReport.ok, true);
  const pyrWalk = walkBlueprintPanels(pyrStrip);
  assert.equal(pyrWalk.length, 4);

  // Rotated cutout test on 45° slanted panel (octagon wall e1 has angle 45°)
  const octBp = createStarterBlueprint('mailer_tray');
  octBp.base = { name: 'OCT', shape: 'polygon', sides: 8, sizeMode: 'side', sideLenRule: 60, rotationRule: 0, edges: {} };
  octBp.walls = {
    e1: {
      id: 'oct_slant',
      enabled: true,
      name: 'MIRING 45',
      shape: 'rect',
      depthRule: 50,
      edges: { left: { type: 'none' }, outer: { type: 'none' }, right: { type: 'none' } }
    }
  };
  octBp.cutouts = [
    {
      id: 'rot_line',
      name: 'Garis Ikut Miring',
      panelId: 'oct_slant',
      shape: 'line',
      layer: 'fold',
      anchorX: 'center',
      anchorY: 'center',
      lineMode: 'angle',
      lengthRule: 30,
      angleRule: 0,
      offsetXRule: 0,
      offsetYRule: 0
    },
    {
      id: 'rot_rect',
      name: 'Jendela Miring',
      panelId: 'oct_slant',
      shape: 'rect',
      layer: 'cut',
      anchorX: 'center',
      anchorY: 'center',
      wRule: 24,
      hRule: 12,
      radiusRule: 2
    }
  ];
  const octGeom = evaluateBlueprint(octBp, { L: 100, W: 100, H: 50 });
  const rotFold = octGeom.folds.find(f => Array.isArray(f) && typeof f[0] === 'number' && Math.abs(Math.hypot(f[2] - f[0], f[3] - f[1]) - 30) < 0.2);
  assert.ok(rotFold, 'Expected 30mm fold line on slanted panel');
  const fdx = rotFold[2] - rotFold[0];
  const fdy = rotFold[3] - rotFold[1];
  assert.ok(Math.abs(fdx) > 10 && Math.abs(fdy) > 10, `Expected 45° rotated cutout fold vector, got (${fdx}, ${fdy})`);
  assert.ok(octGeom.cuts.length >= 1, 'Expected rotated rect cutout');
}

// 9. Test Guardrail Constraints (W >= 2 * H), Custom Stress Cases & Codegen Preservation
{
  const guardBp = createStarterBlueprint('mailer_tray');
  guardBp.constraints = [
    { id: 'w-min-2h', terms: { W: 1, H: -2 }, op: '>=', rhs: 0, severity: 'error', message: '' }
  ];
  guardBp.stressCases = [
    { id: 'pass_case', label: 'Lolos', values: { L: 180, W: 120, H: 50 } },
    { id: 'fail_case', label: 'Melanggar', values: { L: 180, W: 80, H: 50 } }
  ];

  const report = validateBlueprintGeometry(guardBp);
  assert.equal(report.ok, true);
  assert.equal(report.results.length, 2);
  assert.equal(report.results[0].constraintsOk, true);
  assert.equal(report.results[0].constraintErrors.length, 0);
  assert.equal(report.results[1].ok, true);
  assert.equal(report.results[1].constraintsOk, false);
  assert.equal(report.results[1].constraintErrors.length, 1);
  assert.ok(report.results[1].constraintErrors[0].includes('W >= 2 x H'));

  const code = generateStudioDescriptorCode(guardBp);
  const reimported = extractBlueprintFromCode(code);
  assert.equal(reimported.ok, true);
  assert.equal(reimported.blueprint.constraints.length, 1);
  assert.deepEqual(reimported.blueprint.stressCases, guardBp.stressCases);
}

// 10. Test Custom Input Parameters beyond L/W/H (Studio Eval, Guardrails, Stress Cases, Codegen & Dynamic Import)
{
  const customBp = createStarterBlueprint('mailer_tray');
  customBp.params = [
    ...customBp.params.filter(p => !['L_top', 'flareDeg'].includes(p.key)),
    { key: 'L_top', label: 'Panjang Atas', unit: 'mm', def: 90, min: 20, max: 500, step: 1 },
    { key: 'flareDeg', label: 'Sudut Miring', unit: '°', def: 12, min: 0, max: 45, step: 1 }
  ];
  const editable = getEditableParamDefs(customBp);
  assert.ok(editable.some(p => p.key === 'L_top' && p.min === 20));
  assert.ok(editable.some(p => p.key === 'flareDeg' && p.min === 0));
  assert.ok(!editable.some(p => p.key === 'bleed'));

  // Make base trapezoid top width & wall angle depend on custom parameters L_top & flareDeg
  customBp.base = {
    name: 'ALAS TRAPESIUM',
    shape: 'trapezoid',
    wRule: 'L',
    topWRule: 'L_top',
    hRule: 'W',
    topShiftRule: 0,
    edges: {}
  };
  customBp.walls.top = {
    id: 'w_top',
    enabled: true,
    name: 'DINDING ATAS',
    shape: 'trapezoid',
    taperMode: 'angles',
    angleLeftRule: 'flareDeg',
    angleRightRule: 'flareDeg',
    depthRule: 'H',
    edges: { left: { type: 'none' }, outer: { type: 'none' }, right: { type: 'none' } }
  };
  customBp.constraints = [
    { id: 'ltop-le-l', terms: { L_top: 1, L: -1 }, op: '<=', rhs: 0, severity: 'error', message: 'L_top tidak boleh melebihi L' }
  ];
  customBp.stressCases = [
    { id: 'c_ok', label: 'Valid Custom', values: { L: 180, W: 140, H: 50, L_top: 140, flareDeg: 10 } },
    { id: 'c_fail', label: 'Melanggar L_top', values: { L: 120, W: 140, H: 50, L_top: 150, flareDeg: 0 } }
  ];

  const evalDefault = evaluateBlueprint(customBp, { L: 180, W: 140, H: 50, L_top: 90, flareDeg: 12 });
  const evalWider = evaluateBlueprint(customBp, { L: 180, W: 140, H: 50, L_top: 160, flareDeg: 12 });
  const bboxDefault = computeCmdsBBox(evalDefault.outlines[0]);
  const bboxWider = computeCmdsBBox(evalWider.outlines[0]);
  assert.ok(bboxWider && bboxDefault);
  assert.notEqual(bboxDefault.maxX - bboxDefault.minX, bboxWider.maxX - bboxWider.minX);
  assert.notDeepEqual(evalDefault.outlines, evalWider.outlines);

  const report = validateBlueprintGeometry(customBp);
  assert.equal(report.ok, true);
  assert.equal(report.results.length, 2);
  assert.equal(report.results[0].constraintsOk, true);
  assert.equal(report.results[1].constraintsOk, false);
  assert.ok(report.results[1].constraintErrors[0].includes('L_top'));

  const generatedCode = generateStudioDescriptorCode(customBp);
  const reimported = extractBlueprintFromCode(generatedCode);
  assert.equal(reimported.ok, true);
  assert.ok(reimported.blueprint.params.some(p => p.key === 'L_top' && p.def === 90));
  assert.ok(reimported.blueprint.params.some(p => p.key === 'flareDeg' && p.min === 0 && p.unit === '°'));

  const tmpCustomPath = path.join(process.cwd(), 'src', 'generators', '_tmp_custom_param_verify.js');
  try {
    fs.writeFileSync(tmpCustomPath, generatedCode, 'utf8');
    const mod = await import(pathToFileURL(tmpCustomPath).href);
    assert.ok(Array.isArray(mod.default.params));
    assert.ok(mod.default.params.some(p => p.key === 'L_top'));
    const geom = mod.default.geometry({ L: 180, W: 140, H: 50, bleed: 3, L_top: 160, flareDeg: 12 });
    assert.deepEqual(geom, evalWider);
  } finally {
    fs.rmSync(tmpCustomPath, { force: true });
  }
}

console.log('All Generator Studio unit & integration tests passed!');
