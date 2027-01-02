/**
 * MAHAFOLD — Lightweight Bilingual (EN | ID) i18n & Localized Packaging Metadata
 * Node-safe and browser-reactive. Default language: 'en'.
 */

export const LANG_STORAGE_KEY = 'mahafold_lang';

export const DEFAULT_BOX_I18N = {
  rtebox: { labelId: 'Kotak RTE', roleId: 'TYPE-A' },
  stebox: { labelId: 'Kotak STE', roleId: 'TYPE-A' },
  ttslbbox: { labelId: 'Kotak TT-SLB', roleId: 'TYPE-A' },
  ttalbbox: { labelId: 'Kotak TT-ALB', roleId: 'TYPE-A' },
  gableslb: { labelId: 'Gable Kunci Snap', roleId: 'TYPE-A' },
  gableautolock: { labelId: 'Gable Box Auto-Lock', roleId: 'TYPE-A' },
  mailerbox: { labelId: 'Kotak Mailer', roleId: 'TYPE-B' },
  boxtype1: { labelId: 'Box Engsel Lem (6)', roleId: 'TYPE-B' },
  hlsltbox: { labelId: 'Box Engsel Kait Tab (6)', roleId: 'TYPE-B' },
  traydoublewall: { labelId: 'Tray Lipat Ganda', roleId: 'TYPE-B' },
  trayhollowwall: { labelId: 'Tray Dinding Berongga', roleId: 'TYPE-B' },
  hotdogtray: { labelId: 'Tray Hot Dog', roleId: 'TYPE-B' },
  paperbag: { labelId: 'Tas Kertas', roleId: 'TYPE-D' },
  sleeve: { labelId: 'Sabuk Kemasan', roleId: 'TYPE-D' }
};

export const DICT = {
  en: {
    // Global chrome & navigation
    'nav.backHub': 'MAHAFOLD',
    'nav.backCatalog': 'Catalog',
    'nav.themeLight': 'Theme: Light',
    'nav.themeDark': 'Theme: Dark',

    // Hub (#/)
    'hub.subtitle': 'Parametric Packaging Engineering Suite',
    'hub.dielineTitle': 'Dieline Generator',
    'hub.dielineDesc': 'Production-ready 2D & 3D parametric packaging dielines',
    'hub.studioTitle': 'Studio Generator',
    'hub.studioDesc': 'Visual parametric Blueprint CAD v2 builder & stress tester',
    'hub.managerTitle': 'Packaging Manager',
    'hub.managerDesc': 'Edit EN/ID metadata, custom SVG icons, and local sandbox catalog',
    'hub.statusLine': 'SELECT WORKSPACE MODULE ■',

    // Dieline Catalog (#/dieline)
    'catalog.titleTop': 'DIELINE',
    'catalog.titleBottom': 'GENERATOR',
    'catalog.searchPlaceholder': 'SEARCH PACKAGING NAME, ID, OR TYPE...',
    'catalog.count': '{count} SPECIMENS',
    'catalog.empty': 'No matching packaging templates found.',
    'sort.default': 'Default Order',
    'sort.updated': 'Recently Updated',
    'sort.az': 'Name (A → Z)',
    'sort.za': 'Name (Z → A)',
    'sort.category': 'Category',
    'editor.undo': 'Undo (Ctrl+Z)',
    'editor.redo': 'Redo (Ctrl+Y)',
    'catalog.cat.ALL': 'All',
    'catalog.cat.CARTON': 'Carton',
    'catalog.cat.TRAY': 'Tray',
    'catalog.cat.GABLE': 'Gable',
    'catalog.cat.CARRIER': 'Bag & Wrap',
    'catalog.cat.CUSTOM': 'Custom',

    // Generator Workspace (#/dieline/:id)
    'editor.sub': 'generator',
    'editor.switchBox': 'Switch packaging template',
    'editor.exportBtn': 'Export',
    'editor.copySvg': 'Copy SVG',
    'editor.copiedSvg': 'Copied ■',
    'editor.toggleTools': 'Tools',
    'editor.sidebarTitle': 'Parameters & Tools',
    'editor.secDims': 'Inner Dimensions',
    'editor.lenL': 'Length (L)',
    'editor.widW': 'Width (W)',
    'editor.heiH': 'Height (H)',
    'editor.secBleed': 'Bleed & Features',
    'editor.bleed': 'Bleed',
    'editor.topFold': 'Top Fold',
    'editor.rimWidth': 'Rim Width (T)',
    'editor.withHandle': 'With Handle Hole',
    'editor.holeWidth': 'Hole Width',
    'editor.holeHeight': 'Hole Height',
    'editor.sec3d': '3D Material',
    'editor.boardCaliper': 'Board Caliper',
    'editor.secDisplay': 'Display Options',
    'editor.showCut': 'Show Cut Lines',
    'editor.showFold': 'Show Fold Lines',
    'editor.showBleed': 'Show Bleed Zone',
    'editor.showDims': 'Show Dimensions',
    'editor.showLabels': 'Show Panel Labels',
    'editor.showTb': 'Show Title Block',
    'editor.previewBoard': 'Preview Board',
    'editor.netOpen': 'Net Open',
    'editor.gross': 'Gross',
    'editor.unsupported3dTag': '3D / NOT AVAILABLE',
    'editor.unsupported3dMsg': '3D folding preview supports built-in parametric carton rigs. This template operates in 2D dieline mode.',
    'editor.return2d': 'Return to 2D Dieline',
    'editor.foldLabel': 'Fold',
    'editor.isoView': 'Iso View',
    'editor.clashClear': 'Clear',
    'editor.snapBtn': 'Snap to Valid Dimensions',
    'editor.secCutouts': 'Cutouts / Holes',
    'editor.cutClear': 'Clear',
    'editor.cutAddCircle': 'Add circle hole',
    'editor.cutAddStadium': 'Add capsule hole',
    'editor.cutAddRect': 'Add rectangle hole',
    'editor.cutAddRound': 'Add rounded rectangle window',
    'editor.cutShapeCircle': 'Circle',
    'editor.cutShapeStadium': 'Capsule',
    'editor.cutShapeRect': 'Rect',
    'editor.cutShapeRound': 'Round',
    'editor.cutEmpty': 'Click a shape above to add a window or vent hole.',
    'editor.cutShapeLbl': 'Shape',
    'editor.cutPanelLbl': 'Target Panel',
    'editor.cutDia': 'Diameter',
    'editor.cutW': 'Width',
    'editor.cutH': 'Height',
    'editor.cutR': 'Radius',
    'editor.cutRotateLbl': 'Orient',
    'editor.cutOffX': 'Offset X',
    'editor.cutOffY': 'Offset Y',
    'editor.cutCenterX': 'Center X',
    'editor.cutCenterY': 'Center Y',
    'editor.cutCenterAll': 'Center All',
    'editor.cutPatternHead': 'Vent / Grid Pattern',
    'editor.cutCols': 'Cols',
    'editor.cutRows': 'Rows',
    'editor.cutGapX': 'Gap X',
    'editor.cutGapY': 'Gap Y',
    'editor.cutWarnNear': 'Clearance {mm} mm (< 5 mm safe margin from fold/edge).',
    'editor.cutWarnOverflow': 'Cutout extends outside {panel} boundary ({mm} mm).',
    'editor.cutDup': 'Duplicate cutout',
    'editor.cutDel': 'Delete cutout',

    // Export Modal
    'export.title': 'EXPORT',
    'export.displayHead': 'Display Options',
    'export.tbHead': 'Title Block Record',
    'export.tbItem': 'Item',
    'export.tbBrand': 'Brand',
    'export.tbMaterial': 'Material',
    'export.tbSize': 'Size (Close / Open)',
    'export.tbOverridden': 'CUSTOM',
    'export.tbResetAuto': 'Reset Auto',
    'export.tbColor': 'Color',
    'export.tbQty': 'Quantity',
    'export.tbFinishing': 'Finishing',
    'export.tbDrawing': 'Drawing By',
    'export.tbDate': 'Date',
    'export.inkSwatches': 'Ink Swatches (6 Slots)',
    'export.presetSpot': '1 Spot',
    'export.presetCmyk': 'CMYK',
    'export.presetClear': 'Clear',
    'export.cancel': 'Cancel',
    'export.downloadSvg': 'Download SVG',
    'export.downloadPdf': 'Download PDF',
    'export.fileLabel': 'Output File',

    // Packaging Manager (#/manager)
    'mgr.tag': 'MOD-03 / PACKAGING MANAGER',
    'mgr.title': 'Packaging Metadata & Registry',
    'mgr.restoreBtn': 'Restore Default Templates ({count})',
    'mgr.resetSandbox': 'Reset Local Data',
    'mgr.resetSandboxConfirm': 'Reset all local custom templates, edits, icons, and cutouts back to the 14 default MAHAFOLD templates?',
    'mgr.resetSandboxToast': 'Local catalog reset to 14 default templates.',
    'mgr.searchPlaceholder': 'Search by EN/ID name, code, or ID...',
    'mgr.filterAll': 'All',
    'mgr.filterBuiltin': 'Built-in',
    'mgr.filterCustom': 'Custom',
    'mgr.badgeBuiltin': 'BUILT-IN',
    'mgr.badgeCustom': 'CUSTOM',
    'mgr.secIdentity': 'Bilingual Packaging Identity',
    'mgr.nameEn': 'Packaging Name (EN)',
    'mgr.nameId': 'Nama Kemasan (ID)',
    'mgr.typeEn': 'Packaging Type (EN)',
    'mgr.typeId': 'Tipe Kemasan (ID)',
    'mgr.codeUniversal': 'Packaging Code (Universal)',
    'mgr.idUniversal': 'Technical ID (Universal)',
    'mgr.saveMeta': 'Save Metadata',
    'mgr.resetMeta': 'Reset to Default',
    'mgr.openGenerator': 'Open in Dieline Generator',
    'mgr.editGeometry': 'Edit Geometry',
    'mgr.open3dManager': '3D Manager',
    'mgr.backToList': '← Back to List',
    'mgr3d.tag': 'MOD-06 / 3D MANAGER',
    'mgr3d.title': '3D Fold Rig Manager',
    'mgr3d.openStudioTop': 'Open 3D Studio',
    'mgr3d.searchPlaceholder': 'Search packaging 3D rigs...',
    'mgr3d.filterAll': 'All',
    'mgr3d.filterLegacy': 'Legacy',
    'mgr3d.filterAuto': 'Auto-Rig',
    'mgr3d.filterNone': 'No 3D',
    'mgr3d.badgeLegacy': 'LEGACY RIG',
    'mgr3d.badgeAuto': 'AUTO-RIG',
    'mgr3d.badgeAutoCustom': 'AUTO-RIG + OVERRIDES',
    'mgr3d.badgeNone': 'NO 3D RIG',
    'mgr3d.openStudio': 'Open in 3D Studio →',
    'mgr3d.resetOverride': 'Reset Local 3D Overrides',
    'mgr3d.secMode': '3D Rig Engine Mode',
    'mgr3d.modeDesc': 'This template has both a hand-crafted Legacy Rig and a parametric STUDIO_BLUEPRINT. Choose which engine drives the 3D viewer locally.',
    'mgr3d.useLegacy': 'Legacy Hand-Crafted Rig',
    'mgr3d.useAuto': 'Blueprint Auto-Rig',
    'mgr3d.secDiag': 'Auto-Rig Kinematic Diagnostics',
    'mgr3d.noBlueprintMsg': 'This template uses a legacy JS generator without STUDIO_BLUEPRINT.',
    'mgr3d.topo': 'Topology',
    'mgr3d.root': 'Root Panel',
    'mgr3d.panels': 'Panels',
    'mgr3d.flaps': 'Flaps',
    'mgr3d.slits': 'Slits',
    'mgr3d.overrides': 'Local Overrides',
    'mgr3d.diagOk': 'KINEMATIC TREE VALID · 0 WARNINGS ■',
    'mgr3d.empty': 'No matching 3D templates.',
    'mgr3d.modeSaved': '3D Rig engine mode updated locally.',
    'mgr3d.resetDone': 'Local 3D overrides cleared.',
    'pkg.importBtn': 'Import .mahafold.json',
    'pkg.exportBtn': 'Export .mahafold.json',
    'pkg.imported': 'Imported template "{label}" ({id}).',
    'pkg.exported': 'Exported "{id}.mahafold.json".',
    'pkg.dropTitle': 'DROP .MAHAFOLD.JSON TO IMPORT',
    'pkg.dropHint': 'Single or multiple template files supported',
    'pkg.openTemplate': 'Open Template →',
    'pkg.batchDone': 'Imported {count} template(s).',
    'pkg.batchPartial': 'Imported {ok} of {total} file(s) ({skipped} skipped, {failed} failed).',
    'pkg.noJsonDropped': 'No .json template files detected.',
    'pkg.conflictTag': 'SYS / ID CONFLICT',
    'pkg.conflictTitle': 'Template Already Exists',
    'pkg.conflictDesc': 'ID "{id}" is already saved as "{existing}". Choose how to import "{label}".',
    'pkg.conflictApplyAll': 'Apply choice to all remaining conflicts in this batch',
    'pkg.conflictOverwrite': 'Overwrite',
    'pkg.conflictKeepBoth': 'Keep Both',
    'pkg.conflictSkip': 'Skip',
    'pkg.remoteTag': 'SYS / EXTERNAL PACKAGE',
    'pkg.remoteTitle': 'Import Template Package?',
    'pkg.remoteDesc': 'Fetch and validate a .mahafold.json package from {origin}?',
    'pkg.remoteConfirm': 'Fetch & Import',
    'pkg.remoteInvalidUrl': 'Only HTTPS template package URLs are allowed.',
    'pkg.remoteFetchFail': 'Failed to download template package ({status}).',
    'mgr.secIcon': 'Specimen SVG Icon',
    'mgr.changeIcon': 'Update SVG Icon',
    'mgr.resetIcon': 'Reset Default Icon',
    'mgr.secDanger': 'Destructive Action',
    'mgr.dangerDesc': 'Hide built-in template from catalog or permanently delete custom dieline.',
    'mgr.deleteBtn': 'Delete Packaging...',
    'mgr.savedToast': 'Packaging metadata saved.',
    'mgr.resetToast': 'Metadata restored to default.',

    // Dialogs
    'del.tag': 'SYS / DESTRUCTIVE',
    'del.titlePrefix': 'Delete Dieline',
    'del.desc': 'This removes the specimen from the active catalog. Previously exported SVG and PDF files are unaffected.',
    'del.backup': 'Download backup (.js)',
    'del.hint': 'Press and hold the delete button for 1.5 seconds to confirm.',
    'del.holdBtn': 'Hold to Delete (1.5s)',
    'del.cancel': 'Cancel',

    'icon.tag': 'SPEC / SVG ICON',
    'icon.titlePrefix': 'Update Icon',
    'icon.desc': 'Upload an .svg file or paste raw SVG markup. Stroke and fill colors automatically adapt to light, dark, and active themes.',
    'icon.dropLabel': 'Choose or drag .SVG file here',
    'icon.save': 'Save Icon',
    'icon.reset': 'Reset Default',
    'icon.cancel': 'Cancel',

    // Status messages
    'status.copiedSvg': 'Production SVG copied to clipboard',
    'status.copyFailed': 'Clipboard copy failed',
    'status.svgExported': 'SVG Exported Successfully',
    'status.pdfGenerating': 'Generating PDF...',
    'status.pdfExported': 'PDF Exported Successfully',
    'status.pdfError': 'Error generating PDF',
    'status.mode2d': '2D Dieline Active',
    'status.mode3d': '3D Preview Active',
    'status.restored': 'Default templates restored.'
  },

  id: {
    // Global chrome & navigation
    'nav.backHub': 'MAHAFOLD',
    'nav.backCatalog': 'Katalog',
    'nav.themeLight': 'Tema: Terang',
    'nav.themeDark': 'Tema: Gelap',

    // Hub (#/)
    'hub.subtitle': 'Suite Rekayasa Kemasan Parametrik',
    'hub.dielineTitle': 'Dieline Generator',
    'hub.dielineDesc': 'Generator pola dieline kemasan 2D & 3D siap produksi',
    'hub.studioTitle': 'Studio Generator',
    'hub.studioDesc': 'Editor Blueprint CAD parametrik visual & uji stres dimensi',
    'hub.managerTitle': 'Packaging Manager',
    'hub.managerDesc': 'Kelola metadata EN/ID, ikon SVG kustom, dan katalog lokal',
    'hub.statusLine': 'PILIH MODUL KERJA ■',

    // Dieline Catalog (#/dieline)
    'catalog.titleTop': 'DIELINE',
    'catalog.titleBottom': 'GENERATOR',
    'catalog.searchPlaceholder': 'CARI NAMA KEMASAN, ID, ATAU TIPE...',
    'catalog.count': '{count} POLA',
    'catalog.empty': 'Tidak ada template kemasan yang cocok.',
    'sort.default': 'Urutan Bawaan',
    'sort.updated': 'Terbaru Diperbarui',
    'sort.az': 'Nama (A → Z)',
    'sort.za': 'Nama (Z → A)',
    'sort.category': 'Kategori',
    'editor.undo': 'Urungkan (Ctrl+Z)',
    'editor.redo': 'Ulangi (Ctrl+Y)',
    'catalog.cat.ALL': 'Semua',
    'catalog.cat.CARTON': 'Karton',
    'catalog.cat.TRAY': 'Nampan',
    'catalog.cat.GABLE': 'Gable',
    'catalog.cat.CARRIER': 'Tas & Sleeve',
    'catalog.cat.CUSTOM': 'Kustom',

    // Generator Workspace (#/dieline/:id)
    'editor.sub': 'generator',
    'editor.switchBox': 'Ganti template kemasan',
    'editor.exportBtn': 'Ekspor',
    'editor.copySvg': 'Salin SVG',
    'editor.copiedSvg': 'Tersalin ■',
    'editor.toggleTools': 'Alat',
    'editor.sidebarTitle': 'Parameter & Alat',
    'editor.secDims': 'Dimensi Dalam',
    'editor.lenL': 'Panjang (L)',
    'editor.widW': 'Lebar (W)',
    'editor.heiH': 'Tinggi (H)',
    'editor.secBleed': 'Bleed & Fitur',
    'editor.bleed': 'Bleed',
    'editor.topFold': 'Lipatan Atas',
    'editor.rimWidth': 'Lebar Bibir (T)',
    'editor.withHandle': 'Dengan Lubang Pegangan',
    'editor.holeWidth': 'Lebar Lubang',
    'editor.holeHeight': 'Tinggi Lubang',
    'editor.sec3d': 'Material 3D',
    'editor.boardCaliper': 'Tebal Kertas',
    'editor.secDisplay': 'Opsi Tampilan',
    'editor.showCut': 'Garis Potong (Cut)',
    'editor.showFold': 'Garis Lipat (Fold)',
    'editor.showBleed': 'Area Bleed',
    'editor.showDims': 'Ukuran Dimensi',
    'editor.showLabels': 'Label Panel',
    'editor.showTb': 'Kepala Gambar (Title Block)',
    'editor.previewBoard': 'Warna Kertas',
    'editor.netOpen': 'Ukuran Buka',
    'editor.gross': 'Kotor',
    'editor.unsupported3dTag': '3D / TIDAK TERSEDIA',
    'editor.unsupported3dMsg': 'Pratinjau lipatan 3D mendukung rig karton parametrik bawaan. Template ini berjalan pada mode dieline 2D.',
    'editor.return2d': 'Kembali ke Dieline 2D',
    'editor.foldLabel': 'Lipat',
    'editor.isoView': 'Kamera Iso',
    'editor.clashClear': 'Aman',
    'editor.snapBtn': 'Sesuaikan ke Ukuran Valid',
    'editor.secCutouts': 'Lubang / Cutouts',
    'editor.cutClear': 'Hapus Semua',
    'editor.cutAddCircle': 'Tambah lubang lingkaran',
    'editor.cutAddStadium': 'Tambah lubang kapsul',
    'editor.cutAddRect': 'Tambah lubang persegi',
    'editor.cutAddRound': 'Tambah jendela sudut membulat',
    'editor.cutShapeCircle': 'Lingkaran',
    'editor.cutShapeStadium': 'Kapsul',
    'editor.cutShapeRect': 'Persegi',
    'editor.cutShapeRound': 'Round Rect',
    'editor.cutEmpty': 'Klik bentuk di atas untuk menambah window atau lubang ventilasi.',
    'editor.cutShapeLbl': 'Bentuk',
    'editor.cutPanelLbl': 'Panel Target',
    'editor.cutDia': 'Diameter',
    'editor.cutW': 'Lebar',
    'editor.cutH': 'Tinggi',
    'editor.cutR': 'Radius',
    'editor.cutRotateLbl': 'Orientasi',
    'editor.cutOffX': 'Geser X',
    'editor.cutOffY': 'Geser Y',
    'editor.cutCenterX': 'Tengah X',
    'editor.cutCenterY': 'Tengah Y',
    'editor.cutCenterAll': 'Tengah Penuh',
    'editor.cutPatternHead': 'Pola Ventilasi / Grid',
    'editor.cutCols': 'Kolom',
    'editor.cutRows': 'Baris',
    'editor.cutGapX': 'Jarak X',
    'editor.cutGapY': 'Jarak Y',
    'editor.cutWarnNear': 'Jarak ke lipatan hanya {mm} mm (< 5 mm batas aman).',
    'editor.cutWarnOverflow': 'Lubang melewati batas panel {panel} ({mm} mm).',
    'editor.cutDup': 'Duplikat lubang',
    'editor.cutDel': 'Hapus lubang',

    // Export Modal
    'export.title': 'EKSPOR',
    'export.displayHead': 'Opsi Tampilan',
    'export.tbHead': 'Data Kepala Gambar',
    'export.tbItem': 'Item',
    'export.tbBrand': 'Merek (Brand)',
    'export.tbMaterial': 'Bahan (Material)',
    'export.tbSize': 'Ukuran (Tutup / Buka)',
    'export.tbOverridden': 'MANUAL',
    'export.tbResetAuto': 'Reset Otomatis',
    'export.tbColor': 'Warna Cetak',
    'export.tbQty': 'Kuantitas',
    'export.tbFinishing': 'Finishing',
    'export.tbDrawing': 'Digambar Oleh',
    'export.tbDate': 'Tanggal',
    'export.inkSwatches': 'Slot Tinta (6 Warna)',
    'export.presetSpot': '1 Spot',
    'export.presetCmyk': 'CMYK',
    'export.presetClear': 'Kosongkan',
    'export.cancel': 'Batal',
    'export.downloadSvg': 'Unduh SVG',
    'export.downloadPdf': 'Unduh PDF',
    'export.fileLabel': 'Nama File',

    // Packaging Manager (#/manager)
    'mgr.tag': 'MOD-03 / MANAJER KEMASAN',
    'mgr.title': 'Metadata & Registri Kemasan',
    'mgr.restoreBtn': 'Pulihkan Template Bawaan ({count})',
    'mgr.resetSandbox': 'Reset Data Lokal',
    'mgr.resetSandboxConfirm': 'Reset seluruh template kustom, edit metadata, ikon, dan lubang di browser ini kembali ke 14 template bawaan MAHAFOLD?',
    'mgr.resetSandboxToast': 'Katalog lokal direset ke 14 template bawaan.',
    'mgr.searchPlaceholder': 'Cari nama EN/ID, kode, atau ID...',
    'mgr.filterAll': 'Semua',
    'mgr.filterBuiltin': 'Bawaan',
    'mgr.filterCustom': 'Kustom',
    'mgr.badgeBuiltin': 'BAWAAN',
    'mgr.badgeCustom': 'KUSTOM',
    'mgr.secIdentity': 'Identitas Kemasan Dua Bahasa',
    'mgr.nameEn': 'Nama Kemasan (Inggris / EN)',
    'mgr.nameId': 'Nama Kemasan (Indonesia / ID)',
    'mgr.typeEn': 'Tipe Kemasan (Inggris / EN)',
    'mgr.typeId': 'Tipe Kemasan (Indonesia / ID)',
    'mgr.codeUniversal': 'Kode Kemasan (Universal)',
    'mgr.idUniversal': 'ID Teknis (Universal)',
    'mgr.saveMeta': 'Simpan Perubahan',
    'mgr.resetMeta': 'Reset ke Bawaan',
    'mgr.openGenerator': 'Buka di Dieline Generator',
    'mgr.editGeometry': 'Edit Geometri',
    'mgr.open3dManager': 'Manajer 3D',
    'mgr.backToList': '← Kembali ke Daftar',
    'mgr3d.tag': 'MOD-06 / MANAJER 3D',
    'mgr3d.title': 'Manajer Rig Lipat 3D',
    'mgr3d.openStudioTop': 'Buka 3D Studio',
    'mgr3d.searchPlaceholder': 'Cari rig 3D kemasan...',
    'mgr3d.filterAll': 'Semua',
    'mgr3d.filterLegacy': 'Legacy',
    'mgr3d.filterAuto': 'Auto-Rig',
    'mgr3d.filterNone': 'Tanpa 3D',
    'mgr3d.badgeLegacy': 'RIG LEGACY',
    'mgr3d.badgeAuto': 'AUTO-RIG',
    'mgr3d.badgeAutoCustom': 'AUTO-RIG + KUSTOM',
    'mgr3d.badgeNone': 'BELUM ADA 3D',
    'mgr3d.openStudio': 'Buka di 3D Studio →',
    'mgr3d.resetOverride': 'Reset Override 3D Lokal',
    'mgr3d.secMode': 'Mode Mesin Rig 3D',
    'mgr3d.modeDesc': 'Template ini memiliki Rig Legacy manual dan STUDIO_BLUEPRINT parametrik. Pilih mesin 3D yang dipakai secara lokal.',
    'mgr3d.useLegacy': 'Rig Legacy Manual',
    'mgr3d.useAuto': 'Blueprint Auto-Rig',
    'mgr3d.secDiag': 'Diagnostik Kinematik Auto-Rig',
    'mgr3d.noBlueprintMsg': 'Template ini memakai generator JS lama tanpa STUDIO_BLUEPRINT.',
    'mgr3d.topo': 'Topologi',
    'mgr3d.root': 'Panel Induk',
    'mgr3d.panels': 'Panel',
    'mgr3d.flaps': 'Flap',
    'mgr3d.slits': 'Slit',
    'mgr3d.overrides': 'Override Lokal',
    'mgr3d.diagOk': 'POHON KINEMATIK VALID · 0 PERINGATAN ■',
    'mgr3d.empty': 'Tidak ada template 3D yang cocok.',
    'mgr3d.modeSaved': 'Mode mesin Rig 3D diperbarui secara lokal.',
    'mgr3d.resetDone': 'Override 3D lokal dibersihkan.',
    'pkg.importBtn': 'Impor .mahafold.json',
    'pkg.exportBtn': 'Ekspor .mahafold.json',
    'pkg.imported': 'Template "{label}" ({id}) berhasil diimpor.',
    'pkg.exported': 'Berhasil mengekspor "{id}.mahafold.json".',
    'pkg.dropTitle': 'LEPAS FILE .MAHAFOLD.JSON UNTUK IMPOR',
    'pkg.dropHint': 'Mendukung satu atau beberapa file sekaligus',
    'pkg.openTemplate': 'Buka Template →',
    'pkg.batchDone': '{count} template berhasil diimpor.',
    'pkg.batchPartial': 'Berhasil impor {ok} dari {total} file ({skipped} dilewati, {failed} gagal).',
    'pkg.noJsonDropped': 'Tidak ada file template .json yang terdeteksi.',
    'pkg.conflictTag': 'SYS / KONFLIK ID',
    'pkg.conflictTitle': 'Template Sudah Ada',
    'pkg.conflictDesc': 'ID "{id}" sudah tersimpan sebagai "{existing}". Pilih cara mengimpor "{label}".',
    'pkg.conflictApplyAll': 'Terapkan pilihan ke semua konflik tersisa',
    'pkg.conflictOverwrite': 'Timpa',
    'pkg.conflictKeepBoth': 'Simpan Keduanya',
    'pkg.conflictSkip': 'Lewati',
    'pkg.remoteTag': 'SYS / PAKET EKSTERNAL',
    'pkg.remoteTitle': 'Impor Paket Template?',
    'pkg.remoteDesc': 'Unduh dan validasi paket .mahafold.json dari {origin}?',
    'pkg.remoteConfirm': 'Unduh & Impor',
    'pkg.remoteInvalidUrl': 'Hanya URL paket template HTTPS yang diizinkan.',
    'pkg.remoteFetchFail': 'Gagal mengunduh paket template ({status}).',
    'mgr.secIcon': 'Ikon SVG Kemasan',
    'mgr.changeIcon': 'Ubah Ikon SVG',
    'mgr.resetIcon': 'Reset Ikon Bawaan',
    'mgr.secDanger': 'Tindakan Berbahaya',
    'mgr.dangerDesc': 'Sembunyikan template bawaan dari katalog atau hapus permanen dieline kustom.',
    'mgr.deleteBtn': 'Hapus Kemasan...',
    'mgr.savedToast': 'Metadata kemasan berhasil disimpan.',
    'mgr.resetToast': 'Metadata dikembalikan ke bawaan.',

    // Dialogs
    'del.tag': 'SYS / HAPUS DATA',
    'del.titlePrefix': 'Hapus Dieline',
    'del.desc': 'Tindakan ini menghapus pola dari katalog aktif. File SVG dan PDF yang sudah pernah diekspor tetap aman.',
    'del.backup': 'Unduh cadangan (.js)',
    'del.hint': 'Tekan dan tahan tombol hapus selama 1,5 detik untuk konfirmasi.',
    'del.holdBtn': 'Tahan untuk Hapus (1.5s)',
    'del.cancel': 'Batal',

    'icon.tag': 'SPEC / IKON SVG',
    'icon.titlePrefix': 'Perbarui Ikon',
    'icon.desc': 'Unggah file .svg atau tempel kode SVG. Warna garis dan bidang otomatis menyesuaikan tema terang, gelap, dan aktif.',
    'icon.dropLabel': 'Pilih atau tarik file .SVG ke sini',
    'icon.save': 'Simpan Ikon',
    'icon.reset': 'Reset Bawaan',
    'icon.cancel': 'Batal',

    // Status messages
    'status.copiedSvg': 'SVG produksi berhasil disalin ke clipboard',
    'status.copyFailed': 'Gagal menyalin ke clipboard',
    'status.svgExported': 'SVG Berhasil Diekspor',
    'status.pdfGenerating': 'Membuat PDF...',
    'status.pdfExported': 'PDF Berhasil Diekspor',
    'status.pdfError': 'Gagal membuat PDF',
    'status.mode2d': 'Mode Dieline 2D Aktif',
    'status.mode3d': 'Pratinjau 3D Aktif',
    'status.restored': 'Template bawaan dipulihkan.'
  }
};

let currentLang = 'en';

try {
  if (typeof localStorage !== 'undefined') {
    const saved = localStorage.getItem(LANG_STORAGE_KEY);
    if (saved === 'en' || saved === 'id') {
      currentLang = saved;
    }
  }
} catch {
  currentLang = 'en';
}

export function getLang() {
  return currentLang;
}

export function extendDict(extra) {
  if (!extra || typeof extra !== 'object') return;
  if (extra.en && typeof extra.en === 'object') Object.assign(DICT.en, extra.en);
  if (extra.id && typeof extra.id === 'object') Object.assign(DICT.id, extra.id);
}

export function setLang(nextLang) {
  const normalized = nextLang === 'id' ? 'id' : 'en';
  currentLang = normalized;
  try {
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(LANG_STORAGE_KEY, normalized);
    }
  } catch {
    // ignore storage errors
  }
  if (typeof document !== 'undefined' && document.documentElement) {
    document.documentElement.setAttribute('lang', normalized);
    applyI18n(document);
  }
  if (typeof window !== 'undefined' && typeof CustomEvent !== 'undefined') {
    window.dispatchEvent(new CustomEvent('maha:lang-changed', { detail: { lang: normalized } }));
  }
  return normalized;
}

export function t(key, vars = {}, lang = currentLang) {
  const table = DICT[lang] || DICT.en;
  let str = table[key] ?? DICT.en[key] ?? key;
  if (vars && typeof vars === 'object') {
    for (const [k, v] of Object.entries(vars)) {
      str = str.replaceAll(`{${k}}`, String(v));
    }
  }
  return str;
}

export function applyI18n(root = typeof document !== 'undefined' ? document : null) {
  if (!root || typeof root.querySelectorAll !== 'function') return;

  root.querySelectorAll('[data-i18n]').forEach(el => {
    const key = el.getAttribute('data-i18n');
    if (key) el.textContent = t(key);
  });

  root.querySelectorAll('[data-i18n-placeholder]').forEach(el => {
    const key = el.getAttribute('data-i18n-placeholder');
    if (key) el.setAttribute('placeholder', t(key));
  });

  root.querySelectorAll('[data-i18n-title]').forEach(el => {
    const key = el.getAttribute('data-i18n-title');
    if (key) el.setAttribute('title', t(key));
  });

  root.querySelectorAll('[data-i18n-aria]').forEach(el => {
    const key = el.getAttribute('data-i18n-aria');
    if (key) el.setAttribute('aria-label', t(key));
  });

  root.querySelectorAll('[data-lang-btn]').forEach(btn => {
    const btnLang = btn.getAttribute('data-lang-btn');
    const active = btnLang === currentLang;
    btn.classList.toggle('is-active', active);
    btn.setAttribute('aria-pressed', String(active));
  });
}

export function getLocalizedBoxLabel(desc, lang = currentLang) {
  if (!desc) return '';
  if (lang === 'id') {
    const idVal = typeof desc.labelId === 'string' && desc.labelId.trim()
      ? desc.labelId.trim()
      : (DEFAULT_BOX_I18N[desc.id]?.labelId || '');
    return idVal || desc.label || desc.id || '';
  }
  return desc.label || desc.id || '';
}

export function getLocalizedBoxRole(desc, lang = currentLang) {
  if (!desc) return '';
  if (lang === 'id') {
    const idVal = typeof desc.roleId === 'string' && desc.roleId.trim()
      ? desc.roleId.trim()
      : (DEFAULT_BOX_I18N[desc.id]?.roleId || '');
    return idVal || desc.role || 'KUSTOM / SPESIFIKASI';
  }
  return desc.role || 'CUSTOM / SPEC';
}

export function bindLangSwitchers(root = typeof document !== 'undefined' ? document : null) {
  if (!root || typeof root.querySelectorAll !== 'function') return;
  root.querySelectorAll('[data-lang-btn]').forEach(btn => {
    if (btn.dataset.langBound === '1') return;
    btn.dataset.langBound = '1';
    btn.addEventListener('click', () => {
      const target = btn.getAttribute('data-lang-btn');
      if (target === 'en' || target === 'id') {
        setLang(target);
      }
    });
  });
  applyI18n(root);
}