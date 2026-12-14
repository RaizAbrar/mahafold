/**
 * Hinged Lid Glue (6) Box Packaging Descriptor (`TB-EL6` / `boxtype1`)
 * MAHAFOLD — Parametric Blueprint Template
 * Structural clamshell with 6 diagonal 45-degree glued corners (4 on BASE + 2 on TOP LID).
 * Technical id 'boxtype1' is preserved for catalog registry compatibility.
 */

import { createDescriptor } from '../primitives.js';
import { evaluateBlueprint } from '../studio/blueprint.js';

export const STUDIO_BLUEPRINT = {
  "schemaVersion": 1,
  "id": "boxtype1",
  "label": "HINGED LID GLUE (6)",
  "keywords": "box type 1, tray, gusset box, custom box, hinged lid glue 6",
  "bleedMode": "offset",
  "icon": "<svg xmlns=\"http://www.w3.org/2000/svg\" id=\"Layer_2\" data-name=\"Layer 2\" viewBox=\"0 0 296 332\" class=\"bt-icon\" aria-hidden=\"true\" fill=\"none\"><g id=\"Layer_1-2\" data-name=\"Layer 1\"><g><polygon points=\"76 130 76 211 4 202 76 130\" fill=\"none\" stroke=\"currentColor\" stroke-linecap=\"round\" stroke-linejoin=\"round\" stroke-width=\"8\"/><polygon points=\"220 229 220 328 4 301 4 202 220 229\" fill=\"none\" stroke=\"currentColor\" stroke-linecap=\"round\" stroke-linejoin=\"round\" stroke-width=\"8\"/><polygon points=\"260.76 188.24 220 229 76 211 76 130 249.52 151.69 260.76 188.24\" fill=\"none\" stroke=\"currentColor\" stroke-linecap=\"round\" stroke-linejoin=\"round\" stroke-width=\"8\"/><polygon points=\"292 157 292 256 220 328 220 229 260.76 188.24 265 202 292 157\" fill=\"none\" stroke=\"currentColor\" stroke-linecap=\"round\" stroke-linejoin=\"round\" stroke-width=\"8\"/><polygon points=\"292 157 265 202 260.76 188.24 249.52 151.69 229 85 265 31 292 157\" fill=\"none\" stroke=\"currentColor\" stroke-linecap=\"round\" stroke-linejoin=\"round\" stroke-width=\"8\"/><polygon points=\"265 31 229 85 61.88 64.11 13 58 49 4 265 31\" fill=\"none\" stroke=\"currentColor\" stroke-linecap=\"round\" stroke-linejoin=\"round\" stroke-width=\"8\"/><polygon points=\"249.52 151.69 76 130 61.88 64.11 229 85 249.52 151.69\" fill=\"none\" stroke=\"currentColor\" stroke-linecap=\"round\" stroke-linejoin=\"round\" stroke-width=\"8\"/><polygon points=\"76 130 44.76 161.24 13 58 61.88 64.11 76 130\" fill=\"none\" stroke=\"currentColor\" stroke-linecap=\"round\" stroke-linejoin=\"round\" stroke-width=\"8\"/><line x1=\"256.924\" y1=\"192.076\" x2=\"220\" y2=\"328\" fill=\"none\" stroke=\"currentColor\" stroke-dasharray=\"5 8\" stroke-linecap=\"round\" stroke-linejoin=\"round\" stroke-width=\"8\"/><line x1=\"292\" y1=\"256\" x2=\"256.924\" y2=\"192.076\" fill=\"none\" stroke=\"currentColor\" stroke-dasharray=\"5 8\" stroke-linecap=\"round\" stroke-linejoin=\"round\" stroke-width=\"8\"/><line x1=\"64.407\" y1=\"209.55\" x2=\"39.997\" y2=\"165.08\" fill=\"none\" stroke=\"currentColor\" stroke-dasharray=\"5 8\" stroke-linecap=\"round\" stroke-linejoin=\"round\" stroke-width=\"8\"/><line x1=\"265\" y1=\"31\" x2=\"239.895\" y2=\"120.409\" fill=\"none\" stroke=\"currentColor\" stroke-dasharray=\"5 8\" stroke-linecap=\"round\" stroke-linejoin=\"round\" stroke-width=\"8\"/></g></g></svg>",
  "params": [
    { "key": "L", "label": "Length (L)", "unit": "mm", "def": 300, "min": 50, "max": 1000, "step": 1, "type": "number" },
    { "key": "W", "label": "Width (W)", "unit": "mm", "def": 210, "min": 50, "max": 800, "step": 1, "type": "number" },
    { "key": "H", "label": "Height (H)", "unit": "mm", "def": 70, "min": 20, "max": 400, "step": 1, "type": "number" },
    { "key": "bleed", "label": "Bleed", "unit": "mm", "def": 3, "min": 0, "max": 20, "step": 0.5, "type": "number" }
  ],
  "features": [],
  "constraints": [
    {
      "id": "h-max-half-w",
      "terms": { "H": 1, "W": -0.5 },
      "op": "<=",
      "rhs": 0,
      "severity": "error",
      "message": "Height (H) must be at most half the Width (0.5 Ã— W)"
    },
    {
      "id": "w-min-ratio-h",
      "terms": { "W": 1, "H": -1.5 },
      "op": ">=",
      "rhs": 0,
      "severity": "error",
      "message": "Width (W) must be between 1.5Ã— and 3Ã— Height (H)",
      "group": "w-between-h"
    },
    {
      "id": "w-max-ratio-h",
      "terms": { "W": 1, "H": -3 },
      "op": "<=",
      "rhs": 0,
      "severity": "error",
      "message": "Width (W) must be between 1.5Ã— and 3Ã— Height (H)",
      "group": "w-between-h"
    }
  ],
  "variables": [
    { "key": "notch", "rule": "0.036 * H" }
  ],
  "topology": "tray",
  "base": {
    "shape": "rect",
    "name": "HINGE",
    "wRule": "L",
    "hRule": "H",
    "edges": {
      "top": {
        "type": "custom",
        "mirror": true,
        "hasCrease": true,
        "creaseStartInset": 0,
        "creaseEndInset": 0,
        "segments": [
          { "kind": "anchor", "s": "-H", "d": 0 },
          { "kind": "anchor", "s": "-H", "d": "W" },
          { "kind": "anchor", "s": 0, "d": "W" },
          { "kind": "anchor", "s": "-notch", "d": "W + notch" },
          { "kind": "anchor", "s": "-H", "d": "W + notch" },
          { "kind": "anchor", "s": "-H", "d": "W + H - notch" },
          { "kind": "anchor", "s": "-notch", "d": "W + H - notch" },
          { "kind": "anchor", "s": 0, "d": "W + H" },
          { "kind": "anchor", "s": "0.5 * L", "d": "W + H" }
        ],
        "extraFolds": [
          { "kind": "across", "layer": "fold", "dRule": "W", "startInsetRule": 0, "endInsetRule": 0 },
          { "kind": "segment", "segMode": "points", "layer": "fold", "mirror": true, "s1Rule": 0, "d1Rule": 0, "s2Rule": 0, "d2Rule": "W + H" },
          { "kind": "segment", "segMode": "points", "layer": "fold", "mirror": true, "s1Rule": "-H", "d1Rule": "W - H", "s2Rule": 0, "d2Rule": "W" }
        ]
      },
      "right": {
        "type": "custom",
        "mirror": true,
        "hasCrease": true,
        "creaseStartInset": 0,
        "creaseEndInset": 0,
        "segments": [
          { "kind": "anchor", "s": "notch", "d": "notch" },
          { "kind": "anchor", "s": "notch", "d": "H" },
          { "kind": "anchor", "s": "0.5 * H", "d": "H" }
        ]
      },
      "bottom": {
        "type": "custom",
        "mirror": true,
        "hasCrease": true,
        "creaseStartInset": 0,
        "creaseEndInset": 0,
        "segments": [
          { "kind": "anchor", "s": "-H", "d": 0 },
          { "kind": "anchor", "s": "-H", "d": "W" },
          { "kind": "anchor", "s": 0, "d": "W" },
          { "kind": "anchor", "s": "-notch", "d": "W + notch" },
          { "kind": "anchor", "s": "-H", "d": "W + notch" },
          { "kind": "anchor", "s": "-H", "d": "W + H - notch" },
          { "kind": "anchor", "s": "-notch", "d": "W + H - notch" },
          { "kind": "anchor", "s": 0, "d": "W + H" },
          { "kind": "anchor", "s": "0.5 * L", "d": "W + H" }
        ],
        "extraFolds": [
          { "kind": "across", "layer": "fold", "dRule": "W", "startInsetRule": 0, "endInsetRule": 0 },
          { "kind": "segment", "segMode": "points", "layer": "fold", "mirror": true, "s1Rule": 0, "d1Rule": 0, "s2Rule": 0, "d2Rule": "W + H" },
          { "kind": "segment", "segMode": "points", "layer": "fold", "mirror": true, "s1Rule": "-H", "d1Rule": "H", "s2Rule": 0, "d2Rule": 0 },
          { "kind": "segment", "segMode": "points", "layer": "fold", "mirror": true, "s1Rule": "-H", "d1Rule": "W - H", "s2Rule": 0, "d2Rule": "W" }
        ]
      },
      "left": {
        "type": "custom",
        "mirror": true,
        "hasCrease": true,
        "creaseStartInset": 0,
        "creaseEndInset": 0,
        "segments": [
          { "kind": "anchor", "s": "notch", "d": "notch" },
          { "kind": "anchor", "s": "notch", "d": "H" },
          { "kind": "anchor", "s": "0.5 * H", "d": "H" }
        ]
      }
    }
  },
  "walls": {},
  "panelFolds": {},
  "cutouts": []
};

export const boxtype1Descriptor = createDescriptor({
  id: 'boxtype1',
  label: 'HINGED LID GLUE (6)',
  keywords: 'box type 1, tray, gusset box, custom box',
  icon: STUDIO_BLUEPRINT.icon,
  params: STUDIO_BLUEPRINT.params,
  features: STUDIO_BLUEPRINT.features,
  constraints: STUDIO_BLUEPRINT.constraints,
  blueprint: STUDIO_BLUEPRINT,
  bleedMode: 'offset',
  sizeLabel: v => `${v.L} Ã— ${v.W} Ã— ${v.H} mm`,
  geometry(v) {
    return evaluateBlueprint(STUDIO_BLUEPRINT, v);
  }
});

export default boxtype1Descriptor;
