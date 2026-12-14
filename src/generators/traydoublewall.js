/**
 * Tray Double Wall (Webbed Corner / Simplex Self-Locking) Packaging Descriptor
 * MAHAFOLD — Parametric Blueprint Template
 *   - 270 x 255 x 37 mm
 *   - 300 x 300 x 60 mm
 *   - 400 x 250 x 40 mm
 */

import { createDescriptor } from '../primitives.js';
import { evaluateBlueprint } from '../studio/blueprint.js';

export const STUDIO_BLUEPRINT = {
  "schemaVersion": 1,
  "id": "traydoublewall",
  "label": "Tray Double Fold Wall",
  "keywords": "tray double wall webbed corner simplex roll end 0421 gift bakery",
  "bleedMode": "offset",
  "icon": "<svg xmlns=\"http://www.w3.org/2000/svg\" id=\"Layer_2\" data-name=\"Layer 2\" viewBox=\"0 0 387.02 193.185\" class=\"bt-icon\" aria-hidden=\"true\" fill=\"none\"><g id=\"Layer_1-2\" data-name=\"Layer 1\"><g><polygon points=\"383.02 37.855 332.74 88.135 125.163 60.57 125.163 4 383.02 37.855\" fill=\"none\" stroke=\"currentColor\" stroke-linecap=\"round\" stroke-linejoin=\"round\" stroke-width=\"8\"/><polygon points=\"125.163 4 125.163 60.57 64.582 104.642 4 97.075 125.163 4\" fill=\"none\" stroke=\"currentColor\" stroke-linecap=\"round\" stroke-linejoin=\"round\" stroke-width=\"8\"/><polygon points=\"332.74 88.135 288.27 132.605 64.582 104.642 125.163 60.57 332.74 88.135\" fill=\"none\" stroke=\"currentColor\" stroke-linecap=\"round\" stroke-linejoin=\"round\" stroke-width=\"8\"/><polygon points=\"383.02 37.855 383.02 94.425 288.27 189.185 288.27 132.605 383.02 37.855\" fill=\"none\" stroke=\"currentColor\" stroke-linecap=\"round\" stroke-linejoin=\"round\" stroke-width=\"8\"/><polygon points=\"288.27 132.605 288.27 189.185 4 153.645 4 97.075 64.582 104.642 288.27 132.605\" fill=\"none\" stroke=\"currentColor\" stroke-linecap=\"round\" stroke-linejoin=\"round\" stroke-width=\"8\"/></g></g></svg>",
  "params": [
    { "key": "L", "label": "Length (L)", "unit": "mm", "def": 270, "min": 45, "max": 2000, "step": 1, "type": "number" },
    { "key": "W", "label": "Width (W)", "unit": "mm", "def": 255, "min": 40, "max": 2000, "step": 1, "type": "number" },
    { "key": "H", "label": "Height (H)", "unit": "mm", "def": 37, "min": 15, "max": 500, "step": 1, "type": "number" },
    { "key": "bleed", "label": "Bleed", "unit": "mm", "def": 3, "min": 0, "max": 20, "step": 0.5, "type": "number" }
  ],
  "features": [],
  "constraints": [
    {
      "id": "tdw-l-corner",
      "terms": { "L": 1, "H": -1.5 },
      "op": ">=",
      "rhs": 0,
      "severity": "warn",
      "message": "Length (L) should be at least 1.5Ã— Height (H) so folded corner webs do not touch."
    },
    {
      "id": "tdw-w-corner",
      "terms": { "W": 1, "H": -1.5 },
      "op": ">=",
      "rhs": 0,
      "severity": "warn",
      "message": "Width (W) should be at least 1.5Ã— Height (H) so folded corner webs do not touch."
    }
  ],
  "variables": [
    { "key": "lip", "rule": 15.0 },
    { "key": "H_in", "rule": "H - 0.5" },
    { "key": "bx", "rule": "lip + H_in + H" },
    { "key": "R", "rule": "max(1, floor(H / 30 + 0.5))" },
    { "key": "diag", "rule": "floor(H + 0.5) - 2 - R" },
    { "key": "slit", "rule": "floor(diag / 2 + 0.5)" },
    { "key": "uStep", "rule": "diag / sqrt(2)" },
    { "key": "uMid", "rule": "slit / sqrt(2)" },
    { "key": "uEar", "rule": "0.85 * H_in" },
    { "key": "midH", "rule": "floor(H / 2 + 0.5)" },
    { "key": "tcL", "rule": "floor(L / 10 + 0.5)" },
    { "key": "tcW", "rule": "floor(W / 10 + 0.5)" },
    { "key": "bevelDy", "rule": "lip * tand(20)" },
    { "key": "earArcS", "rule": "-uStep + R * (1 - sind(10))" },
    { "key": "earArcD", "rule": "uEar + R * cosd(10)" },
    { "key": "tbStep1D", "rule": "bx - (lip + midH + 0.3)" },
    { "key": "tbStep2D", "rule": "bx - (lip + midH)" },
    { "key": "tbOverD", "rule": "bx - (lip - 1.3)" },
    { "key": "tbBevelD", "rule": "bx - (lip - 1.3 - bevelDy)" },
    { "key": "lipCreaseD", "rule": "bx - lip" }
  ],
  "topology": "tray",
  "base": {
    "shape": "rect",
    "name": "BASE",
    "wRule": "L",
    "hRule": "W",
    "edges": {
      "top": {
        "type": "custom",
        "mirror": true,
        "hasCrease": true,
        "creaseStartInset": 0,
        "creaseEndInset": 0,
        "startS": "-uStep",
        "startD": "uStep",
        "segments": [
          { "kind": "anchor", "s": "-uStep", "d": "uEar" },
          { "kind": "arc", "s": "earArcS", "d": "earArcD", "arcRadius": "R", "arch": "left" },
          { "kind": "anchor", "s": 0, "d": "H_in" },
          { "kind": "arc", "s": 0.3, "d": "H_in + 0.3", "arcRadius": 0.3, "arch": "right" },
          { "kind": "anchor", "s": 0.3, "d": "tbStep1D" },
          { "kind": "anchor", "s": 1.6, "d": "tbStep2D" },
          { "kind": "anchor", "s": 1.6, "d": "tbOverD" },
          { "kind": "anchor", "s": "1.6 + lip", "d": "tbBevelD" },
          { "kind": "anchor", "s": "1.6 + lip", "d": "bx" },
          { "kind": "anchor", "s": "0.5 * L", "d": "bx" }
        ],
        "extraFolds": [
          { "kind": "segment", "segMode": "points", "layer": "fold", "mirror": true, "s1Rule": 0, "d1Rule": 0, "s2Rule": 0, "d2Rule": "H_in" },
          { "kind": "across", "layer": "fold", "dRule": "H", "startInsetRule": 0.3, "endInsetRule": 0.3 },
          { "kind": "segment", "segMode": "points", "layer": "fold", "mirror": true, "s1Rule": 1.6, "d1Rule": "lipCreaseD", "s2Rule": "1.6 + tcL", "d2Rule": "lipCreaseD" },
          { "kind": "across", "layer": "cut", "dRule": "lipCreaseD", "startInsetRule": "1.6 + tcL", "endInsetRule": "1.6 + tcL", "dashRule": 2.5, "pitchRule": 5.0, "leadGapRule": 2.5 },
          { "kind": "segment", "segMode": "points", "layer": "fold", "mirror": true, "s1Rule": "-uStep", "d1Rule": "uStep", "s2Rule": "-uMid", "d2Rule": "uMid" },
          { "kind": "segment", "segMode": "points", "layer": "cut", "mirror": true, "s1Rule": 0, "d1Rule": 0, "s2Rule": "-uMid", "d2Rule": "uMid" }
        ]
      },
      "right": {
        "type": "custom",
        "mirror": true,
        "hasCrease": true,
        "creaseStartInset": 0,
        "creaseEndInset": 0,
        "startS": "-uStep",
        "startD": "uStep",
        "segments": [
          { "kind": "anchor", "s": "-uStep", "d": "uEar" },
          { "kind": "arc", "s": "earArcS", "d": "earArcD", "arcRadius": "R", "arch": "left" },
          { "kind": "anchor", "s": 0, "d": "H_in" },
          { "kind": "anchor", "s": 0.8, "d": "H_in" },
          { "kind": "arc", "s": 1.3, "d": "H", "arcRadius": 0.5, "arch": "right" },
          { "kind": "anchor", "s": 1.3, "d": "H + midH" },
          { "kind": "anchor", "s": 0.3, "d": "H + midH + 0.3" },
          { "kind": "anchor", "s": 0.3, "d": "lipCreaseD" },
          { "kind": "anchor", "s": 2.1, "d": "lipCreaseD" },
          { "kind": "anchor", "s": "2.1 + bevelDy", "d": "bx" },
          { "kind": "anchor", "s": "0.5 * W", "d": "bx" }
        ],
        "extraFolds": [
          { "kind": "segment", "segMode": "points", "layer": "fold", "mirror": true, "s1Rule": 0, "d1Rule": 0, "s2Rule": 0, "d2Rule": "H_in" },
          { "kind": "across", "layer": "fold", "dRule": "H", "startInsetRule": 1.3, "endInsetRule": 1.3 },
          { "kind": "segment", "segMode": "points", "layer": "fold", "mirror": true, "s1Rule": 2.1, "d1Rule": "lipCreaseD", "s2Rule": "2.1 + tcW", "d2Rule": "lipCreaseD" },
          { "kind": "across", "layer": "cut", "dRule": "lipCreaseD", "startInsetRule": "2.1 + tcW", "endInsetRule": "2.1 + tcW", "dashRule": 2.5, "pitchRule": 5.0, "leadGapRule": 2.5 }
        ]
      },
      "bottom": {
        "type": "custom",
        "mirror": true,
        "hasCrease": true,
        "creaseStartInset": 0,
        "creaseEndInset": 0,
        "startS": "-uStep",
        "startD": "uStep",
        "segments": [
          { "kind": "anchor", "s": "-uStep", "d": "uEar" },
          { "kind": "arc", "s": "earArcS", "d": "earArcD", "arcRadius": "R", "arch": "left" },
          { "kind": "anchor", "s": 0, "d": "H_in" },
          { "kind": "arc", "s": 0.3, "d": "H_in + 0.3", "arcRadius": 0.3, "arch": "right" },
          { "kind": "anchor", "s": 0.3, "d": "tbStep1D" },
          { "kind": "anchor", "s": 1.6, "d": "tbStep2D" },
          { "kind": "anchor", "s": 1.6, "d": "tbOverD" },
          { "kind": "anchor", "s": "1.6 + lip", "d": "tbBevelD" },
          { "kind": "anchor", "s": "1.6 + lip", "d": "bx" },
          { "kind": "anchor", "s": "0.5 * L", "d": "bx" }
        ],
        "extraFolds": [
          { "kind": "segment", "segMode": "points", "layer": "fold", "mirror": true, "s1Rule": 0, "d1Rule": 0, "s2Rule": 0, "d2Rule": "H_in" },
          { "kind": "across", "layer": "fold", "dRule": "H", "startInsetRule": 0.3, "endInsetRule": 0.3 },
          { "kind": "segment", "segMode": "points", "layer": "fold", "mirror": true, "s1Rule": 1.6, "d1Rule": "lipCreaseD", "s2Rule": "1.6 + tcL", "d2Rule": "lipCreaseD" },
          { "kind": "across", "layer": "cut", "dRule": "lipCreaseD", "startInsetRule": "1.6 + tcL", "endInsetRule": "1.6 + tcL", "dashRule": 2.5, "pitchRule": 5.0, "leadGapRule": 2.5 },
          { "kind": "segment", "segMode": "points", "layer": "fold", "mirror": true, "s1Rule": "-uStep", "d1Rule": "uStep", "s2Rule": "-uMid", "d2Rule": "uMid" },
          { "kind": "segment", "segMode": "points", "layer": "cut", "mirror": true, "s1Rule": 0, "d1Rule": 0, "s2Rule": "-uMid", "d2Rule": "uMid" }
        ]
      },
      "left": {
        "type": "custom",
        "mirror": true,
        "hasCrease": true,
        "creaseStartInset": 0,
        "creaseEndInset": 0,
        "startS": "-uStep",
        "startD": "uStep",
        "segments": [
          { "kind": "anchor", "s": "-uStep", "d": "uEar" },
          { "kind": "arc", "s": "earArcS", "d": "earArcD", "arcRadius": "R", "arch": "left" },
          { "kind": "anchor", "s": 0, "d": "H_in" },
          { "kind": "anchor", "s": 0.8, "d": "H_in" },
          { "kind": "arc", "s": 1.3, "d": "H", "arcRadius": 0.5, "arch": "right" },
          { "kind": "anchor", "s": 1.3, "d": "H + midH" },
          { "kind": "anchor", "s": 0.3, "d": "H + midH + 0.3" },
          { "kind": "anchor", "s": 0.3, "d": "lipCreaseD" },
          { "kind": "anchor", "s": 2.1, "d": "lipCreaseD" },
          { "kind": "anchor", "s": "2.1 + bevelDy", "d": "bx" },
          { "kind": "anchor", "s": "0.5 * W", "d": "bx" }
        ],
        "extraFolds": [
          { "kind": "segment", "segMode": "points", "layer": "fold", "mirror": true, "s1Rule": 0, "d1Rule": 0, "s2Rule": 0, "d2Rule": "H_in" },
          { "kind": "across", "layer": "fold", "dRule": "H", "startInsetRule": 1.3, "endInsetRule": 1.3 },
          { "kind": "segment", "segMode": "points", "layer": "fold", "mirror": true, "s1Rule": 2.1, "d1Rule": "lipCreaseD", "s2Rule": "2.1 + tcW", "d2Rule": "lipCreaseD" },
          { "kind": "across", "layer": "cut", "dRule": "lipCreaseD", "startInsetRule": "2.1 + tcW", "endInsetRule": "2.1 + tcW", "dashRule": 2.5, "pitchRule": 5.0, "leadGapRule": 2.5 }
        ]
      }
    }
  },
  "walls": {},
  "panelFolds": {},
  "cutouts": []
};

export default createDescriptor({
  id: 'traydoublewall',
  label: 'Tray Double Fold Wall',
  keywords: 'tray double wall webbed corner simplex roll end 0421 gift bakery',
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
