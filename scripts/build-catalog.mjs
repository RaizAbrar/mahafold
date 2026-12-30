import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { DEFAULT_FILING_META, CATALOG_CATEGORIES, getBoxCategoryGroup } from '../src/registry.js';
import { get3DRigInfo } from '../src/viewer3d/rigs-index.js';

const root = process.cwd();
const generatorsDir = path.join(root, 'src', 'generators');

export async function buildCatalog({ outDir = path.join(root, 'dist', 'catalog') } = {}) {
  const pkg = JSON.parse(fs.readFileSync(path.join(root, 'package.json'), 'utf8'));
  const blueprintsDir = path.join(outDir, 'blueprints');

  fs.rmSync(outDir, { recursive: true, force: true });
  fs.mkdirSync(blueprintsDir, { recursive: true });

  const files = fs.readdirSync(generatorsDir)
    .filter(name => name.endsWith('.js') && name !== 'index.js')
    .sort((a, b) => a.localeCompare(b));

  const seenIds = new Set();
  const seenCodes = new Set();
  const items = [];

  for (const file of files) {
    const filePath = path.join(generatorsDir, file);
    const mod = await import(pathToFileURL(filePath).href);
    const desc = mod.default || Object.values(mod).find(v => v && typeof v === 'object' && v.id && typeof v.geometry === 'function');
    if (!desc?.id) {
      throw new Error(`Generator module '${file}' does not export a valid descriptor`);
    }
    if (seenIds.has(desc.id)) {
      throw new Error(`Duplicate generator id '${desc.id}' in '${file}'`);
    }
    seenIds.add(desc.id);

    const meta = DEFAULT_FILING_META[desc.id] || {};
    const code = meta.code || desc.id.toUpperCase();
    if (seenCodes.has(code)) {
      throw new Error(`Duplicate catalog filing code '${code}' for '${desc.id}'`);
    }
    seenCodes.add(code);

    const category = getBoxCategoryGroup(desc);
    const rigInfo = get3DRigInfo(desc.id);
    const blueprint = desc.blueprint && typeof desc.blueprint === 'object' ? desc.blueprint : null;
    const blueprintRel = blueprint ? `./blueprints/${desc.id}.json` : null;

    if (blueprint) {
      const bpPayload = {
        schemaVersion: 1,
        id: desc.id,
        code,
        label: desc.label || desc.id,
        blueprint
      };
      fs.writeFileSync(
        path.join(blueprintsDir, `${desc.id}.json`),
        JSON.stringify(bpPayload, null, 2) + '\n',
        'utf8'
      );
    }

    items.push({
      id: desc.id,
      code,
      customId: meta.customId || desc.id,
      category,
      label: desc.label || desc.id,
      labelId: desc.labelId || meta.labelId || '',
      role: desc.role || meta.role || '',
      roleId: desc.roleId || meta.roleId || '',
      keywords: String(desc.keywords || ''),
      bleedMode: desc.bleedMode === 'bbox' ? 'bbox' : 'offset',
      supports3D: rigInfo.supported,
      rigSource: rigInfo.source,
      sizeLabelSample: desc.sizeLabel ? desc.sizeLabel({ L: 120, W: 80, H: 60 }) : '',
      params: Array.isArray(desc.params) ? desc.params : [],
      features: Array.isArray(desc.features) ? desc.features : [],
      constraints: Array.isArray(desc.constraints) ? desc.constraints : [],
      icon: typeof desc.icon === 'string' ? desc.icon : '',
      blueprintUrl: blueprintRel,
      modulePath: `../src/generators/${file}`
    });
  }

  const manifest = {
    schemaVersion: 1,
    source: 'mahafold',
    version: pkg.version || '1.0.0',
    categories: CATALOG_CATEGORIES,
    counts: {
      total: items.length,
      withBlueprint: items.filter(i => Boolean(i.blueprintUrl)).length,
      with3D: items.filter(i => i.supports3D).length
    },
    items
  };

  fs.writeFileSync(
    path.join(outDir, 'manifest.json'),
    JSON.stringify(manifest, null, 2) + '\n',
    'utf8'
  );

  return manifest;
}

const isMain = process.argv[1] && path.resolve(process.argv[1]) === path.resolve(import.meta.filename);
if (isMain) {
  const manifest = await buildCatalog();
  console.log(
    `Built static catalog manifest (${manifest.counts.total} items, ` +
    `${manifest.counts.withBlueprint} blueprints, ${manifest.counts.with3D} 3D rigs) -> dist/catalog/manifest.json`
  );
}
