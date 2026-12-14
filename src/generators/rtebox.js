/**
 * Reverse Tuck End Box (rtebox) â€” Packaging Dieline Descriptor (ECMA A20.20.03.01)
 * MAHAFOLD — Parametric Blueprint Template
 * Topology: Strip / Tubular Carton
 */

import { createDescriptor } from '../primitives.js';
import { evaluateBlueprint } from '../studio/blueprint.js';

export const STUDIO_BLUEPRINT = {
  "schemaVersion": 1,
  "id": "rtebox",
  "label": "REVERSE TUCK END BOX",
  "keywords": "rte box reverse tuck end carton folding cosmetics medicine pharma ecma a20",
  "bleedMode": "offset",
  "icon": "<svg xmlns=\"http://www.w3.org/2000/svg\" id=\"Layer_2\" data-name=\"Layer 2\" viewBox=\"0 0 317.56 433.4\" class=\"bt-icon\" aria-hidden=\"true\" fill=\"none\"><g id=\"Layer_1-2\" data-name=\"Layer 1\"><g><polygon points=\"286.76 176.73 286.76 357.4 214.76 429.4 214.76 248.73 286.76 176.73\" fill=\"none\" stroke=\"currentColor\" stroke-linecap=\"round\" stroke-linejoin=\"round\" stroke-width=\"8\"/><polygon points=\"214.76 248.73 214.76 429.4 36.1 393.4 36.1 212.73 214.76 248.73\" fill=\"none\" stroke=\"currentColor\" stroke-linecap=\"round\" stroke-linejoin=\"round\" stroke-width=\"8\"/><polygon points=\"108.1 140.73 36.1 212.73 25.91 188.19 28.7 181.2 4 110.36 63.19 56.77 108.1 140.73\" fill=\"none\" stroke=\"currentColor\" stroke-linecap=\"round\" stroke-linejoin=\"round\" stroke-width=\"8\"/><polygon points=\"313.56 117.55 286.76 176.73 214.76 248.73 234.68 208.83 241.67 206.03 257.18 170.77 288.39 141.31 313.56 117.55\" fill=\"none\" stroke=\"currentColor\" stroke-linecap=\"round\" stroke-linejoin=\"round\" stroke-width=\"8\"/><polygon points=\"257.18 170.77 241.67 206.03 234.68 208.83 214.76 248.73 36.1 212.73 108.1 140.73 257.18 170.77\" fill=\"none\" stroke=\"currentColor\" stroke-linecap=\"round\" stroke-linejoin=\"round\" stroke-width=\"8\"/><path d=\"M293.13,37.96l-4.74,103.35-31.21,29.46-149.08-30.04V25l162.5,29.77c1.67.31,3.39-.16,4.68-1.28l17.85-15.53Z\" fill=\"none\" stroke=\"currentColor\" stroke-linecap=\"round\" stroke-linejoin=\"round\" stroke-width=\"8\"/><path d=\"M293.13,37.96l-17.85,15.53c-1.29,1.12-3.01,1.59-4.68,1.28L108.1,25l-8.47-1.55c-4.61-.85-6.2-6.65-2.67-9.73l11.14-9.72,185.03,33.96Z\" fill=\"none\" stroke=\"currentColor\" stroke-linecap=\"round\" stroke-linejoin=\"round\" stroke-width=\"8\"/><line x1=\"108.1\" y1=\"140.73\" x2=\"108.1\" y2=\"227.238\" fill=\"none\" stroke=\"currentColor\" stroke-linecap=\"round\" stroke-linejoin=\"round\" stroke-width=\"8\"/></g></g></svg>",
  "params": [
    { "key": "L", "label": "Length (L)", "unit": "mm", "def": 120, "min": 40, "max": 2000, "step": 1, "type": "number" },
    { "key": "W", "label": "Width (W)", "unit": "mm", "def": 40, "min": 25, "max": 2000, "step": 1, "type": "number" },
    { "key": "H", "label": "Height (H)", "unit": "mm", "def": 130, "min": 35, "max": 2000, "step": 1, "type": "number" },
    { "key": "bleed", "label": "Bleed", "unit": "mm", "def": 3, "min": 0, "max": 20, "step": 0.5, "type": "number" }
  ],
  "features": [],
  "constraints": [
    {
      "id": "rte-w-glue",
      "terms": { "W": 1, "L": -0.16 },
      "op": ">=",
      "rhs": 2,
      "severity": "warn",
      "message": "Width (W) is narrow relative to the glue flap; verify folding clearance."
    }
  ],
  "variables": [
    { "key": "sL", "rule": "max(30, L)" },
    { "key": "sW", "rule": "max(20, W)" },
    { "key": "sH", "rule": "max(25, H)" },
    { "key": "boardD", "rule": 0.42 },
    { "key": "tuckDrop", "rule": 0.65 },
    { "key": "slitHook", "rule": 0.63 },
    { "key": "rNotch", "rule": 0.55 },
    { "key": "notchDx", "rule": 3.4 },
    { "key": "notchDy", "rule": 3.4 },
    { "key": "dustTopDx", "rule": 4.4 },
    { "key": "stepBevel", "rule": 3.0 },
    { "key": "stepInset", "rule": 0.25 },
    { "key": "rightClear", "rule": 0.5 },
    { "key": "p4W", "rule": "sW - rightClear" },
    { "key": "rawG", "rule": "max(12, min(45, round(0.16 * (sL - 20))))" },
    { "key": "G", "rule": "min(rawG, max(10, sW - 2), max(10, (sH - 4) / (2 * tand(15))))" },
    { "key": "gTap", "rule": "G * tand(15)" },
    { "key": "T", "rule": "max(15, min(25, round(sL / 10)))" },
    { "key": "rTuck", "rule": "min(round(T / 2), max(2, (sL - 2 * boardD) / 2 - 1), T - 1)" },
    { "key": "sLock", "rule": "min(round(0.3 * T + 3.5), max(4, sL / 2 - 2))" },
    { "key": "dStep", "rule": "max(3, sLock - 2)" },
    { "key": "dH", "rule": "max(dStep + stepBevel + 3, min(0.5 * sL, round(0.5 * sW + 7.5)))" },
    { "key": "dyRem", "rule": "max(2, dH - (dStep + stepBevel))" },
    { "key": "dxSlope", "rule": "dyRem / tand(77)" },
    { "key": "rawRDust", "rule": "min(40, round(0.15 * sW))" },
    { "key": "maxRSlope", "rule": "(dyRem / sind(77)) / tand(38.5) - 0.5" },
    { "key": "minPanelW", "rule": "max(12, p4W)" },
    { "key": "xCornerSpan", "rule": "(minPanelW - stepInset - stepBevel - dxSlope) - dustTopDx" },
    { "key": "maxRTop", "rule": "xCornerSpan / tand(38.5) - 0.5" },
    { "key": "rDust", "rule": "max(1, min(rawRDust, maxRSlope, maxRTop))" },
    { "key": "notchFoldDx", "rule": "rNotch + sqrt(rNotch * rNotch - boardD * boardD)" },
    { "key": "notchNvx", "rule": "notchDx - rNotch" },
    { "key": "notchNvy", "rule": "-(notchDy - boardD)" },
    { "key": "notchDist", "rule": "hypot(notchNvx, notchNvy)" },
    { "key": "notchArcEnd", "rule": "atan2d(notchNvy, notchNvx) - asind(rNotch / notchDist) + 90" },
    { "key": "relTanS", "rule": "rNotch + rNotch * cosd(notchArcEnd)" },
    { "key": "relTanD", "rule": "boardD - rNotch * sind(notchArcEnd)" },
    { "key": "topShoulderD", "rule": "sW" },
    { "key": "topCreaseD", "rule": "sW - tuckDrop" },
    { "key": "topTipD", "rule": "sW - tuckDrop + T" },
    { "key": "topSlitEndD", "rule": "sW - boardD - slitHook" },
    { "key": "botShoulderD", "rule": "sW" },
    { "key": "botCreaseD", "rule": "sW - tuckDrop" },
    { "key": "botTipD", "rule": "sW - tuckDrop + T" },
    { "key": "botSlitEndD", "rule": "sW - boardD - slitHook" }
  ],
  "topology": "strip",
  "stripHeightRule": "sH + boardD",
  "panels": [
    {
      "id": "front",
      "name": "FRONT",
      "wRule": "sL",
      "topInsetRule": 0,
      "bottomInsetRule": "boardD",
      "edges": {
        "left": {
          "type": "custom",
          "hasCrease": true,
          "creaseStartInset": "boardD",
          "creaseEndInset": 0,
          "startInset": "boardD",
          "endInset": 0,
          "segments": [
            { "kind": "delta", "ds": "gTap", "dd": "G" },
            { "kind": "anchor", "anchorRef": "end", "offsetS": "-gTap", "targetD": "G" }
          ]
        },
        "top": {
          "type": "custom",
          "mirror": true,
          "hasCrease": true,
          "segments": [
            { "kind": "dir", "dir": "out", "length": "topShoulderD" },
            { "kind": "dir", "dir": "forward", "length": "boardD" },
            { "kind": "anchor", "anchorRef": "start", "offsetS": "boardD", "targetD": "topTipD", "radius": "rTuck" }
          ],
          "extraFolds": [
            { "kind": "across", "layer": "fold", "dRule": "topCreaseD", "startInsetRule": "sLock", "endInsetRule": "sLock" },
            {
              "kind": "polyline",
              "layer": "cut",
              "mirror": true,
              "points": [
                { "sRule": "boardD", "dRule": "topShoulderD", "rRule": 0 },
                { "sRule": "sLock", "dRule": "topShoulderD", "rRule": "boardD" },
                { "sRule": "sLock", "dRule": "topSlitEndD", "rRule": 0 }
              ]
            }
          ]
        },
        "bottom": { "type": "none" }
      }
    },
    {
      "id": "side1",
      "name": "SIDE",
      "wRule": "sW",
      "topInsetRule": "boardD",
      "bottomInsetRule": "boardD",
      "edges": {
        "top": {
          "type": "custom",
          "hasCrease": true,
          "creaseStartInset": "notchFoldDx",
          "creaseEndInset": "stepInset",
          "startD": "boardD",
          "endInset": "stepInset",
          "segments": [
            { "kind": "arc", "s": "relTanS", "d": "relTanD", "arcRadius": "rNotch", "arch": "right" },
            { "kind": "anchor", "anchorRef": "start", "offsetS": "notchDx", "targetD": "notchDy" },
            { "kind": "anchor", "anchorRef": "start", "offsetS": "dustTopDx", "targetD": "dH" },
            { "kind": "anchor", "anchorRef": "end", "offsetS": "-stepInset - stepBevel - dxSlope", "targetD": "dH", "radius": "rDust" },
            { "kind": "anchor", "anchorRef": "end", "offsetS": "-stepInset - stepBevel", "targetD": "dStep + stepBevel" },
            { "kind": "anchor", "anchorRef": "end", "offsetS": "-stepInset", "targetD": "dStep" }
          ]
        },
        "bottom": {
          "type": "custom",
          "hasCrease": true,
          "creaseStartInset": "stepInset",
          "creaseEndInset": "notchFoldDx",
          "startInset": "stepInset",
          "endD": "boardD",
          "segments": [
            { "kind": "dir", "dir": "out", "length": "dStep" },
            { "kind": "delta", "ds": "stepBevel", "dd": "stepBevel" },
            { "kind": "anchor", "anchorRef": "start", "offsetS": "stepInset + stepBevel + dxSlope", "targetD": "dH", "radius": "rDust" },
            { "kind": "anchor", "anchorRef": "end", "offsetS": "-dustTopDx", "targetD": "dH" },
            { "kind": "anchor", "anchorRef": "end", "offsetS": "-notchDx", "targetD": "notchDy" },
            { "kind": "anchor", "anchorRef": "end", "offsetS": "-relTanS", "targetD": "relTanD" },
            { "kind": "arc", "anchorRef": "end", "offsetS": 0, "targetD": "boardD", "arcRadius": "rNotch", "arch": "right" }
          ]
        }
      }
    },
    {
      "id": "back",
      "name": "BACK",
      "wRule": "sL",
      "topInsetRule": "boardD",
      "bottomInsetRule": 0,
      "edges": {
        "top": { "type": "none" },
        "bottom": {
          "type": "custom",
          "mirror": true,
          "hasCrease": true,
          "segments": [
            { "kind": "dir", "dir": "out", "length": "botShoulderD" },
            { "kind": "dir", "dir": "forward", "length": "boardD" },
            { "kind": "anchor", "anchorRef": "start", "offsetS": "boardD", "targetD": "botTipD", "radius": "rTuck" }
          ],
          "extraFolds": [
            { "kind": "across", "layer": "fold", "dRule": "botCreaseD", "startInsetRule": "sLock", "endInsetRule": "sLock" },
            {
              "kind": "polyline",
              "layer": "cut",
              "mirror": true,
              "points": [
                { "sRule": "boardD", "dRule": "botShoulderD", "rRule": 0 },
                { "sRule": "sLock", "dRule": "botShoulderD", "rRule": "boardD" },
                { "sRule": "sLock", "dRule": "botSlitEndD", "rRule": 0 }
              ]
            }
          ]
        }
      }
    },
    {
      "id": "side2",
      "name": "SIDE",
      "wRule": "p4W",
      "topInsetRule": "boardD",
      "bottomInsetRule": "boardD",
      "edges": {
        "top": {
          "type": "custom",
          "hasCrease": true,
          "creaseStartInset": "stepInset",
          "creaseEndInset": 0,
          "startInset": "stepInset",
          "endInset": 0,
          "segments": [
            { "kind": "dir", "dir": "out", "length": "dStep" },
            { "kind": "delta", "ds": "stepBevel", "dd": "stepBevel" },
            { "kind": "anchor", "anchorRef": "start", "offsetS": "stepInset + stepBevel + dxSlope", "targetD": "dH", "radius": "rDust" },
            { "kind": "anchor", "anchorRef": "end", "offsetS": "-dustTopDx", "targetD": "dH" },
            { "kind": "anchor", "anchorRef": "end", "offsetS": "-notchDx", "targetD": "notchDy" }
          ]
        },
        "bottom": {
          "type": "custom",
          "hasCrease": true,
          "creaseStartInset": "notchFoldDx",
          "creaseEndInset": 0,
          "startD": "boardD",
          "endInset": 0,
          "segments": [
            { "kind": "arc", "s": "relTanS", "d": "relTanD", "arcRadius": "rNotch", "arch": "right" },
            { "kind": "anchor", "anchorRef": "start", "offsetS": "notchDx", "targetD": "notchDy" },
            { "kind": "anchor", "anchorRef": "start", "offsetS": "dustTopDx", "targetD": "dH" },
            { "kind": "anchor", "anchorRef": "end", "offsetS": "-stepBevel - dxSlope", "targetD": "dH", "radius": "rDust" },
            { "kind": "anchor", "anchorRef": "end", "offsetS": "-stepBevel", "targetD": "dStep + stepBevel" },
            { "kind": "anchor", "anchorRef": "end", "offsetS": 0, "targetD": "dStep" }
          ]
        }
      }
    }
  ],
  "panelFolds": {},
  "cutouts": []
};

export default createDescriptor({
  id: 'rtebox',
  label: 'REVERSE TUCK END BOX',
  keywords: 'rte box reverse tuck end carton folding cosmetics medicine pharma ecma a20',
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
