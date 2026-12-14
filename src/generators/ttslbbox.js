/**
 * Tuck Top Snap Lock Bottom (TT-SLB / 1-2-3 Bottom) Box Packaging Descriptor
 * MAHAFOLD — Parametric Blueprint Template
 *   - 100 x 100 x 210 mm -> N=1, non-45 deg clamped bevel
 *   - 150 x 100 x  70 mm -> N=1, 45 deg bevel
 *   - 250 x 200 x 210 mm -> N=1, non-45 deg clamped bevel
 *   - 300 x 100 x 120 mm -> N=2 double hooks & slots
 *   - 300 x  90 x 120 mm -> N=2 double hooks & slots
 *   - 300 x  80 x 120 mm -> N=3 triple hooks & slots, reduced hook
 */

import { createDescriptor } from '../primitives.js';
import { evaluateBlueprint } from '../studio/blueprint.js';

const DEG15 = (15 * Math.PI) / 180;
const TAN15 = Math.tan(DEG15);
const TAN52_5 = Math.tan((52.5 * Math.PI) / 180);

const K = {
  boardD: 0.42,
  rightClear: 0.5
};

/**
 * Computes all closed-form parametric dimensions for a Tuck Top Snap Lock Bottom carton.
 * Preserved for 3D folding rig compatibility (`src/viewer3d/rigs-phase2.js`).
 * @param {{ L: number, W: number, H: number }} dims
 */
export function computeTtslbSpec({ L, W, H }) {
  const safeL = Math.max(40, Number(L) || 150);
  const safeW = Math.max(30, Number(W) || 100);
  const safeH = Math.max(30, Number(H) || 70);

  const rawG = safeW >= 150 ? 45 : safeL >= 200 ? 35 : 16;
  const G = Math.min(rawG, Math.max(10, safeW - 2), Math.max(10, (safeH - 4) / (2 * TAN15)));

  let T = 25;
  let rawRTuck = 13;
  if (safeL <= 115) {
    T = 15;
    rawRTuck = 8;
  } else if (safeL <= 185) {
    T = 20;
    rawRTuck = 10;
  }
  const rTuck = Math.min(rawRTuck, Math.max(2, (safeL - 2 * K.boardD) / 2 - 1), T - 1);

  const rawDust = safeW / 2 + rTuck;
  const hDust = Math.min(rawDust, safeL / 2);
  const dustClamped = rawDust > safeL / 2 + 1e-6;

  const N = Math.max(1, Math.floor(safeL / safeW - 0.5 + 1e-9));

  const bevelClamped = safeL < 1.5 * safeW;
  const D = bevelClamped ? Math.floor(safeL / 3 + 1e-9) : safeW / 2 - 0.5;
  const hSh = safeW / 2;
  const bevelDeg = (Math.atan2(D, hSh) * 180) / Math.PI;

  const M = safeL - 2 * D;
  const wSlot = Math.floor(M / (2 * N - 1) + 1e-9);
  const wMid = N > 1 ? (M - N * wSlot) / (N - 1) : 0;
  const wHook = wSlot - K.boardD;
  const wHookGap = wMid + K.boardD;

  const hHookS = safeW <= 85 ? 15 : 16;
  const rawRHook = safeW <= 85 ? 5 : 6;
  const maxRHook = Math.min(
    wHook / 2 - 0.5,
    N > 1 ? wMid / 2 - 0.5 : 999,
    D - 1,
    safeW / 2 - 1
  );
  const rHook = Math.max(2, Math.min(rawRHook, maxRHook));
  const hHookTotal = hHookS + rHook;

  const dyExt = N === 1 ? Math.round(0.4 * wSlot) : hHookTotal + 0.5;
  const hSide = D + dyExt;
  const wSideFlat = safeW / 2 - 0.5 + dyExt * TAN15 - rHook * TAN52_5;

  const netW = G + 2 * safeL + 2 * safeW - K.rightClear;
  const netH = T + safeW + safeH - K.boardD + hSh + hHookTotal;

  return {
    L: safeL,
    W: safeW,
    H: safeH,
    G,
    T,
    rTuck,
    hDust,
    dustClamped,
    N,
    bevelClamped,
    bevelDeg,
    D,
    hSh,
    M,
    wSlot,
    wMid,
    wHook,
    wHookGap,
    hHookS,
    rHook,
    hHookTotal,
    dyExt,
    hSide,
    wSideFlat,
    netW,
    netH
  };
}

/**
 * Validates TT-SLB dimensions in millimeters and computes operational limits/warnings.
 */
export function limitsTtslbMm(L, W, H) {
  const min = { L: 45, W: 35, H: 35 };
  const errors = [];
  const warnings = [];
  if (!Number.isFinite(L) || !Number.isFinite(W) || !Number.isFinite(H) || L <= 0 || W <= 0 || H <= 0) {
    errors.push('Semua dimensi (L, W, H) harus berupa angka positif.');
    return { ok: false, errors, warnings, min };
  }
  if (L < min.L) errors.push(`Panjang L minimal ${min.L} mm (${min.L / 10} cm).`);
  if (W < min.W) errors.push(`Lebar W minimal ${min.W} mm (${min.W / 10} cm).`);
  if (H < min.H) errors.push(`Tinggi H minimal ${min.H} mm (${min.H / 10} cm).`);

  if (errors.length === 0) {
    const s = computeTtslbSpec({ L, W, H });
    if (s.N > 1) {
      warnings.push(`Rezim Multi-Lock (${s.N}Ã— Hooks & Slots): L/W = ${(L / W).toFixed(2)} â‰¥ ${(s.N + 0.5).toFixed(1)}.`);
    }
    if (s.bevelClamped) {
      warnings.push(`Sudut bevel bawah non-45Â° (${s.bevelDeg.toFixed(1)}Â°, D=${s.D} mm) karena L < 1,5Â·W.`);
    }
    if (s.dustClamped) {
      warnings.push(`Tinggi dust flap atas dibatasi ke L/2 (${s.hDust.toFixed(1)} mm) agar tidak bertabrakan.`);
    }
    if (s.wSlot < 16) {
      warnings.push(`Lebar slot kunci sangat sempit (${s.wSlot} mm).`);
    }
  }

  return { ok: errors.length === 0, errors, warnings, min };
}

export const STUDIO_BLUEPRINT = {
  "schemaVersion": 1,
  "id": "ttslbbox",
  "label": "TUCK TOP SNAP-LOCK BOTTOM",
  "keywords": "tt-slb ttslb tuck top snap lock bottom 1-2-3 bottom carton folding box",
  "bleedMode": "offset",
  "icon": "<svg xmlns=\"http://www.w3.org/2000/svg\" id=\"Layer_2\" data-name=\"Layer 2\" viewBox=\"0 0 317.56 433.4\" class=\"bt-icon\" aria-hidden=\"true\" fill=\"none\"><g id=\"Layer_1-2\" data-name=\"Layer 1\"><g><polygon points=\"286.76 176.73 286.76 357.4 214.76 429.4 214.76 248.73 286.76 176.73\" fill=\"none\" stroke=\"currentColor\" stroke-linecap=\"round\" stroke-linejoin=\"round\" stroke-width=\"8\"/><polygon points=\"214.76 248.73 214.76 429.4 36.1 393.4 36.1 212.73 214.76 248.73\" fill=\"none\" stroke=\"currentColor\" stroke-linecap=\"round\" stroke-linejoin=\"round\" stroke-width=\"8\"/><polygon points=\"108.1 140.73 36.1 212.73 25.91 188.19 28.7 181.2 4 110.36 63.19 56.77 108.1 140.73\" fill=\"none\" stroke=\"currentColor\" stroke-linecap=\"round\" stroke-linejoin=\"round\" stroke-width=\"8\"/><polygon points=\"313.56 117.55 286.76 176.73 214.76 248.73 234.68 208.83 241.67 206.03 257.18 170.77 288.39 141.31 313.56 117.55\" fill=\"none\" stroke=\"currentColor\" stroke-linecap=\"round\" stroke-linejoin=\"round\" stroke-width=\"8\"/><polygon points=\"257.18 170.77 241.67 206.03 234.68 208.83 214.76 248.73 36.1 212.73 108.1 140.73 257.18 170.77\" fill=\"none\" stroke=\"currentColor\" stroke-linecap=\"round\" stroke-linejoin=\"round\" stroke-width=\"8\"/><path d=\"M293.13,37.96l-4.74,103.35-31.21,29.46-149.08-30.04V25l162.5,29.77c1.67.31,3.39-.16,4.68-1.28l17.85-15.53Z\" fill=\"none\" stroke=\"currentColor\" stroke-linecap=\"round\" stroke-linejoin=\"round\" stroke-width=\"8\"/><path d=\"M293.13,37.96l-17.85,15.53c-1.29,1.12-3.01,1.59-4.68,1.28L108.1,25l-8.47-1.55c-4.61-.85-6.2-6.65-2.67-9.73l11.14-9.72,185.03,33.96Z\" fill=\"none\" stroke=\"currentColor\" stroke-linecap=\"round\" stroke-linejoin=\"round\" stroke-width=\"8\"/><line x1=\"108.1\" y1=\"140.73\" x2=\"108.1\" y2=\"227.238\" fill=\"none\" stroke=\"currentColor\" stroke-linecap=\"round\" stroke-linejoin=\"round\" stroke-width=\"8\"/></g></g></svg>",
  "params": [
    { "key": "L", "label": "Length (L)", "unit": "mm", "def": 150, "min": 45, "max": 2000, "step": 1, "type": "number" },
    { "key": "W", "label": "Width (W)", "unit": "mm", "def": 100, "min": 35, "max": 2000, "step": 1, "type": "number" },
    { "key": "H", "label": "Height (H)", "unit": "mm", "def": 70, "min": 35, "max": 2000, "step": 1, "type": "number" },
    { "key": "bleed", "label": "Bleed", "unit": "mm", "def": 3, "min": 0, "max": 20, "step": 0.5, "type": "number" }
  ],
  "features": [],
  "constraints": [
    {
      "id": "ttslb-narrow-lw",
      "terms": { "L": 1, "W": -0.9 },
      "op": ">=",
      "rhs": 0,
      "severity": "warn",
      "message": "Length (L) is shorter than 0.9Ã— Width (W); verify central snap-lock hook clearance."
    }
  ],
  "variables": [
    { "key": "sL", "rule": "max(40, L)" },
    { "key": "sW", "rule": "max(30, W)" },
    { "key": "sH", "rule": "max(30, H)" },
    { "key": "boardD", "rule": 0.42 },
    { "key": "rNotch", "rule": 0.55 },
    { "key": "notchDx", "rule": 3.4 },
    { "key": "notchDy", "rule": 3.4 },
    { "key": "dustTopDx", "rule": 4.4 },
    { "key": "stepInset", "rule": 0.25 },
    { "key": "rightClear", "rule": 0.5 },
    { "key": "botReliefR", "rule": 0.5 },
    { "key": "botReliefYOff", "rule": 0.3 },
    { "key": "p4W", "rule": "sW - rightClear" },
    { "key": "rawG", "rule": "ifge(sW, 150, 45, ifge(sL, 200, 35, 16))" },
    { "key": "G", "rule": "min(rawG, max(10, sW - 2), max(10, (sH - 4) / (2 * tand(15))))" },
    { "key": "gTap", "rule": "G * tand(15)" },
    { "key": "T", "rule": "ifle(sL, 115, 15, ifle(sL, 185, 20, 25))" },
    { "key": "rawRTuck", "rule": "ifle(sL, 115, 8, ifle(sL, 185, 10, 13))" },
    { "key": "rTuck", "rule": "min(rawRTuck, max(2, (sL - 2 * boardD) / 2 - 1), T - 1)" },
    { "key": "hDust", "rule": "min(sW / 2 + rTuck, sL / 2)" },
    { "key": "dxDust", "rule": "hDust * tand(13)" },
    { "key": "topTuckCreaseD", "rule": "sW - boardD" },
    { "key": "topTipD", "rule": "sW + T - boardD" },
    { "key": "notchFoldDx", "rule": "rNotch + sqrt(rNotch * rNotch - boardD * boardD)" },
    { "key": "notchNvx", "rule": "notchDx - rNotch" },
    { "key": "notchNvy", "rule": "-(notchDy - boardD)" },
    { "key": "notchDist", "rule": "hypot(notchNvx, notchNvy)" },
    { "key": "notchArcEnd", "rule": "atan2d(notchNvy, notchNvx) - asind(rNotch / notchDist) + 90" },
    { "key": "relTanS", "rule": "rNotch + rNotch * cosd(notchArcEnd)" },
    { "key": "relTanD", "rule": "boardD - rNotch * sind(notchArcEnd)" },
    { "key": "N", "rule": "max(1, floor(sL / sW - 0.5 + 0.000000001))" },
    { "key": "D", "rule": "iflt(sL, 1.5 * sW, floor(sL / 3 + 0.000000001), sW / 2 - 0.5)" },
    { "key": "hSh", "rule": "sW / 2" },
    { "key": "M", "rule": "sL - 2 * D" },
    { "key": "wSlot", "rule": "floor(M / (2 * N - 1) + 0.000000001)" },
    { "key": "wMid", "rule": "ifgt(N, 1, (M - N * wSlot) / (N - 1), 0)" },
    { "key": "wHook", "rule": "wSlot - boardD" },
    { "key": "wHookGap", "rule": "wMid + boardD" },
    { "key": "hHookS", "rule": "ifle(sW, 85, 15, 16)" },
    { "key": "rawRHook", "rule": "ifle(sW, 85, 5, 6)" },
    { "key": "maxRHook", "rule": "min(wHook / 2 - 0.5, ifgt(N, 1, wMid / 2 - 0.5, 999), D - 1, sW / 2 - 1)" },
    { "key": "rHook", "rule": "max(2, min(rawRHook, maxRHook))" },
    { "key": "hHookTotal", "rule": "hHookS + rHook" },
    { "key": "hBotMax", "rule": "hSh + hHookTotal" },
    { "key": "dyExt", "rule": "ifeq(N, 1, round(0.4 * wSlot), hHookTotal + 0.5)" },
    { "key": "hSide", "rule": "D + dyExt" },
    { "key": "dx3", "rule": "D + boardD / 2" },
    { "key": "dy3", "rule": "hSh - botReliefYOff" },
    { "key": "dist3", "rule": "hypot(dx3, dy3)" },
    { "key": "t3", "rule": "atan2d(dy3, dx3) - acosd(botReliefR / dist3)" },
    { "key": "t4", "rule": "-180 - t3" },
    { "key": "dx2", "rule": "sW / 2" },
    { "key": "dy2", "rule": "D - botReliefYOff" },
    { "key": "dist2", "rule": "hypot(dx2, dy2)" },
    { "key": "t2", "rule": "atan2d(dy2, dx2) - acosd(botReliefR / dist2)" }
  ],
  "topology": "strip",
  "stripHeightRule": "sH",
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
          "endS": "sH - 0.2",
          "endD": 0,
          "segments": [
            { "kind": "anchor", "s": "boardD + gTap", "d": "G" },
            { "kind": "anchor", "s": "sH - 0.2 - gTap", "d": "G" }
          ]
        },
        "top": {
          "type": "custom",
          "mirror": true,
          "hasCrease": true,
          "segments": [
            { "kind": "dir", "dir": "out", "length": "topTuckCreaseD" },
            { "kind": "dir", "dir": "forward", "length": "boardD" },
            { "kind": "anchor", "anchorRef": "start", "offsetS": "boardD", "targetD": "topTipD", "radius": "rTuck" }
          ],
          "extraFolds": [
            { "kind": "across", "layer": "fold", "dRule": "topTuckCreaseD", "startInsetRule": 0, "endInsetRule": 0 },
            {
              "kind": "polyline",
              "layer": "cut",
              "mirror": true,
              "points": [
                { "sRule": 0, "dRule": "topTuckCreaseD", "rRule": 0 },
                { "sRule": "boardD", "dRule": "topTuckCreaseD", "rRule": 0 }
              ]
            }
          ]
        },
        "bottom": {
          "type": "custom",
          "hasCrease": true,
          "creaseStartInset": 0.4,
          "creaseEndInset": 0.4,
          "startS": 0,
          "startD": -0.2,
          "endS": "sL - rightClear",
          "endD": "botReliefYOff",
          "segments": [
            { "kind": "arc", "s": "rightClear", "d": "botReliefYOff", "arcRadius": "botReliefR", "arch": "right" },
            { "kind": "anchor", "s": "rightClear", "d": "hBotMax" },
            { "kind": "anchor", "s": "D", "d": "hBotMax", "radius": "rHook" },
            { "kind": "dir", "dir": "in", "length": "hHookTotal" },
            {
              "kind": "repeat",
              "countRule": "N",
              "indexVar": "repIdx",
              "segments": [
                { "kind": "dir", "dir": "forward", "length": "wSlot" },
                { "kind": "dir", "dir": "out", "length": "hHookTotal", "radius": "rHook", "enabledWhen": "repIdx < N - 1" },
                { "kind": "dir", "dir": "forward", "length": "wMid", "radius": "rHook", "enabledWhen": "repIdx < N - 1" },
                { "kind": "dir", "dir": "in", "length": "hHookTotal", "enabledWhen": "repIdx < N - 1" }
              ]
            },
            { "kind": "dir", "dir": "out", "length": "hHookTotal", "radius": "rHook" },
            { "kind": "anchor", "s": "sL - rightClear", "d": "hBotMax" }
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
            { "kind": "anchor", "anchorRef": "start", "offsetS": "dustTopDx", "targetD": "hDust" },
            { "kind": "anchor", "anchorRef": "end", "offsetS": "-stepInset - dxDust", "targetD": "hDust" }
          ]
        },
        "bottom": {
          "type": "custom",
          "hasCrease": true,
          "creaseStartInset": 0.407,
          "creaseEndInset": 0.4,
          "startS": "-rightClear",
          "startD": "botReliefYOff",
          "endS": "sW - rightClear",
          "endD": "botReliefYOff",
          "segments": [
            { "kind": "arc", "s": "botReliefR * cosd(t2)", "d": "botReliefYOff + botReliefR * sind(t2)", "arcRadius": "botReliefR", "arch": "right" },
            { "kind": "anchor", "s": "sW / 2", "d": "D" },
            { "kind": "anchor", "s": "sW / 2 - dyExt * tand(15)", "d": "hSide", "radius": "rHook" },
            { "kind": "anchor", "s": "sW - rightClear", "d": "hSide" }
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
          "creaseStartInset": 0.406,
          "creaseEndInset": 0.406,
          "startS": "-rightClear",
          "startD": "botReliefYOff",
          "endS": "sL + rightClear",
          "endD": "botReliefYOff",
          "segments": [
            { "kind": "arc", "s": "botReliefR * cosd(t3)", "d": "botReliefYOff + botReliefR * sind(t3)", "arcRadius": "botReliefR", "arch": "right" },
            { "kind": "anchor", "s": "D + boardD / 2", "d": "hSh" },
            {
              "kind": "repeat",
              "countRule": "N",
              "indexVar": "repIdx",
              "segments": [
                { "kind": "dir", "dir": "out", "length": "hHookTotal", "radius": "rHook" },
                { "kind": "dir", "dir": "forward", "length": "wHook", "radius": "rHook" },
                { "kind": "dir", "dir": "in", "length": "hHookTotal" },
                { "kind": "dir", "dir": "forward", "length": "wHookGap", "enabledWhen": "repIdx < N - 1" }
              ]
            },
            { "kind": "anchor", "s": "sL + botReliefR * cosd(t4)", "d": "botReliefYOff + botReliefR * sind(t4)" },
            { "kind": "arc", "s": "sL + rightClear", "d": "botReliefYOff", "arcRadius": "botReliefR", "arch": "right" }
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
            { "kind": "anchor", "anchorRef": "start", "offsetS": "stepInset + dxDust", "targetD": "hDust" },
            { "kind": "anchor", "anchorRef": "end", "offsetS": "-dustTopDx", "targetD": "hDust" },
            { "kind": "anchor", "anchorRef": "end", "offsetS": "-notchDx", "targetD": "notchDy" }
          ]
        },
        "bottom": {
          "type": "custom",
          "hasCrease": true,
          "creaseStartInset": 0.4,
          "creaseEndInset": 0,
          "startS": "rightClear",
          "startD": "botReliefYOff",
          "endS": "p4W",
          "endD": 0,
          "segments": [
            { "kind": "anchor", "s": "rightClear", "d": "hSide" },
            { "kind": "anchor", "s": "sW / 2 + dyExt * tand(15)", "d": "hSide", "radius": "rHook" },
            { "kind": "anchor", "s": "sW / 2", "d": "D" }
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
  id: 'ttslbbox',
  label: 'TUCK TOP SNAP-LOCK BOTTOM',
  keywords: 'tt-slb ttslb tuck top snap lock bottom 1-2-3 bottom carton folding box',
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
