/**
 * Mailer Box (FEFCO 0427 / Roll End Front Tuck â€” REFT) Packaging Descriptor
 * MAHAFOLD — Parametric Blueprint Template
 *   - 150 x 220 x 40 mm
 *   - 250 x 320 x 70 mm
 *   - 270 x 270 x 50 mm
 *   - 300 x 200 x 60 mm
 */

import { createDescriptor } from '../primitives.js';
import { evaluateBlueprint } from '../studio/blueprint.js';

export const STUDIO_BLUEPRINT = {
  "schemaVersion": 1,
  "id": "mailerbox",
  "label": "MAILER BOX (LR)",
  "keywords": "mailer box fefco 0427 roll end front tuck reft e-flute corrugated shipping ecommerce",
  "bleedMode": "offset",
  "icon": "<svg xmlns=\"http://www.w3.org/2000/svg\" id=\"Layer_2\" data-name=\"Layer 2\" viewBox=\"0 0 320.583 291.19\" class=\"bt-icon\" aria-hidden=\"true\" fill=\"none\"><g id=\"Layer_1-2\" data-name=\"Layer 1\"><g><line x1=\"7.958\" y1=\"197.768\" x2=\"100.583\" y2=\"102.109\" fill=\"none\" stroke=\"currentColor\" stroke-linecap=\"round\" stroke-linejoin=\"round\" stroke-width=\"8\"/><line x1=\"100.583\" y1=\"102.109\" x2=\"316.583\" y2=\"129.109\" fill=\"none\" stroke=\"currentColor\" stroke-linecap=\"round\" stroke-linejoin=\"round\" stroke-width=\"8\"/><polyline points=\"223.96 224.77 61.3 204.44 7.96 197.77\" fill=\"none\" stroke=\"currentColor\" stroke-linecap=\"round\" stroke-linejoin=\"round\" stroke-width=\"8\"/><polyline points=\"223.96 224.77 61.3 204.44 7.96 197.77\" fill=\"none\" stroke=\"currentColor\" stroke-linecap=\"round\" stroke-linejoin=\"round\" stroke-width=\"8\"/><polygon points=\"316.58 129.11 316.58 191.53 223.96 287.19 223.96 224.77 263.28 184.16 316.58 129.11\" fill=\"none\" stroke=\"currentColor\" stroke-linecap=\"round\" stroke-linejoin=\"round\" stroke-width=\"8\"/><line x1=\"7.96\" y1=\"260.19\" x2=\"7.96\" y2=\"197.77\" fill=\"none\" stroke=\"currentColor\" stroke-linecap=\"round\" stroke-linejoin=\"round\" stroke-width=\"8\"/><line x1=\"223.96\" y1=\"287.19\" x2=\"7.96\" y2=\"260.19\" fill=\"none\" stroke=\"currentColor\" stroke-linecap=\"round\" stroke-linejoin=\"round\" stroke-width=\"8\"/><line x1=\"100.58\" y1=\"102.11\" x2=\"54.69\" y2=\"24.16\" fill=\"none\" stroke=\"currentColor\" stroke-linecap=\"round\" stroke-linejoin=\"round\" stroke-width=\"8\"/><line x1=\"316.583\" y1=\"129.109\" x2=\"258.822\" y2=\"30.997\" fill=\"none\" stroke=\"currentColor\" stroke-linecap=\"round\" stroke-linejoin=\"round\" stroke-width=\"8\"/><polygon points=\"258.82 31 258.53 32.47 220 45.87 54.69 24.16 35.77 21.67 4 17.5 41.22 4.56 42.82 4 258.82 31\" fill=\"none\" stroke=\"currentColor\" stroke-linecap=\"round\" stroke-linejoin=\"round\" stroke-width=\"8\"/><line x1=\"35.77\" y1=\"21.67\" x2=\"19.03\" y2=\"74.25\" fill=\"none\" stroke=\"currentColor\" stroke-linecap=\"round\" stroke-linejoin=\"round\" stroke-width=\"8\"/><line x1=\"41.4\" y1=\"4\" x2=\"41.22\" y2=\"4.56\" fill=\"none\" stroke=\"currentColor\" stroke-linecap=\"round\" stroke-linejoin=\"round\" stroke-width=\"8\"/><line x1=\"258.53\" y1=\"32.47\" x2=\"244.58\" y2=\"102.11\" fill=\"none\" stroke=\"currentColor\" stroke-linecap=\"round\" stroke-linejoin=\"round\" stroke-width=\"8\"/><line x1=\"19.026\" y1=\"74.25\" x2=\"61.676\" y2=\"141.016\" fill=\"none\" stroke=\"currentColor\" stroke-linecap=\"round\" stroke-linejoin=\"round\" stroke-width=\"8\"/><line x1=\"244.583\" y1=\"102.109\" x2=\"280.583\" y2=\"162.327\" fill=\"none\" stroke=\"currentColor\" stroke-linecap=\"round\" stroke-linejoin=\"round\" stroke-width=\"8\"/><line x1=\"258.82\" y1=\"32.37\" x2=\"258.53\" y2=\"32.47\" fill=\"none\" stroke=\"currentColor\" stroke-linecap=\"round\" stroke-linejoin=\"round\" stroke-width=\"8\"/><line x1=\"102.01\" y1=\"161.876\" x2=\"102.01\" y2=\"102.56\" fill=\"none\" stroke=\"currentColor\" stroke-linecap=\"round\" stroke-linejoin=\"round\" stroke-width=\"8\"/><line x1=\"102.01\" y1=\"161.88\" x2=\"61.3\" y2=\"204.44\" fill=\"none\" stroke=\"currentColor\" stroke-linecap=\"round\" stroke-linejoin=\"round\" stroke-width=\"8\"/><line x1=\"263.28\" y1=\"184.16\" x2=\"102.01\" y2=\"161.88\" fill=\"none\" stroke=\"currentColor\" stroke-linecap=\"round\" stroke-linejoin=\"round\" stroke-width=\"8\"/></g></g></svg>",
  "params": [
    { "key": "L", "label": "Length (L)", "unit": "mm", "def": 150, "min": 50, "max": 2000, "step": 1, "type": "number" },
    { "key": "W", "label": "Width (W)", "unit": "mm", "def": 220, "min": 45, "max": 2000, "step": 1, "type": "number" },
    { "key": "H", "label": "Height (H)", "unit": "mm", "def": 40, "min": 15, "max": 500, "step": 1, "type": "number" },
    { "key": "bleed", "label": "Bleed", "unit": "mm", "def": 3, "min": 0, "max": 20, "step": 0.5, "type": "number" }
  ],
  "features": [],
  "constraints": [
    {
      "id": "mb-w-ear-fit",
      "terms": { "W": 1, "H": -0.75 },
      "op": ">=",
      "rhs": 24,
      "severity": "error",
      "message": "Width (W) must be at least 0.75Ã—H + 24 mm so lid side dust ears do not overlap."
    },
    {
      "id": "mb-w-tuck-fit",
      "terms": { "W": 1, "H": -0.95 },
      "op": ">=",
      "rhs": 5,
      "severity": "warn",
      "message": "Width (W) should be at least 0.95Ã—H + 5 mm so front tuck locking ears fit cleanly inside side walls."
    }
  ],
  "variables": [
    { "key": "sL", "rule": "max(20, L)" },
    { "key": "sW", "rule": "max(20, W)" },
    { "key": "sH", "rule": "max(10, H)" },
    { "key": "lidWExtra", "rule": 0.42 },
    { "key": "dLidBot", "rule": "sH" },
    { "key": "dLidTop", "rule": "sH + sW + lidWExtra" },
    { "key": "dMax", "rule": "2 * sH + sW + lidWExtra" },
    { "key": "dTuckBot", "rule": "dLidTop + 0.6" },
    { "key": "tuckEarW", "rule": "max(2, 0.9 * sH - 1.0)" },
    { "key": "tuckMaxH", "rule": "max(2, (sH - 0.6) - 0.5)" },
    { "key": "rTuckEar", "rule": "max(1, min(floor(0.225 * sH + 0.5), tuckEarW - 0.5, tuckMaxH - 0.5))" },
    { "key": "ryTuck", "rule": "((sH - 0.6) - rTuckEar) - 0.5" },
    { "key": "wingLen", "rule": "max(3.5, min(2 * sH, 0.4 * sW))" },
    { "key": "earW", "rule": "max(2, sH - 0.5)" },
    { "key": "sLidEarL", "rule": "1.0 - earW" },
    { "key": "maxRHoriz", "rule": "earW / (1 - sind(20)) - 0.75 - 0.2" },
    { "key": "maxRVert", "rule": "((sW + lidWExtra) / 2 - earW * tand(20)) * cosd(20) / (1 - sind(20)) - 0.75 - 0.2" },
    { "key": "rLidEar", "rule": "max(0.5, min(15.0, maxRHoriz, maxRVert))" },
    { "key": "dyEarCtr", "rule": "earW * tand(20) + (rLidEar + 0.75) * (1 - sind(20)) / cosd(20)" },
    { "key": "dLidMid", "rule": "(dLidBot + dLidTop) / 2" },
    { "key": "dEarFlatBot", "rule": "min(dLidMid, dLidBot + dyEarCtr)" },
    { "key": "dEarFlatTop", "rule": "max(dLidMid, dLidTop - dyEarCtr)" },
    { "key": "notchDist", "rule": "2.6 * sqrt(2)" },
    { "key": "notchAlpha", "rule": "asind(0.4 / notchDist)" },
    { "key": "bwTanS", "rule": "0.4 * cosd(45 + notchAlpha)" },
    { "key": "bwTanD", "rule": "0.4 + 0.4 * sind(45 + notchAlpha)" },
    { "key": "fwTanS", "rule": "0.1 + 0.4 * cosd(45 + notchAlpha)" },
    { "key": "fwTanD", "rule": "0.4 + 0.4 * sind(45 + notchAlpha)" },
    { "key": "earInS", "rule": "0.25 + 0.75 * sind(20)" },
    { "key": "earInBotD", "rule": "dLidBot + 0.75 * cosd(20)" },
    { "key": "earInTopD", "rule": "dLidTop - 0.75 * cosd(20)" },
    { "key": "earOutS", "rule": "sLidEarL + rLidEar * (1 - sind(20))" },
    { "key": "earOutBotD", "rule": "dEarFlatBot - rLidEar * cosd(20)" },
    { "key": "earOutTopD", "rule": "dEarFlatTop + rLidEar * cosd(20)" },
    { "key": "dSideInner", "rule": "2 * sH - 0.75" },
    { "key": "dSideTabTip", "rule": "2 * sH + 1.5" }
  ],
  "topology": "tray",
  "base": {
    "shape": "rect",
    "name": "BASE",
    "wRule": "sL",
    "hRule": "sW",
    "edges": {
      "top": {
        "type": "custom",
        "mirror": true,
        "hasCrease": true,
        "creaseStartInset": 0,
        "creaseEndInset": 0,
        "segments": [
          { "kind": "arc", "s": "bwTanS", "d": "bwTanD", "arcRadius": 0.4, "arch": "right" },
          { "kind": "anchor", "s": -2.6, "d": 3.0 },
          { "kind": "anchor", "s": "0.4 - wingLen", "d": 3.0 },
          { "kind": "anchor", "s": "0.4 - wingLen", "d": "dLidBot - 0.6" },
          { "kind": "anchor", "s": 0.4, "d": "dLidBot - 0.6" },
          { "kind": "arc", "s": 1.0, "d": "dLidBot", "arcRadius": 0.6, "arch": "right" },
          { "kind": "arc", "s": "earInS", "d": "earInBotD", "arcRadius": 0.75, "arch": "right" },
          { "kind": "anchor", "s": "earOutS", "d": "earOutBotD" },
          { "kind": "arc", "s": "sLidEarL", "d": "dEarFlatBot", "arcRadius": "rLidEar", "arch": "left" },
          { "kind": "anchor", "s": "sLidEarL", "d": "dEarFlatTop" },
          { "kind": "arc", "s": "earOutS", "d": "earOutTopD", "arcRadius": "rLidEar", "arch": "left" },
          { "kind": "anchor", "s": "earInS", "d": "earInTopD" },
          { "kind": "arc", "s": 1.0, "d": "dLidTop", "arcRadius": 0.75, "arch": "right" },
          { "kind": "arc", "s": 0.4, "d": "dTuckBot", "arcRadius": 0.6, "arch": "right" },
          { "kind": "anchor", "s": "0.4 - tuckEarW + rTuckEar", "d": "dTuckBot" },
          { "kind": "arc", "s": "0.4 - tuckEarW", "d": "dTuckBot + rTuckEar", "arcRadius": "rTuckEar", "arch": "left" },
          { "kind": "ellipseArc", "cs": 0.4, "cd": "dTuckBot + rTuckEar", "rx": "tuckEarW", "ry": "ryTuck", "a0": 180, "a1": 90, "segs": 2 },
          { "kind": "anchor", "s": 0.9, "d": "dMax" },
          { "kind": "anchor", "s": "0.5 * sL", "d": "dMax" }
        ],
        "extraFolds": [
          { "kind": "across", "layer": "fold", "dRule": "dLidTop", "startInsetRule": 1.0, "endInsetRule": 1.0 },
          { "kind": "across", "layer": "fold", "dRule": "dLidBot", "startInsetRule": 1.0, "endInsetRule": 1.0 },
          { "kind": "segment", "segMode": "points", "layer": "fold", "mirror": true, "s1Rule": 1.0, "d1Rule": "dLidBot", "s2Rule": 1.0, "d2Rule": "dLidTop" },
          { "kind": "segment", "segMode": "points", "layer": "fold", "mirror": true, "s1Rule": 0.4, "d1Rule": "dTuckBot", "s2Rule": 0.4, "d2Rule": "dMax - 0.5" },
          { "kind": "segment", "segMode": "points", "layer": "fold", "mirror": true, "s1Rule": 0.4, "d1Rule": 0.4, "s2Rule": 0.4, "d2Rule": "dLidBot - 0.6" }
        ]
      },
      "right": {
        "type": "custom",
        "mirror": true,
        "hasCrease": false,
        "segments": [
          { "kind": "anchor", "s": 0, "d": "sH" },
          { "kind": "anchor", "s": 0.4, "d": "sH + 1.0" },
          { "kind": "anchor", "s": 0.4, "d": "dSideInner" },
          { "kind": "anchor", "s": "0.2 * sW + 0.5", "d": "dSideInner" },
          { "kind": "anchor", "s": "0.2 * sW + 1.0", "d": "dSideTabTip" },
          { "kind": "anchor", "s": "0.4 * sW - 1.0", "d": "dSideTabTip" },
          { "kind": "anchor", "s": "0.4 * sW - 0.5", "d": "dSideInner" },
          { "kind": "anchor", "s": "0.5 * sW", "d": "dSideInner" }
        ],
        "extraFolds": [
          { "kind": "segment", "segMode": "points", "layer": "fold", "mirror": true, "s1Rule": 0, "d1Rule": 0, "s2Rule": "0.2 * sW", "d2Rule": 0 },
          { "kind": "across", "layer": "fold", "dRule": 0, "startInsetRule": "0.4 * sW", "endInsetRule": "0.4 * sW" },
          { "kind": "across", "layer": "fold", "dRule": "sH", "startInsetRule": 0, "endInsetRule": 0 },
          {
            "kind": "polyline",
            "layer": "cut",
            "mirror": true,
            "points": [
              { "sRule": "0.2 * sW", "dRule": 0, "rRule": 0 },
              { "sRule": "0.2 * sW + 1.0", "dRule": -1.0, "rRule": 0 },
              { "sRule": "0.4 * sW - 1.0", "dRule": -1.0, "rRule": 0 },
              { "sRule": "0.4 * sW", "dRule": 0, "rRule": 0 }
            ]
          }
        ]
      },
      "bottom": {
        "type": "custom",
        "mirror": true,
        "hasCrease": true,
        "creaseStartInset": 0.1,
        "creaseEndInset": 0.1,
        "startS": 0.1,
        "startD": 0,
        "segments": [
          { "kind": "arc", "s": "fwTanS", "d": "fwTanD", "arcRadius": 0.4, "arch": "right" },
          { "kind": "anchor", "s": -2.5, "d": 3.0 },
          { "kind": "anchor", "s": "0.5 - wingLen", "d": 3.0 },
          { "kind": "anchor", "s": "0.5 - wingLen", "d": "sH - 0.5" },
          { "kind": "anchor", "s": "0.5 * sL", "d": "sH - 0.5" }
        ],
        "extraFolds": [
          { "kind": "segment", "segMode": "points", "layer": "fold", "mirror": true, "s1Rule": 0.5, "d1Rule": 0.4, "s2Rule": 0.5, "d2Rule": "sH - 0.5" }
        ]
      },
      "left": {
        "type": "custom",
        "mirror": true,
        "hasCrease": false,
        "segments": [
          { "kind": "anchor", "s": 0, "d": "sH" },
          { "kind": "anchor", "s": 0.4, "d": "sH + 1.0" },
          { "kind": "anchor", "s": 0.4, "d": "dSideInner" },
          { "kind": "anchor", "s": "0.2 * sW + 0.5", "d": "dSideInner" },
          { "kind": "anchor", "s": "0.2 * sW + 1.0", "d": "dSideTabTip" },
          { "kind": "anchor", "s": "0.4 * sW - 1.0", "d": "dSideTabTip" },
          { "kind": "anchor", "s": "0.4 * sW - 0.5", "d": "dSideInner" },
          { "kind": "anchor", "s": "0.5 * sW", "d": "dSideInner" }
        ],
        "extraFolds": [
          { "kind": "segment", "segMode": "points", "layer": "fold", "mirror": true, "s1Rule": 0, "d1Rule": 0, "s2Rule": "0.2 * sW", "d2Rule": 0 },
          { "kind": "across", "layer": "fold", "dRule": 0, "startInsetRule": "0.4 * sW", "endInsetRule": "0.4 * sW" },
          { "kind": "across", "layer": "fold", "dRule": "sH", "startInsetRule": 0, "endInsetRule": 0 },
          {
            "kind": "polyline",
            "layer": "cut",
            "mirror": true,
            "points": [
              { "sRule": "0.2 * sW", "dRule": 0, "rRule": 0 },
              { "sRule": "0.2 * sW + 1.0", "dRule": -1.0, "rRule": 0 },
              { "sRule": "0.4 * sW - 1.0", "dRule": -1.0, "rRule": 0 },
              { "sRule": "0.4 * sW", "dRule": 0, "rRule": 0 }
            ]
          }
        ]
      }
    }
  },
  "walls": {},
  "panelFolds": {},
  "cutouts": []
};

export default createDescriptor({
  id: 'mailerbox',
  label: 'MAILER BOX (LR)',
  keywords: 'mailer box fefco 0427 roll end front tuck reft e-flute corrugated shipping ecommerce',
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
