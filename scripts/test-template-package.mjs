import assert from 'node:assert/strict';
import {
  PACKAGE_FORMAT,
  PACKAGE_SCHEMA_VERSION,
  validateTemplatePackage,
  exportTemplatePackage,
  importTemplatePackage,
  isSafePackageIconSvg,
  makeUniquePackageId
} from '../src/template-package.js';
import {
  allBoxes,
  getBox,
  initRegistry,
  getBoxCategoryGroup,
  deleteCustomBox,
  resetAllLocalCatalogData
} from '../src/registry.js';
import { ensureSavedState, savedState, removeSavedState } from '../src/state.js';
import {
  getFold3DConfig,
  saveFold3DConfig,
  FOLD3D_STORAGE_KEY,
  STUDIO3D_HANDOFF_KEY
} from '../src/viewer3d/fold3d-store.js';

// In-memory localStorage polyfill for Node (supports length/key for draft cleanup tests)
const mem = new Map();
globalThis.localStorage = {
  get length() { return mem.size; },
  key: i => Array.from(mem.keys())[i] ?? null,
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

// 2. Import round-trip with renamed ID + fold3d config + explicit category preservation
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
assert.equal(getBoxCategoryGroup(loaded), 'CARTON', 'Explicit package category must be preserved');

const geom = loaded.geometry({ L: 100, W: 60, H: 80 });
assert.ok(geom && geom.w > 0 && geom.h > 0, 'Imported package geometry must evaluate cleanly');

const fold3d = getFold3DConfig('custom_rte_pack');
assert.equal(fold3d?.rigMode, 'auto');
assert.equal(fold3d?.orientation, 'upright');
assert.equal(fold3d?.overrides?.panel_front?.angleDeg, 90);

// 3. Regression: 2D package (no H param) must keep 2D sizeLabel & no phantom H default
const sleevePkg = exportTemplatePackage(getBox('sleeve'));
sleevePkg.id = 'custom_sleeve_2d';
sleevePkg.label = 'Custom Sleeve 2D';
sleevePkg.category = 'CARRIER';
const sleeveImp = importTemplatePackage(sleevePkg);
assert.equal(sleeveImp.ok, true, sleeveImp.error);
const loadedSleeve = getBox('custom_sleeve_2d');
assert.equal(loadedSleeve.sizeLabel({ L: 125, W: 80, H: 60 }), '125 × 80 mm', '2D package sizeLabel must omit H');
assert.equal(getBoxCategoryGroup(loadedSleeve), 'CARRIER', '2D package category must be preserved');
removeSavedState('custom_sleeve_2d');
const sleeveDefaults = ensureSavedState('custom_sleeve_2d', loadedSleeve);
assert.equal(sleeveDefaults.L, 125);
assert.equal(sleeveDefaults.W, 125);
assert.equal(sleeveDefaults.H, undefined, '2D package ensureSavedState must not inject phantom H');

// 4. Regression: ensureSavedState must respect custom p.def over 120x150x60 fallback
const gablePkg = exportTemplatePackage(getBox('gableautolock'));
gablePkg.id = 'custom_gable_def';
gablePkg.label = 'Custom Gable Defs';
gablePkg.category = 'GABLE';
assert.equal(importTemplatePackage(gablePkg).ok, true);
const loadedGable = getBox('custom_gable_def');
removeSavedState('custom_gable_def');
const gableDefaults = ensureSavedState('custom_gable_def', loadedGable);
assert.equal(gableDefaults.L, 180, 'Must seed custom L default instead of hardcoded 120');
assert.equal(gableDefaults.W, 120, 'Must seed custom W default instead of hardcoded 150');
assert.equal(gableDefaults.H, 80, 'Must seed custom H default instead of hardcoded 60');
assert.equal(getBoxCategoryGroup(loadedGable), 'GABLE');

// 5. Regression: deleteCustomBox must remove orphaned fold3d override
saveFold3DConfig('custom_gable_def', { rigMode: 'auto', orientation: 'flat' });
assert.ok(getFold3DConfig('custom_gable_def'), 'Expected fold3d config before delete');
assert.equal(deleteCustomBox('custom_gable_def'), true);
assert.equal(getFold3DConfig('custom_gable_def'), null, 'deleteCustomBox must purge orphaned fold3d override');

// 6. Regression: resetAllLocalCatalogData must purge fold3d, handoff, and studio drafts
localStorage.setItem(STUDIO3D_HANDOFF_KEY, JSON.stringify({ blueprint: { id: 'x' } }));
localStorage.setItem('mahafold_studio_draft_v1::new', JSON.stringify({ blueprint: { id: 'draft' } }));
saveFold3DConfig('custom_rte_pack', { rigMode: 'auto' });
assert.equal(resetAllLocalCatalogData(), true);
assert.equal(localStorage.getItem(FOLD3D_STORAGE_KEY), null, 'Reset must clear fold3d storage');
assert.equal(localStorage.getItem(STUDIO3D_HANDOFF_KEY), null, 'Reset must clear 3D handoff storage');
assert.equal(localStorage.getItem('mahafold_studio_draft_v1::new'), null, 'Reset must clear studio drafts');

// 7. Built-in ID collision rejection
const collidePkg = exportTemplatePackage(getBox('rtebox'));
const collideRes = importTemplatePackage(collidePkg);
assert.equal(collideRes.ok, false, 'Must reject built-in ID collision');

// 8. Multi-file bundle conflict policies (ask / skip / rename / unique ID)
const uniqueId = makeUniquePackageId('custom_rte_pack', new Set(['custom_rte_pack', 'custom_rte_pack_2']));
assert.equal(uniqueId, 'custom_rte_pack_3', 'makeUniquePackageId must skip taken suffixes');
const askBase = exportTemplatePackage(getBox('rtebox'));
askBase.id = 'bundle_item';
askBase.label = 'Bundle Item';
assert.equal(importTemplatePackage(askBase, { onConflict: 'ask' }).ok, true);
const askConflict = importTemplatePackage(askBase, { onConflict: 'ask' });
assert.equal(askConflict.ok, false);
assert.equal(askConflict.conflict, true);
const skipRes = importTemplatePackage(askBase, { onConflict: 'skip' });
assert.equal(skipRes.ok, false);
assert.equal(skipRes.skipped, true);
const renameRes = importTemplatePackage(askBase, { onConflict: 'rename' });
assert.equal(renameRes.ok, true);
assert.equal(renameRes.id, 'bundle_item_2');
assert.equal(renameRes.renamedFrom, 'bundle_item');
assert.ok(getBox('bundle_item_2'), 'Renamed duplicate must register separately');

// 9. Security & validation rejection tests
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

// Clean up any state mutations
assert.ok(savedState.rtebox);

console.log('All .mahafold.json template package & runtime invariant tests passed!');
