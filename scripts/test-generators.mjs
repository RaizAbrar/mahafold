/**
 * Automated Verification Suite for All 14 Built-In MAHAFOLD Blueprint Generators
 * Verifies registry count, metadata uniqueness, default/stress geometry evaluation,
 * closed outer perimeter, and Studio Blueprint round-trip evaluation.
 */

import assert from 'node:assert/strict';
import { initRegistry, allBoxes, getBox } from '../src/registry.js';
import { savedState } from '../src/state.js';
import { evaluateBlueprint } from '../src/studio/blueprint.js';

initRegistry();

const EXPECTED_IDS = [
  'rtebox',
  'stebox',
  'ttslbbox',
  'ttalbbox',
  'gableslb',
  'gableautolock',
  'mailerbox',
  'boxtype1',
  'hlsltbox',
  'traydoublewall',
  'trayhollowwall',
  'hotdogtray',
  'paperbag',
  'sleeve'
];

const boxes = allBoxes();
assert.equal(boxes.length, 14, `Expected 14 built-in generators, got ${boxes.length}`);
assert.equal(getBox('lunchbox'), undefined, 'lunchbox must NOT be registered');

const seenCodes = new Set();
for (const id of EXPECTED_IDS) {
  const desc = getBox(id);
  assert.ok(desc, `Missing built-in generator '${id}'`);
  assert.ok(desc.code && !seenCodes.has(desc.code), `Duplicate or empty filing code for '${id}': ${desc.code}`);
  seenCodes.add(desc.code);
  assert.ok(desc.blueprint && typeof desc.blueprint === 'object', `Generator '${id}' must expose STUDIO_BLUEPRINT`);
  // The same label feeds the canvas, title block and exported filename.
  const size = desc.sizeLabel({ L: 125.5, W: 80, H: 60 });
  assert.equal(size, id === 'sleeve' ? '125.5 × 80 mm' : '125.5 × 80 × 60 mm', id);
  for (const rule of desc.constraints || []) {
    assert.doesNotMatch(rule.message || '', /Ã—|Â°|Â·|â‰¥/, `${id} has a corrupted dimension symbol`);
  }
}

assert.equal(getBox('gableslb').code, 'TA-GBSL', 'gableslb code should be TA-GBSL');
assert.equal(getBox('gableautolock').code, 'TA-GBAL', 'gableautolock code should be TA-GBAL');
assert.equal(getBox('hotdogtray').code, 'TB-HDT', 'hotdogtray code should be TB-HDT');

let caseCount = 0;

for (const desc of boxes) {
  const baseVals = { ...(savedState[desc.id] || {}) };
  for (const p of (desc.params || [])) {
    if (p?.key && baseVals[p.key] === undefined && p.def !== undefined) {
      baseVals[p.key] = p.def;
    }
  }
  if (baseVals.bleed === undefined) baseVals.bleed = 3;

  const evalCases = [{ label: 'default', vals: baseVals }];
  if (Array.isArray(desc.blueprint?.stressCases)) {
    for (const sc of desc.blueprint.stressCases) {
      if (sc?.values) {
        evalCases.push({
          label: sc.label || sc.id || 'stress',
          vals: { ...baseVals, ...sc.values }
        });
      }
    }
  }

  for (const tc of evalCases) {
    const geom = desc.geometry(tc.vals);
    assert.ok(geom && Number.isFinite(geom.w) && geom.w > 0, `${desc.id} (${tc.label}) w must be > 0`);
    assert.ok(Number.isFinite(geom.h) && geom.h > 0, `${desc.id} (${tc.label}) h must be > 0`);
    assert.ok(Array.isArray(geom.outlines) && geom.outlines.length >= 1, `${desc.id} (${tc.label}) must emit outline`);
    const outer = geom.outlines[0];
    assert.ok(Array.isArray(outer) && outer.length >= 4, `${desc.id} (${tc.label}) outer outline too short`);
    assert.equal(outer[outer.length - 1][0], 'Z', `${desc.id} (${tc.label}) outer outline must be closed with Z`);

    // Direct evaluateBlueprint round-trip parity
    const bpGeom = evaluateBlueprint(desc.blueprint, tc.vals);
    assert.ok(Math.abs(bpGeom.w - geom.w) < 1e-6 && Math.abs(bpGeom.h - geom.h) < 1e-6,
      `${desc.id} (${tc.label}) blueprint round-trip dimension mismatch`);
    caseCount++;
  }
}

console.log(`All 14 built-in MAHAFOLD generators verified cleanly (${caseCount} parameter configurations passed)!`);
