# Handover Migrasi — MAHAFOLD (`C:\maha-packaging-studio`)

> **Untuk Agentic AI:** Dokumen ini berisi status eksekusi migrasi dari `C:\dppola` ke repository portofolio publik `C:\maha-packaging-studio`. Kerjakan **hanya** bagian **Belum Dilakukan (Remaining Tasks)** secara berurutan, lalu lakukan verifikasi penuh. **Jangan memodifikasi `C:\dppola`.**

---

## 1. Konteks & Target Arsitektur
- **Brand:** `MAHAFOLD` (monogram geometric **M** 3-path, menggantikan `MAHA tools` & `DP Pola`).
- **Workspace Target:** `C:\maha-packaging-studio` (Git repo baru, *zero legacy commit history*, target Public GitHub).
- **3 Modul Inti:**
  1. **Dieline Generator** (`#/dieline`, `#/dieline/:id`)
  2. **Studio Generator** (`/studio` → `tools/studio.html`)
  3. **Packaging Manager** (`#/manager`)
- **Built-in Templates:** Tepat **14 Studio Blueprints** (`rtebox`, `stebox`, `ttslbbox`, `ttalbbox`, `gableslb` [`TA-GBSL`], `gableautolock` [`TA-GBAL`], `mailerbox`, `boxtype1`, `hlsltbox`, `traydoublewall`, `trayhollowwall`, `hotdogtray` [`TB-HDT`], `paperbag`, `sleeve`). `lunchbox` dibuang.
- **Storage & Akses:** 100% client-side `localStorage` dengan namespace `mahafold_*` (tanpa login/admin gate, tanpa backend/Netlify Functions, tanpa RTU/Foodwrap/Importer).

---

## 2. Langkah yang Sudah Dilakukan (DONE)

### ✅ Langkah 1: Inisialisasi Repo & Whitelist Copy
- Folder `C:\maha-packaging-studio` dibuat dengan `git init` baru.
- File terpilih disalin dari `C:\dppola`.
- File & folder non-target sudah dibuang: `src/api.js`, `src/rtu.js`, `src/affine.js`, `src/generators/lunchbox.js`, `src/importer/`, `netlify/`, `pages/`, `backups/`, `references/`, `.env`.

### ✅ Langkah 2: Konfigurasi Repo, Build, & Deploy
- Dibuat/diedit di root: `package.json` (hanya `animejs`), `scripts/build.mjs` (salin `.htaccess`, hapus `pages`), `netlify.toml`, `.htaccess`, `.gitignore`, `LICENSE` (MIT), `README.md`.
- Terverifikasi: `npm install` dan `npm run build` sukses (exit code `0`).

### ✅ Langkah 3: Refactor Layer Data, State, Router, & 14 Generator
- `src/state.js`: `LUNCHBOX_SIZES` & `savedState.lunchbox` dihapus; default `gableautolock` (`board: 0.42`) & `hotdogtray` ditambahkan.
- `src/router.js`: Route disederhanakan ke `#/`, `#/dieline`, `#/dieline/:id`, `#/manager` (alias `#/studio/catalog`).
- `src/generators/index.js`: Field `size` & `vent` dihapus.
- `src/cutouts.js`: `WORKSPACE_CUTOUTS_STORAGE_KEY` diubah ke `'mahafold_workspace_cutouts_v1'`.
- `src/registry.js`: 14 built-in terdaftar, `gableslb` diubah ke `TA-GBSL`, kode server/API dihapus, seluruh key `localStorage` diubah ke `mahafold_*`, fungsi `resetAllLocalCatalogData()` ditambahkan.
- 14 file di `src/generators/*.js`: Komentar header internal (`DP Pola`, `Pacdora`, `references/...`, `Netlify Blobs`) sudah dibersihkan.
- Terverifikasi: `import('./src/registry.js')` memuat tepat **14** built-in generator.

### ✅ Langkah 4A & 4B: Export, i18n, Precision UX, HTML, & CSS
- `src/export.js`: Bebas `LUNCHBOX_SIZES` / `lunchbox`; komentar XML export diubah ke `MAHAFOLD`.
- `src/i18n.js`: `LANG_STORAGE_KEY = 'mahafold_lang'`, 14 entri `DEFAULT_BOX_I18N`, key RTU/Foodwrap/Admin/StudioHub/DigiQuote dihapus, teks `MAHAFOLD` & `mgr.resetSandbox*` ditambahkan.
- `src/precision-ux.js` & `src/motion.js`: Namespace diubah ke `mahafold_gesture_enabled` & `MAHAFOLD`.
- `index.html` & `styles.css`: Refactor total ke `MAHAFOLD`, Hub 3 kartu simetris (`repeat(3, minmax(0, 1fr))`), view/dialog RTU/Foodwrap/Admin/StudioHub & `#row-size` dihapus, tombol `#btn-reset-sandbox` ditambahkan.

---

## 3. Langkah yang Belum Dilakukan (TODO — Eksekusi Berurutan)

### 🔲 Langkah 4C: Refactor `src/ui.js`
1. **Hapus import mati:**
   - Hapus `import { generateDescriptorCode } from './importer/codegen.js';` (kritis, mencegah ESM 404). Pada `downloadBoxBackupJs(rec)`, gunakan `generateStudioDescriptorCode(rec)` (fallback `.json` jika tidak ada blueprint).
   - Hapus import `./api.js`, `./rtu.js`, dan seluruh pemanggilan `*Server` / `isServerBacked` / `hydrateCatalogFromServer` / `bootHydrationPromise`.
2. **De-DIGIPACK Title Block:**
   - Hapus `DIGIPACK_LOGO_PATHS` & `drawDigipackLogo(parent)`.
   - Buat `MAHAFOLD_LOGO_PATHS` & `drawMahafoldLogo(parent)` menggunakan 3 path geometric monogram **M** (`id="TB_Logo"`, class `.tb-logo`), dibungkus `<g transform="translate(...) scale(...)">` agar proporsional di slot kiri atas Title Block (`1705.206 × 142.135`).
   - Isi otomatis `#inp-tb-date` dengan tanggal hari ini saat boot.
3. **Hapus seluruh special-case lama:**
   - Hapus seluruh cabang `lunchbox`, `row-size`, `inp-size`, `row-vent`, `inp-vent`.
   - Hapus seluruh admin auth (`isAdmin`, `currentAdminUser`, `setAdminState`, `openAdminDialog`, guard `if (!isAdmin) return;`), `mgrSyncDigiquoteBtn`, serta seluruh logika RTU & Studio Hub (`#view-studio-hub`).
4. **Update Navigasi, Storage, & UX:**
   - Ganti `'dppola_theme'` → `'mahafold_theme'`.
   - Hub cards: `#hub-card-dieline` → `#/dieline`, `#hub-card-studio` → `/studio`, `#hub-card-manager` → `#/manager`.
   - Pada `#btn-mgr-edit-geom`: arahkan langsung ke `/studio?edit=<id>` (hapus fallback `tools/importer.html`).
   - Tambahkan listener `#btn-reset-sandbox`: konfirmasi (`t('mgr.resetSandboxConfirm')`) → panggil `resetAllLocalCatalogData()` → render ulang katalog & manager + toast.
   - RMB Radial Menu: 4 sektor (`DIELINE / GENERATOR`, `STUDIO / GENERATOR`, `PACKAGING / MANAGER`, `← HOME`).
   - Command Palette (`Ctrl+K`): 4 modul (`MAHAFOLD Hub`, `Dieline Generator`, `Studio Generator`, `Packaging Manager`) + daftar dielines aktif.

### 🔲 Langkah 4D: Refactor Studio Generator & 3D Viewer
1. **`tools/studio.html`:**
   - `<title>`: `MAHAFOLD — Studio Generator`.
   - Hapus `#studio-lock-gate` dan link `/tools/importer.html`.
   - Link navigasi: Back & Brand → `/#/`, Packaging Manager → `/#/manager`.
   - Ganti `dppola_theme` → `'mahafold_theme'`, `maha_lang` → `'mahafold_lang'`.
2. **`src/studio/studio-app.js`:**
   - Hapus import `../api.js` dan semua `*Server` / `serverAdminState` / `lockForm`; jalankan fit viewport & boot langsung tanpa lock gate.
   - Rename `saveToDppolaCatalog()` → `saveToCatalog()`, simpan langsung ke `localStorage`, toast `"Tersimpan ke Katalog Lokal MAHAFOLD"`.
   - Ganti `'dppola_theme'` → `'mahafold_theme'`.
3. **`src/studio/blueprint.js` & `src/studio/codegen.js`:**
   - Ganti komentar `dppola` / `DP Pola` → `MAHAFOLD`.
4. **`src/viewer3d/rigs-phase1.js` & `src/viewer3d/rigs-phase2.js`:**
   - Bersihkan dead code rig lama yang sudah tidak dipakai (`buildSnackRig`, `buildBoxSoftRig`, komentar/rig `gabletray`).

### 🔲 Langkah 5: Perbarui Test Suite & Audit Zero-Leak
1. **Buat `scripts/test-generators.mjs`:**
   - Uji seluruh 14 built-in generator dari `src/registry.js` (memastikan geometri valid, bounding box > 0, dan lolos round-trip `evaluateBlueprint`).
2. **Perbarui `scripts/test-cutouts.mjs`:**
   - Hapus pengujian `getBox('lunchbox')`; ganti/tambahkan pengujian untuk `gableautolock` dan `hotdogtray`.
3. **Perbarui `tools/test-runner.html`:**
   - Hapus test DIGIPACK 10-path, `lunchbox`, `src/importer/*`, dan `applyServerCatalogSnapshot`.
   - Tambahkan/sesuaikan test untuk 3-path `#TB_Logo path` (`MAHAFOLD`) dan `localStorage` CRUD dengan key `mahafold_*`.
4. **Jalankan Verifikasi Otomatis:**
   ```powershell
   npm run build
   npm run test:generators
   npm run test:studio
   npm run test:cutouts
   ```
5. **Audit Zero-Leak (Automated Grep):**
   Scan seluruh file di `C:\maha-packaging-studio` (kecuali `node_modules/` & `.git/`). Keyword berikut harus **0 temuan**:
   `digipack`, `digiquote`, `dppola`, `dp pola`, `gdrive`, `publish-gdrive`, `pacdora`, `references/`, `netlify blobs`, `maha_workspace`, `rtu`, `foodwrap`, `importer`, `lunchbox`, `LUNCHBOX_SIZES`, `MAHA tools`, `admin-login`, `studio-lock-gate`.

### 🔲 Langkah 6: QA Browser, Commit, & Deploy
- Serve `dist/` secara lokal, buka `/tools/test-runner.html` (pastikan 100% PASS) dan cek manual Hub (`#/`), Catalog (`#/dieline` — 14 template), Editor 2D/3D + Export SVG/PDF (logo M di Title Block), Studio (`/studio`), dan Manager (`#/manager` + Reset Local Data).
- Lakukan initial commit bersih di `C:\maha-packaging-studio`, push ke repository GitHub publik baru, lalu hubungkan ke Netlify (`npm run build`, publish `dist`).