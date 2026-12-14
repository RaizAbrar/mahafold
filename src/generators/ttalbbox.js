/**
 * Auto-Lock Bottom Tuck Top (Crash-Lock Bottom) Box Packaging Descriptor
 * MAHAFOLD — Parametric Blueprint Template
 */

import { DEG, clamp, createDescriptor } from '../primitives.js';
import { evaluateBlueprint } from '../studio/blueprint.js';

const K = {
  boardD: 0.5,
  tuckDrop: 0.75,
  stepBevel: 3.0,
  stepInset: 0.3,
  dustTopDx: 4.5,
  dustSlopeDeg: 77,
  rightClear: 0.5,
  rBot: 4.0
};

/**
 * Computes closed-form parametric dimensions for an Auto-Lock Bottom Tuck Top box.
 * Preserved for 3D folding rig compatibility (`src/viewer3d/rigs-phase2.js`).
 * @param {{ L: number, W: number, H: number }} dims
 */
export function computeTtalbSpec({ L, W, H }) {
  const safeL = Math.max(40, Number(L) || 120);
  const safeW = Math.max(30, Number(W) || 60);
  const safeH = Math.max(40, Number(H) || 160);

  const rawG = safeW >= 150 ? 45 : safeL >= 200 ? 35 : safeL <= 70 ? 13 : 16;
  const G = Math.min(rawG, Math.max(10, safeW - 2), Math.max(10, (safeH - 10) / 2));
  const glueR = Math.round((4 / 3) * G);

  let T = 25;
  if (safeL <= 95) T = 13;
  else if (safeL <= 150) T = 15;

  const rawRTuck = Math.round((T + 1) / 2);
  const rTuck = clamp(rawRTuck, 2, Math.min((safeL - 2 * K.boardD) / 2 - 1, T - 1));
  const sLock = clamp(safeL <= 70 ? 6 : T <= 15 ? 8 : 11, 4, safeL / 2 - 2);
  const dStep = Math.max(3, sLock - 2);

  const dH = Math.max(dStep + K.stepBevel + 3, Math.min(0.5 * safeL, 0.5 * safeW + rTuck));
  const rawRDust = Math.round(0.08 * safeW + 0.11 * dH);
  const dyRem = Math.max(2, dH - (dStep + K.stepBevel));
  const maxRSlope = (dyRem / Math.sin(DEG(K.dustSlopeDeg))) / Math.tan(DEG(K.dustSlopeDeg / 2)) - 0.5;
  const minPanelW = Math.max(12, safeW - K.rightClear);
  const xCornerSpan =
    minPanelW - K.stepInset - K.stepBevel - dyRem / Math.tan(DEG(K.dustSlopeDeg)) - K.dustTopDx;
  const maxRTop = xCornerSpan / Math.tan(DEG(K.dustSlopeDeg / 2)) - 0.5;
  const rDust = clamp(rawRDust, 1, Math.min(40, maxRSlope, maxRTop));

  const hSide = 0.5 * safeW;
  const hExt = 0.3 * safeW;
  const hBot = hSide + hExt;
  const insetR = G >= 30 ? 3 : 2;
  const nNotch = insetR + 2;
  const rBot = Math.min(K.rBot, Math.max(1, hExt - 1), Math.max(1, 0.25 * safeL - 1));

  const netW = G + 2 * safeL + 2 * safeW - K.rightClear;
  const netH = T - K.tuckDrop + safeW + K.boardD + safeH + hBot;

  return {
    L: safeL,
    W: safeW,
    H: safeH,
    G,
    glueR,
    T,
    rTuck,
    sLock,
    dStep,
    dH,
    rDust,
    hSide,
    hExt,
    hBot,
    insetR,
    nNotch,
    rBot,
    netW,
    netH
  };
}

export const STUDIO_BLUEPRINT = {
  "schemaVersion": 1,
  "id": "ttalbbox",
  "label": "TUCK TOP AUTO-LOCK BOTTOM",
  "keywords": "tt-alb ttalb auto lock bottom crash lock tuck top carton folding box ecma a21",
  "bleedMode": "offset",
  "icon": "<svg xmlns=\"http://www.w3.org/2000/svg\" id=\"Layer_2\" data-name=\"Layer 2\" viewBox=\"0 0 317.56 433.4\" class=\"bt-icon\" aria-hidden=\"true\" fill=\"none\"><g id=\"Layer_1-2\" data-name=\"Layer 1\"><g><polygon points=\"286.76 176.73 286.76 357.4 214.76 429.4 214.76 248.73 286.76 176.73\" fill=\"none\" stroke=\"currentColor\" stroke-linecap=\"round\" stroke-linejoin=\"round\" stroke-width=\"8\"/><polygon points=\"214.76 248.73 214.76 429.4 36.1 393.4 36.1 212.73 214.76 248.73\" fill=\"none\" stroke=\"currentColor\" stroke-linecap=\"round\" stroke-linejoin=\"round\" stroke-width=\"8\"/><polygon points=\"108.1 140.73 36.1 212.73 25.91 188.19 28.7 181.2 4 110.36 63.19 56.77 108.1 140.73\" fill=\"none\" stroke=\"currentColor\" stroke-linecap=\"round\" stroke-linejoin=\"round\" stroke-width=\"8\"/><polygon points=\"313.56 117.55 286.76 176.73 214.76 248.73 234.68 208.83 241.67 206.03 257.18 170.77 288.39 141.31 313.56 117.55\" fill=\"none\" stroke=\"currentColor\" stroke-linecap=\"round\" stroke-linejoin=\"round\" stroke-width=\"8\"/><polygon points=\"257.18 170.77 241.67 206.03 234.68 208.83 214.76 248.73 36.1 212.73 108.1 140.73 257.18 170.77\" fill=\"none\" stroke=\"currentColor\" stroke-linecap=\"round\" stroke-linejoin=\"round\" stroke-width=\"8\"/><path d=\"M293.13,37.96l-4.74,103.35-31.21,29.46-149.08-30.04V25l162.5,29.77c1.67.31,3.39-.16,4.68-1.28l17.85-15.53Z\" fill=\"none\" stroke=\"currentColor\" stroke-linecap=\"round\" stroke-linejoin=\"round\" stroke-width=\"8\"/><path d=\"M293.13,37.96l-17.85,15.53c-1.29,1.12-3.01,1.59-4.68,1.28L108.1,25l-8.47-1.55c-4.61-.85-6.2-6.65-2.67-9.73l11.14-9.72,185.03,33.96Z\" fill=\"none\" stroke=\"currentColor\" stroke-linecap=\"round\" stroke-linejoin=\"round\" stroke-width=\"8\"/><line x1=\"108.1\" y1=\"140.73\" x2=\"108.1\" y2=\"227.238\" fill=\"none\" stroke=\"currentColor\" stroke-linecap=\"round\" stroke-linejoin=\"round\" stroke-width=\"8\"/></g></g></svg>",
  "params": [
    { "key": "L", "label": "Length (L)", "unit": "mm", "def": 120, "min": 45, "max": 2000, "step": 1, "type": "number" },
    { "key": "W", "label": "Width (W)", "unit": "mm", "def": 60, "min": 35, "max": 2000, "step": 1, "type": "number" },
    { "key": "H", "label": "Height (H)", "unit": "mm", "def": 160, "min": 40, "max": 2000, "step": 1, "type": "number" },
    { "key": "bleed", "label": "Bleed", "unit": "mm", "def": 3, "min": 0, "max": 20, "step": 0.5, "type": "number" }
  ],
  "features": [],
  "constraints": [
    {
      "id": "ttalb-lw-autolock",
      "terms": { "L": 1, "W": -0.8 },
      "op": ">=",
      "rhs": 0,
      "severity": "warn",
      "message": "Length (L) is narrow relative to Width (W); verify auto-lock bottom diagonal fold clearance."
    }
  ],
  "variables": [
    { "key": "sL", "rule": "max(40, L)" },
    { "key": "sW", "rule": "max(30, W)" },
    { "key": "sH", "rule": "max(40, H)" },
    { "key": "boardD", "rule": 0.5 },
    { "key": "tuckDrop", "rule": 0.75 },
    { "key": "slitHook", "rule": 0.75 },
    { "key": "rNotch", "rule": 0.65 },
    { "key": "notchDx", "rule": 3.5 },
    { "key": "notchDy", "rule": 3.5 },
    { "key": "dustTopDx", "rule": 4.5 },
    { "key": "stepBevel", "rule": 3.0 },
    { "key": "stepInset", "rule": 0.3 },
    { "key": "rightClear", "rule": 0.5 },
    { "key": "botReliefR", "rule": 0.5 },
    { "key": "botReliefYOff", "rule": 0.3 },
    { "key": "botReliefDx", "rule": "sqrt(botReliefR * botReliefR - botReliefYOff * botReliefYOff)" },
    { "key": "p4W", "rule": "sW - rightClear" },
    { "key": "stripH", "rule": "sH + boardD" },
    { "key": "rawG", "rule": "ifge(sW, 150, 45, ifge(sL, 200, 35, ifle(sL, 70, 13, 16)))" },
    { "key": "G", "rule": "min(rawG, max(10, sW - 2), max(10, (sH - 10) / 2))" },
    { "key": "glueR", "rule": "round((4 / 3) * G)" },
    { "key": "glueDx", "rule": "glueR - G" },
    { "key": "glueArcTopS", "rule": "stripH - 0.2 - sqrt(max(0, glueR * glueR - glueDx * glueDx))" },
    { "key": "T", "rule": "ifle(sL, 95, 13, ifle(sL, 150, 15, 25))" },
    { "key": "rawRTuck", "rule": "round((T + 1) / 2)" },
    { "key": "rTuck", "rule": "max(2, min(rawRTuck, (sL - 2 * boardD) / 2 - 1, T - 1))" },
    { "key": "rawSLock", "rule": "ifle(sL, 70, 6, ifle(T, 15, 8, 11))" },
    { "key": "sLock", "rule": "max(4, min(rawSLock, sL / 2 - 2))" },
    { "key": "dStep", "rule": "max(3, sLock - 2)" },
    { "key": "dH", "rule": "max(dStep + stepBevel + 3, min(0.5 * sL, 0.5 * sW + rTuck))" },
    { "key": "rawRDust", "rule": "round(0.08 * sW + 0.11 * dH)" },
    { "key": "dyRem", "rule": "max(2, dH - (dStep + stepBevel))" },
    { "key": "dxSlope", "rule": "dyRem / tand(77)" },
    { "key": "maxRSlope", "rule": "(dyRem / sind(77)) / tand(38.5) - 0.5" },
    { "key": "minPanelW", "rule": "max(12, p4W)" },
    { "key": "xCornerSpan", "rule": "minPanelW - stepInset - stepBevel - dxSlope - dustTopDx" },
    { "key": "maxRTop", "rule": "xCornerSpan / tand(38.5) - 0.5" },
    { "key": "rDust", "rule": "max(1, min(rawRDust, 40, maxRSlope, maxRTop))" },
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
    { "key": "hSide", "rule": "0.5 * sW" },
    { "key": "hExt", "rule": "0.3 * sW" },
    { "key": "hBot", "rule": "hSide + hExt" },
    { "key": "insetR", "rule": "ifge(G, 30, 3, 2)" },
    { "key": "nNotch", "rule": "insetR + 2" },
    { "key": "rBot", "rule": "min(4.0, max(1, hExt - 1), max(1, 0.25 * sL - 1))" },
    { "key": "sqrt2", "rule": "sqrt(2)" },
    { "key": "invSqrt2", "rule": "1 / sqrt(2)" },
    { "key": "dNotch", "rule": "nNotch * sqrt2 - 0.2" },
    { "key": "sNotchTip", "rule": "sL - botReliefDx - dNotch" },
    { "key": "sRightEdge", "rule": "sL - insetR" },
    { "key": "dRightShoulder", "rule": "dNotch + (sRightEdge - sNotchTip)" },
    { "key": "sCreaseStart", "rule": "sNotchTip + 0.25 * invSqrt2" },
    { "key": "dCreaseStart", "rule": "dNotch + 0.25 * invSqrt2" },
    { "key": "sCreaseEnd", "rule": "sL - hSide - botReliefDx + 0.5 * invSqrt2" },
    { "key": "sToeInner", "rule": "sCreaseEnd + hExt" },
    { "key": "sMid", "rule": "0.5 * sL" },
    { "key": "sSlopeBot", "rule": "sMid - max(0, hExt - rBot)" },
    { "key": "sLeftBot", "rule": "botReliefR + (hBot - botReliefYOff) * tand(5)" },
    { "key": "sMinorInner", "rule": "botReliefDx + hSide * tand(20)" }
  ],
  "topology": "strip",
  "stripHeightRule": "stripH",
  "panels": [
    {
      "id": "front",
      "name": "FRONT",
      "wRule": "sL",
      "topInsetRule": 0,
      "bottomInsetRule": 0,
      "edges": {
        "left": {
          "type": "custom",
          "hasCrease": true,
          "creaseStartInset": "boardD",
          "creaseEndInset": 0.2,
          "startS": "boardD",
          "startD": 0,
          "endS": "stripH - 0.2",
          "endD": 0,
          "segments": [
            { "kind": "anchor", "s": "boardD + G * tand(15)", "d": "G" },
            { "kind": "anchor", "s": "glueArcTopS", "d": "G" },
            { "kind": "arc", "s": "stripH - 0.2", "d": 0, "arcRadius": "glueR", "arch": "left" }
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
        "bottom": {
          "type": "custom",
          "hasCrease": true,
          "creaseStartInset": "botReliefDx",
          "creaseEndInset": "botReliefDx",
          "startS": 0,
          "startD": -0.2,
          "endS": "sL + botReliefDx",
          "endD": 0,
          "segments": [
            { "kind": "arc", "s": "botReliefR", "d": "botReliefYOff", "arcRadius": "botReliefR", "arch": "right" },
            { "kind": "anchor", "s": "sLeftBot", "d": "hBot" },
            { "kind": "anchor", "s": "sSlopeBot", "d": "hBot" },
            { "kind": "anchor", "s": "sMid", "d": "hSide + rBot", "radius": "rBot" },
            { "kind": "anchor", "s": "sMid", "d": "hSide" },
            { "kind": "anchor", "s": "sCreaseEnd", "d": "hSide" },
            { "kind": "anchor", "s": "sToeInner", "d": "hBot" },
            { "kind": "anchor", "s": "sRightEdge", "d": "hBot", "radius": "rBot" },
            { "kind": "anchor", "s": "sRightEdge", "d": "dRightShoulder" },
            { "kind": "anchor", "s": "sNotchTip", "d": "dNotch" },
            { "kind": "anchor", "s": "sL - botReliefDx", "d": 0 },
            { "kind": "arc", "s": "sL + botReliefDx", "d": 0, "arcRadius": "botReliefR", "arch": "right" }
          ],
          "extraFolds": [
            {
              "kind": "polyline",
              "layer": "fold",
              "points": [
                { "sRule": "sCreaseStart", "dRule": "dCreaseStart", "rRule": 0 },
                { "sRule": "sCreaseEnd", "dRule": "hSide", "rRule": 0 }
              ]
            }
          ]
        }
      }
    },
    {
      "id": "side1",
      "name": "SIDE",
      "wRule": "sW",
      "topInsetRule": "boardD",
      "bottomInsetRule": 0,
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
          "creaseStartInset": "botReliefDx",
          "creaseEndInset": "botReliefDx",
          "startS": "botReliefDx",
          "startD": 0,
          "endS": "sW - botReliefDx",
          "endD": 0,
          "segments": [
            { "kind": "anchor", "s": "sMinorInner", "d": "hSide" },
            { "kind": "anchor", "s": "hSide", "d": "hSide" }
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
          "hasCrease": true,
          "creaseStartInset": "botReliefDx",
          "creaseEndInset": "botReliefDx",
          "startS": "-botReliefDx",
          "startD": 0,
          "endS": "sL + botReliefDx",
          "endD": 0,
          "segments": [
            { "kind": "arc", "s": "botReliefR", "d": "botReliefYOff", "arcRadius": "botReliefR", "arch": "right" },
            { "kind": "anchor", "s": "sLeftBot", "d": "hBot" },
            { "kind": "anchor", "s": "sSlopeBot", "d": "hBot" },
            { "kind": "anchor", "s": "sMid", "d": "hSide + rBot", "radius": "rBot" },
            { "kind": "anchor", "s": "sMid", "d": "hSide" },
            { "kind": "anchor", "s": "sCreaseEnd", "d": "hSide" },
            { "kind": "anchor", "s": "sToeInner", "d": "hBot" },
            { "kind": "anchor", "s": "sRightEdge", "d": "hBot", "radius": "rBot" },
            { "kind": "anchor", "s": "sRightEdge", "d": "dRightShoulder" },
            { "kind": "anchor", "s": "sNotchTip", "d": "dNotch" },
            { "kind": "anchor", "s": "sL - botReliefDx", "d": 0 },
            { "kind": "arc", "s": "sL + botReliefDx", "d": 0, "arcRadius": "botReliefR", "arch": "right" }
          ],
          "extraFolds": [
            {
              "kind": "polyline",
              "layer": "fold",
              "points": [
                { "sRule": "sCreaseStart", "dRule": "dCreaseStart", "rRule": 0 },
                { "sRule": "sCreaseEnd", "dRule": "hSide", "rRule": 0 }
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
      "bottomInsetRule": 0,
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
          "creaseStartInset": "botReliefDx",
          "creaseEndInset": 0,
          "startS": "botReliefDx",
          "startD": 0,
          "endS": "p4W",
          "endD": 0,
          "segments": [
            { "kind": "anchor", "s": "sMinorInner", "d": "hSide" },
            { "kind": "anchor", "s": "hSide", "d": "hSide" }
          ]
        }
      }
    }
  ],
  "panelFolds": {
    "seam:front:side1": { "startInsetRule": "-boardD", "endInsetRule": 0.2 },
    "seam:side1:back": { "startInsetRule": 0, "endInsetRule": 0.2 },
    "seam:back:side2": { "startInsetRule": 0, "endInsetRule": 0.2 }
  },
  "cutouts": []
};

export default createDescriptor({
  id: 'ttalbbox',
  label: 'TUCK TOP AUTO-LOCK BOTTOM',
  keywords: 'tt-alb ttalb auto lock bottom crash lock tuck top carton folding box ecma a21',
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
