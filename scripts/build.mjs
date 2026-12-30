import fs from 'node:fs';
import path from 'node:path';
import { buildCatalog } from './build-catalog.mjs';

const root = process.cwd();
const distDir = path.join(root, 'dist');

fs.rmSync(distDir, { recursive: true, force: true });
fs.mkdirSync(distDir, { recursive: true });

const STATIC_FILES = ['index.html', 'styles.css', 'tokens.css', 'favicon.svg', '.htaccess'];
const STATIC_DIRS = ['src', 'tools'];

const animeVendorSrc = path.join(root, 'node_modules/animejs/dist/bundles/anime.esm.min.js');
if (fs.existsSync(animeVendorSrc)) {
  const vendorDir = path.join(root, 'src', 'vendor');
  fs.mkdirSync(vendorDir, { recursive: true });
  fs.copyFileSync(animeVendorSrc, path.join(vendorDir, 'anime.esm.min.js'));
}

for (const file of STATIC_FILES) {
  const srcPath = path.join(root, file);
  if (fs.existsSync(srcPath)) {
    fs.copyFileSync(srcPath, path.join(distDir, file));
  }
}

for (const dir of STATIC_DIRS) {
  const srcDir = path.join(root, dir);
  if (fs.existsSync(srcDir)) {
    fs.cpSync(srcDir, path.join(distDir, dir), { recursive: true });
  }
}

const manifest = await buildCatalog({ outDir: path.join(distDir, 'catalog') });
console.log(
  `Built static catalog (${manifest.counts.total} items, ` +
  `${manifest.counts.withBlueprint} blueprints, ${manifest.counts.with3D} 3D rigs)`
);
console.log('Built static publish directory:', distDir);
