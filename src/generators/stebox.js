/**
 * Straight Tuck End Box (stebox) â€” Packaging Dieline Descriptor
 * MAHAFOLD — Parametric Blueprint Template
 * Topology: Strip / Tubular Carton
 */

import { createDescriptor } from '../primitives.js';
import { evaluateBlueprint } from '../studio/blueprint.js';

export const STUDIO_BLUEPRINT = {
  "schemaVersion": 1,
  "id": "stebox",
  "label": "STRAIGHT TUCK END BOX",
  "keywords": "ste straight tuck end box carton folding cosmetics food retail dieline",
  "bleedMode": "offset",
  "icon": "<svg xmlns=\"http://www.w3.org/2000/svg\" id=\"Layer_2\" data-name=\"Layer 2\" viewBox=\"0 0 317.56 433.4\" class=\"bt-icon\" aria-hidden=\"true\" fill=\"none\"><g id=\"Layer_1-2\" data-name=\"Layer 1\"><g><polygon points=\"286.76 176.73 286.76 357.4 214.76 429.4 214.76 248.73 286.76 176.73\" fill=\"none\" stroke=\"currentColor\" stroke-linecap=\"round\" stroke-linejoin=\"round\" stroke-width=\"8\"/><polygon points=\"214.76 248.73 214.76 429.4 36.1 393.4 36.1 212.73 214.76 248.73\" fill=\"none\" stroke=\"currentColor\" stroke-linecap=\"round\" stroke-linejoin=\"round\" stroke-width=\"8\"/><polygon points=\"108.1 140.73 36.1 212.73 25.91 188.19 28.7 181.2 4 110.36 63.19 56.77 108.1 140.73\" fill=\"none\" stroke=\"currentColor\" stroke-linecap=\"round\" stroke-linejoin=\"round\" stroke-width=\"8\"/><polygon points=\"313.56 117.55 286.76 176.73 214.76 248.73 234.68 208.83 241.67 206.03 257.18 170.77 288.39 141.31 313.56 117.55\" fill=\"none\" stroke=\"currentColor\" stroke-linecap=\"round\" stroke-linejoin=\"round\" stroke-width=\"8\"/><polygon points=\"257.18 170.77 241.67 206.03 234.68 208.83 214.76 248.73 36.1 212.73 108.1 140.73 257.18 170.77\" fill=\"none\" stroke=\"currentColor\" stroke-linecap=\"round\" stroke-linejoin=\"round\" stroke-width=\"8\"/><path d=\"M293.13,37.96l-4.74,103.35-31.21,29.46-149.08-30.04V25l162.5,29.77c1.67.31,3.39-.16,4.68-1.28l17.85-15.53Z\" fill=\"none\" stroke=\"currentColor\" stroke-linecap=\"round\" stroke-linejoin=\"round\" stroke-width=\"8\"/><path d=\"M293.13,37.96l-17.85,15.53c-1.29,1.12-3.01,1.59-4.68,1.28L108.1,25l-8.47-1.55c-4.61-.85-6.2-6.65-2.67-9.73l11.14-9.72,185.03,33.96Z\" fill=\"none\" stroke=\"currentColor\" stroke-linecap=\"round\" stroke-linejoin=\"round\" stroke-width=\"8\"/><line x1=\"108.1\" y1=\"140.73\" x2=\"108.1\" y2=\"227.238\" fill=\"none\" stroke=\"currentColor\" stroke-linecap=\"round\" stroke-linejoin=\"round\" stroke-width=\"8\"/></g></g></svg>",
  "params": [
    { "key": "L", "label": "Length (L)", "unit": "mm", "def": 120, "min": 40, "max": 2000, "step": 1, "type": "number" },
    { "key": "W", "label": "Width (W)", "unit": "mm", "def": 60, "min": 20, "max": 2000, "step": 1, "type": "number" },
    { "key": "H", "label": "Height (H)", "unit": "mm", "def": 160, "min": 30, "max": 2000, "step": 1, "type": "number" },
    { "key": "bleed", "label": "Bleed", "unit": "mm", "def": 3, "min": 0, "max": 20, "step": 0.5, "type": "number" }
  ],
  "features": [],
  "constraints": [
    {
      "id": "ste-l-ref",
      "terms": { "L": 1 },
      "op": ">=",
      "rhs": 50,
      "severity": "warn",
      "message": "Length (L) is below the smallest reference (50 mm); tongue, lock and glue sizes are extrapolated."
    },
    {
      "id": "ste-w-tongue",
      "terms": { "W": 1, "L": -0.08 },
      "op": ">=",
      "rhs": 8,
      "severity": "warn",
      "message": "Width (W) is shallow relative to the tuck tongue; verify the lid depth."
    }
  ],
  "variables": [
    { "key": "sL", "rule": "max(30, L)" },
    { "key": "sW", "rule": "max(20, W)" },
    { "key": "sH", "rule": "max(30, H)" },
    { "key": "board", "rule": 0.5 },
    { "key": "lidDrop", "rule": 0.75 },
    { "key": "hookStraight", "rule": 0.75 },
    { "key": "rSlit", "rule": 0.5 },
    { "key": "rNotch", "rule": 0.65 },
    { "key": "notchD", "rule": 3.5 },
    { "key": "dustTopDx", "rule": 4.5 },
    { "key": "bevel", "rule": 3.0 },
    { "key": "sideInset", "rule": 0.3 },
    { "key": "rightClear", "rule": 0.5 },
    { "key": "trapH", "rule": 0.75 },
    { "key": "trapBase", "rule": 0.5 },
    { "key": "trapFlare", "rule": 0.25 },
    { "key": "p4W", "rule": "sW - rightClear" },
    { "key": "uScale", "rule": "clamp((sL - 50) / 50, 0, 1)" },
    { "key": "T", "rule": "round(11 + 4 * uScale)" },
    { "key": "rTraw", "rule": "max(T + 1, round(15 + 5 * uScale))" },
    { "key": "rT", "rule": "max(T + 1, min(rTraw, max(T + 1, (sL - 1) / 2 - 1)))" },
    { "key": "sLockRaw", "rule": "round(6 + 2 * uScale)" },
    { "key": "sLock", "rule": "min(sLockRaw, max(4, sL / 2 - 2))" },
    { "key": "Gbase", "rule": "round(13 + 3 * uScale)" },
    { "key": "G", "rule": "min(Gbase, max(8, (sH - 6) / (2 * tand(15))))" },
    { "key": "gTap", "rule": "G * tand(15)" },
    { "key": "nh", "rule": "clamp(round(0.1 * sL + 1), 4, 10)" },
    { "key": "dStep", "rule": "max(3, sLock - 2)" },
    { "key": "dHWanted", "rule": "round(0.5 * sW + 7.5)" },
    { "key": "dH", "rule": "max(dStep + bevel + 3, min(0.5 * sL, dHWanted))" },
    { "key": "dyRem", "rule": "max(2, dH - (dStep + bevel))" },
    { "key": "dxSlope", "rule": "dyRem / tand(77)" },
    { "key": "rawRDust", "rule": "round(0.15 * sW) - iflt(0.5 * sL, dHWanted, 1, 0)" },
    { "key": "maxRSlope", "rule": "(dyRem / sind(77)) / tand(38.5) - 0.5" },
    { "key": "maxRTop", "rule": "(sW - 8.8 - dxSlope) / tand(38.5) - 0.5" },
    { "key": "rDust", "rule": "max(1, min(rawRDust, maxRSlope, maxRTop))" },
    { "key": "reliefFoldDx", "rule": "rNotch + sqrt(rNotch * rNotch - board * board)" },
    { "key": "relNvx", "rule": "notchD - rNotch" },
    { "key": "relNvy", "rule": "-(notchD - board)" },
    { "key": "relDist", "rule": "hypot(relNvx, relNvy)" },
    { "key": "relArcEnd", "rule": "atan2d(relNvy, relNvx) - asind(rNotch / relDist) + 90" },
    { "key": "relTanS", "rule": "rNotch + rNotch * cosd(relArcEnd)" },
    { "key": "relTanD", "rule": "board - rNotch * sind(relArcEnd)" },
    { "key": "topLidD", "rule": "sW - lidDrop" },
    { "key": "topTipD", "rule": "topLidD + T" },
    { "key": "thTd", "rule": "asind(T / rT)" },
    { "key": "topArcEndS", "rule": "board + rT - rT * cosd(thTd)" },
    { "key": "botShoulderD", "rule": "sW + lidDrop" },
    { "key": "botCreaseD", "rule": "sW" },
    { "key": "botTipD", "rule": "sW + T" },
    { "key": "thBd", "rule": "asind((T - lidDrop) / rT)" },
    { "key": "botArcEndS", "rule": "board + rT - rT * cosd(thBd)" },
    { "key": "botSlitHookD", "rule": "botShoulderD - hookStraight - rSlit" }
  ],
  "topology": "strip",
  "stripHeightRule": "sH",
  "panels": [
    {
      "id": "front",
      "name": "FRONT",
      "wRule": "sL",
      "topInsetRule": "board",
      "bottomInsetRule": "board",
      "edges": {
        "left": {
          "type": "custom",
          "mirror": true,
          "hasCrease": true,
          "segments": [
            { "kind": "delta", "ds": "gTap", "dd": "G" }
          ]
        },
        "top": { "type": "none" },
        "bottom": { "type": "none" }
      }
    },
    {
      "id": "side1",
      "name": "SIDE",
      "wRule": "sW",
      "topInsetRule": "board",
      "bottomInsetRule": "board",
      "edges": {
        "top": {
          "type": "custom",
          "hasCrease": true,
          "creaseStartInset": "sideInset",
          "creaseEndInset": "reliefFoldDx",
          "startInset": "sideInset",
          "endD": "board",
          "segments": [
            { "kind": "dir", "dir": "out", "length": "dStep" },
            { "kind": "delta", "ds": "bevel", "dd": "bevel" },
            { "kind": "anchor", "anchorRef": "start", "offsetS": "sideInset + bevel + dxSlope", "targetD": "dH", "radius": "rDust" },
            { "kind": "anchor", "anchorRef": "end", "offsetS": "-dustTopDx", "targetD": "dH" },
            { "kind": "anchor", "anchorRef": "end", "offsetS": "-notchD", "targetD": "notchD" },
            { "kind": "anchor", "anchorRef": "end", "offsetS": "-relTanS", "targetD": "relTanD" },
            { "kind": "arc", "anchorRef": "end", "offsetS": 0, "targetD": "board", "arcRadius": "rNotch", "arch": "right" }
          ]
        },
        "bottom": {
          "type": "custom",
          "hasCrease": true,
          "creaseStartInset": "sideInset",
          "creaseEndInset": "reliefFoldDx",
          "startInset": "sideInset",
          "endD": "board",
          "segments": [
            { "kind": "dir", "dir": "out", "length": "dStep" },
            { "kind": "delta", "ds": "bevel", "dd": "bevel" },
            { "kind": "anchor", "anchorRef": "start", "offsetS": "sideInset + bevel + dxSlope", "targetD": "dH", "radius": "rDust" },
            { "kind": "anchor", "anchorRef": "end", "offsetS": "-dustTopDx", "targetD": "dH" },
            { "kind": "anchor", "anchorRef": "end", "offsetS": "-notchD", "targetD": "notchD" },
            { "kind": "anchor", "anchorRef": "end", "offsetS": "-relTanS", "targetD": "relTanD" },
            { "kind": "arc", "anchorRef": "end", "offsetS": 0, "targetD": "board", "arcRadius": "rNotch", "arch": "right" }
          ]
        }
      }
    },
    {
      "id": "back",
      "name": "BACK",
      "wRule": "sL",
      "topInsetRule": 0,
      "bottomInsetRule": 0,
      "edges": {
        "top": {
          "type": "custom",
          "mirror": true,
          "hasCrease": true,
          "segments": [
            { "kind": "dir", "dir": "out", "length": "topLidD" },
            { "kind": "dir", "dir": "forward", "length": "board" },
            { "kind": "arc", "s": "topArcEndS", "d": "topTipD", "arcRadius": "rT", "arch": "left" }
          ],
          "extraFolds": [
            {
              "kind": "segment",
              "segMode": "points",
              "layer": "fold",
              "mirror": true,
              "s1Rule": "board",
              "d1Rule": "topLidD",
              "s2Rule": "0.5 * sL - nh - 0.15",
              "d2Rule": "topLidD"
            },
            {
              "kind": "polyline",
              "layer": "cut",
              "mirror": false,
              "points": [
                { "sRule": "0.5 * sL - nh - trapFlare", "dRule": "topLidD - trapBase", "rRule": 0 },
                { "sRule": "0.5 * sL - nh", "dRule": "topLidD + trapH", "rRule": 0 },
                { "sRule": "0.5 * sL + nh", "dRule": "topLidD + trapH", "rRule": 0 },
                { "sRule": "0.5 * sL + nh + trapFlare", "dRule": "topLidD - trapBase", "rRule": 0 }
              ]
            }
          ]
        },
        "bottom": {
          "type": "custom",
          "mirror": true,
          "hasCrease": true,
          "segments": [
            { "kind": "dir", "dir": "out", "length": "botShoulderD" },
            { "kind": "dir", "dir": "forward", "length": "board" },
            { "kind": "arc", "s": "botArcEndS", "d": "botTipD", "arcRadius": "rT", "arch": "left" }
          ],
          "extraFolds": [
            { "kind": "across", "layer": "fold", "dRule": "botCreaseD", "startInsetRule": "sLock", "endInsetRule": "sLock" },
            {
              "kind": "polyline",
              "layer": "cut",
              "mirror": true,
              "points": [
                { "sRule": "sLock", "dRule": "botSlitHookD", "rRule": 0 },
                { "sRule": "sLock", "dRule": "botShoulderD", "rRule": "rSlit" },
                { "sRule": "board", "dRule": "botShoulderD", "rRule": 0 }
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
      "topInsetRule": "board",
      "bottomInsetRule": "board",
      "edges": {
        "top": {
          "type": "custom",
          "hasCrease": true,
          "creaseStartInset": "reliefFoldDx",
          "creaseEndInset": 0,
          "startD": "board",
          "endInset": 0,
          "segments": [
            { "kind": "arc", "s": "relTanS", "d": "relTanD", "arcRadius": "rNotch", "arch": "right" },
            { "kind": "anchor", "anchorRef": "start", "offsetS": "notchD", "targetD": "notchD" },
            { "kind": "anchor", "anchorRef": "start", "offsetS": "dustTopDx", "targetD": "dH" },
            { "kind": "anchor", "anchorRef": "end", "offsetS": "-bevel - dxSlope", "targetD": "dH", "radius": "rDust" },
            { "kind": "anchor", "anchorRef": "end", "offsetS": "-bevel", "targetD": "dStep + bevel" },
            { "kind": "anchor", "anchorRef": "end", "offsetS": 0, "targetD": "dStep" }
          ]
        },
        "bottom": {
          "type": "custom",
          "hasCrease": true,
          "creaseStartInset": "reliefFoldDx",
          "creaseEndInset": 0,
          "startD": "board",
          "endInset": 0,
          "segments": [
            { "kind": "arc", "s": "relTanS", "d": "relTanD", "arcRadius": "rNotch", "arch": "right" },
            { "kind": "anchor", "anchorRef": "start", "offsetS": "notchD", "targetD": "notchD" },
            { "kind": "anchor", "anchorRef": "start", "offsetS": "dustTopDx", "targetD": "dH" },
            { "kind": "anchor", "anchorRef": "end", "offsetS": "-bevel - dxSlope", "targetD": "dH", "radius": "rDust" },
            { "kind": "anchor", "anchorRef": "end", "offsetS": "-bevel", "targetD": "dStep + bevel" },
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
  id: 'stebox',
  label: 'STRAIGHT TUCK END BOX',
  keywords: 'ste straight tuck end box carton folding cosmetics food retail dieline',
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
