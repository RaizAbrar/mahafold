import assert from 'node:assert/strict';
import {
  PACKAGE_FORMAT,
  PACKAGE_SCHEMA_VERSION,
  validateTemplatePackage,
  exportTemplatePackage,
  importTemplatePackage,
  isSafePackageIconSvg
} from '../src/template-package.js';
import { allBoxes, getBox, initRegistry } from '../src/registry.js';
import { getFold3DConfig } from '../src/viewer3d/fold3d-store.js';

// Simple in-memory localStorage polyfill for Node
const mem = new Map();
globalThis.localStorage = {
  getItem: k => (mem.has(k) ? mem.get(k) : null),
  setItem: (k, v) => { mem.set(k, String(v)); },
  removeItem: k => { mem.delete(k); },
  clear: () => { mem.clear(); }
};

initRegistry();

// 1. Export + validate round-trip for all 14 built-in templates
const builtins = allBoxes().filter(b => !b.isCustom);
assert.equal(builtins.length, 14, 'Expected 14 built-in templates');

for (const desc of builtins) {
  const pkg = exportTemplatePackage(desc);
  assert.equal(pkg.format, PACKAGE_FORMAT);
  assert.equal(pkg.schemaVersion, PACKAGE_SCHEMA_VERSION);
  assert.equal(pkg.id, desc.id);

  const v = validateTemplatePackage(JSON.stringify(pkg));
  assert.equal(v.ok, true, `Validation failed for built-in ${desc.id}: ${v.error}`);
  assert.equal(v.pkg.id, desc.id);
}

// 2. Import round-trip with renamed ID + fold3d config
const rtePkg = exportTemplatePackage(getBox('rtebox'), {
  fold3d: {
    rigMode: 'auto',
    orientation: 'upright',
    overrides: {
      panel_front: { angleDeg: 90, stage: [0.1, 0.5] }
    }
  }
});
rtePkg.id = 'custom_rte_pack';
rtePkg.label = 'Custom RTE Pack';
rtePkg.category = 'CARTON';

const impRes = importTemplatePackage(JSON.stringify(rtePkg));
assert.equal(impRes.ok, true, impRes.error);
assert.equal(impRes.id, 'custom_rte_pack');
assert.equal(impRes.hasFold3D, true);

const loaded = getBox('custom_rte_pack');
assert.ok(loaded && loaded.isCustom, 'Imported package must register as custom box');
assert.equal(loaded.label, 'Custom RTE Pack');
assert.equal(loaded.sizeLabel({ L: 100, W: 60, H: 80 }), '100 × 60 × 80 mm');

const geom = loaded.geometry({ L: 100, W: 60, H: 80 });
assert.ok(geom && geom.w > 0 && geom.h > 0, 'Imported package geometry must evaluate cleanly');

const fold3d = getFold3DConfig('custom_rte_pack');
assert.equal(fold3d?.rigMode, 'auto');
assert.equal(fold3d?.orientation, 'upright');
assert.equal(fold3d?.overrides?.panel_front?.angleDeg, 90);

// 3. Built-in ID collision rejection
const collidePkg = exportTemplatePackage(getBox('rtebox'));
const collideRes = importTemplatePackage(collidePkg);
assert.equal(collideRes.ok, false, 'Must reject built-in ID collision');

// 4. Security & validation rejection tests
assert.equal(isSafePackageIconSvg('<svg viewBox="0 0 24 24"><rect width="20" height="20"/></svg>'), true);
assert.equal(isSafePackageIconSvg('<svg><script>alert(1)</script></svg>'), false);
assert.equal(isSafePackageIconSvg('<svg onload="alert(1)"><rect width="1" height="1"/></svg>'), false);
assert.equal(isSafePackageIconSvg('<svg><a href="javascript:alert(1)"></a></svg>'), false);

assert.equal(validateTemplatePackage('not json').ok, false);
assert.equal(validateTemplatePackage({ format: 'wrong', schemaVersion: 1 }).ok, false);
assert.equal(validateTemplatePackage({ ...rtePkg, schemaVersion: 99 }).ok, false);
assert.equal(validateTemplatePackage({ ...rtePkg, id: '../bad' }).ok, false);
assert.equal(validateTemplatePackage({ ...rtePkg, icon: '<svg><script>x()</script></svg>' }).ok, false);
assert.equal(validateTemplatePackage({ ...rtePkg, blueprint: null }).ok, false);

console.log('All .mahafold.json template package tests passed (14 built-ins validated + import/fold3d/security verified)!');
