# MAHAFOLD — Parametric Packaging Engineering Suite

A 100% client-side parametric packaging dieline generator, visual CAD blueprint studio, and 2D/3D structural packaging suite built with vanilla ES Modules, SVG/PDF 1:1 millimeter export, and Three.js.

## Core Modules

1. **Dieline Generator (`#/dieline` & `#/dieline/:id`)** — Interactive 2D/3D parametric editor with real-time linear constraint validation, custom workspace cutouts, and 1:1 mm print-ready SVG/PDF export (grouped into `#CutLine` and `#FoldLine` layers).
2. **Studio Generator (`/studio`)** — Visual Blueprint CAD v2 builder for authoring parametric panel trees, custom expressions, guardrails, and 6-case stress tests.
3. **Packaging Manager (`#/manager`)** — Local catalog manager for editing bilingual (EN/ID) metadata, custom SVG icons, deleting/restoring templates, and resetting sandbox data.

All user customizations and newly authored templates are stored locally in browser `localStorage` (`mahafold_*`) with zero backend dependencies.

## Built-in Parametric Templates (14 Studio Blueprints)

| Code | ID | Name | Category | 3D Fold |
| :--- | :--- | :--- | :--- | :-: |
| `TA-RTE` | `rtebox` | Reverse Tuck End Box | `CARTON` | Yes |
| `TA-STE` | `stebox` | Straight Tuck End Box | `CARTON` | 2D |
| `TA-TTSL` | `ttslbbox` | Tuck Top Snap Lock Bottom | `CARTON` | Yes |
| `TA-TTAL` | `ttalbbox` | Tuck Top Auto Lock Bottom | `CARTON` | Yes |
| `TA-GBSL` | `gableslb` | Gable Box Snap Lock Bottom | `GABLE` | Yes |
| `TA-GBAL` | `gableautolock` | Gable Box Auto-Lock | `GABLE` | 2D |
| `TB-MKK` | `mailerbox` | Mailer Box (FEFCO 0427) | `CARTON` | Yes |
| `TB-EL6` | `boxtype1` | Hinged Lid Glue (6) | `CARTON` | 2D |
| `TB-EKT6` | `hlsltbox` | Hinged Lid Tab Lock (6) | `TRAY` | 2D |
| `TB-TDW` | `traydoublewall` | Double Wall Tray | `TRAY` | Yes |
| `TB-THW` | `trayhollowwall` | Hollow Wall Tray | `TRAY` | Yes |
| `TB-HDT` | `hotdogtray` | Hot Dog Tray Box | `TRAY` | 2D |
| `TD-PB` | `paperbag` | Paper Bag | `CARRIER` | Yes |
| `TD-SB` | `sleeve` | Sleeve Bag | `CARRIER` | Yes |

## Local Development & Build

Requires Node.js >= 20.

```bash
npm install
npm run build