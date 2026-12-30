import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { buildCatalog } from './build-catalog.mjs';
import { evaluateBlueprint } from '../src/studio/blueprint.js';

const tmpDir = path.join(process.cwd(), '.tmp-catalog-test');
try {
  const manifest = await buildCatalog({ outDir: tmpDir });
  assert.equal(manifest.schemaVersion, 1);
  assert.equal(manifest.source, 'mahafold');
  assert.equal(manifest.counts.total, 14, 'Expected 14 built-in templates');
  assert.equal(manifest.counts.withBlueprint, 14, 'Expected 14 blueprints');
  assert.equal(manifest.counts.with3D, 14, 'Expected 14 templates with 3D rig support');

  const manifestFile = path.join(tmpDir, 'manifest.json');
  assert.ok(fs.existsSync(manifestFile), 'manifest.json must exist');
  const parsed = JSON.parse(fs.readFileSync(manifestFile, 'utf8'));
  assert.equal(parsed.items.length, 14);

  const seenIds = new Set();
  const seenCodes = new Set();
  for (const item of parsed.items) {
    assert.ok(item.id && !seenIds.has(item.id), `Duplicate or missing id: ${item.id}`);
    seenIds.add(item.id);
    assert.ok(item.code && !seenCodes.has(item.code), `Duplicate or missing code: ${item.code}`);
    seenCodes.add(item.code);
    assert.ok(item.supports3D, `${item.id} must report supports3D=true`);
    assert.doesNotMatch(item.sizeLabelSample || '', /Ã—|Â°|Â·|â‰¥/, `${item.id} corrupted sizeLabel`);
    assert.ok(item.blueprintUrl, `${item.id} must expose blueprintUrl`);

    const bpPath = path.join(tmpDir, item.blueprintUrl.replace(/^\.\//, ''));
    assert.ok(fs.existsSync(bpPath), `Missing blueprint JSON for ${item.id}`);
    const bpDoc = JSON.parse(fs.readFileSync(bpPath, 'utf8'));
    assert.equal(bpDoc.id, item.id);
    assert.ok(bpDoc.blueprint && typeof bpDoc.blueprint === 'object');

    const defaults = {};
    for (const p of item.params) defaults[p.key] = p.def;
    const geom = evaluateBlueprint(bpDoc.blueprint, defaults);
    assert.ok(geom && geom.w > 0 && geom.h > 0, `Blueprint JSON failed to evaluate for ${item.id}`);

    const modPath = path.resolve(process.cwd(), item.modulePath.replace(/^\.\.\//, ''));
    assert.ok(fs.existsSync(modPath), `modulePath does not resolve for ${item.id}: ${item.modulePath}`);
  }

  console.log(`Static catalog manifest verified cleanly (${parsed.counts.total} items, ${parsed.counts.withBlueprint} blueprints, ${parsed.counts.with3D} 3D rigs)!`);
} finally {
  fs.rmSync(tmpDir, { recursive: true, force: true });
}
