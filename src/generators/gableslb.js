/**
 * Gable Box with Snap Lock Bottom (1-2-3 Bottom) Packaging Descriptor
 * MAHAFOLD — Parametric Blueprint Template
 *   - 150 x 150 x 160 mm -> N=1, G=19, hHandle=75, R_peak=20
 *   - 150 x 150 x 250 mm -> N=1, G=19, hHandle=75, H=250
 *   - 200 x 200 x 125 mm -> N=1, G=35, hHandle=80, R_peak=20
 *   - 210 x  70 x  70 mm -> N=2, G=19, hHandle=35, R_peak=12, hHook=18
 */

import { createDescriptor } from '../primitives.js';
import { evaluateBlueprint } from '../studio/blueprint.js';

const DEG15 = (15 * Math.PI) / 180;
const TAN15 = Math.tan(DEG15);

const K = {
  rightClear: 0.5,
  slotR: 1.5
};

/**
 * Computes all closed-form parametric dimensions for a Gable Snap Lock Bottom box.
 * Preserved for 3D folding rig compatibility (`src/viewer3d/rigs-phase2.js`).
 * @param {{ L: number, W: number, H: number }} dims
 */
export function computeGableSlbSpec({ L, W, H }) {
  const safeL = Math.max(50, Number(L) || 150);
  const safeW = Math.max(40, Number(W) || 150);
  const safeH = Math.max(35, Number(H) || 160);

  const boardD = safeW <= 90 ? 0.35 : 0.42;
  const rawG = safeW >= 180 ? 35 : 19;
  const G = Math.min(rawG, Math.max(10, safeW - 2), Math.max(10, (safeH - 4) / (2 * TAN15)));

  const hRoof = safeW / 2;
  const hHandle = Math.min(80, safeW / 2);
  const yGableFold = hHandle;
  const yTopFold = hHandle + hRoof;
  const yBotFold = yTopFold + safeH;

  const rawEarR =
    safeW <= 90
      ? Math.max(5, Math.round(safeW * 0.1))
      : Math.min(16, Math.round(safeW / 15));
  const earR = Math.min(rawEarR, Math.max(4, safeL / 10));

  let earY;
  if (safeW <= 90) earY = Math.round(hHandle * 0.4);
  else if (safeW <= 170) earY = Math.round(hHandle / 3);
  else earY = Math.round(hHandle * 0.3625);

  const slAng = safeW <= 90 ? 55 : safeW <= 170 ? 67 : 61;
  const rTop = boardD;
  const slRad = (slAng * Math.PI) / 180;
  const tTop = rTop * Math.tan(slRad / 2);
  const rawUnrSlDx = earY / Math.tan(slRad);
  const maxSlDx = Math.max(2, (safeL - 4 * earR - 6 - 2 * tTop) / 2);
  const unrSlDx = Math.min(rawUnrSlDx, maxSlDx);
  const effSlRad = Math.atan2(earY, unrSlDx);
  const effSlAng = (effSlRad * 180) / Math.PI;
  const effTTop = rTop * Math.tan(effSlRad / 2);

  const hcW = Math.min(
    Math.max(16, Math.round(safeL / 3)),
    Math.max(16, safeL - 4 * earR - 12)
  );
  const hcH = Math.min(
    30,
    Math.max(12, Math.round(safeW * 0.257)),
    Math.max(12, hHandle - 6),
    Math.max(12, hcW - 4)
  );
  const hcR = hcH / 2;
  const hcFlat = Math.max(2, hcW - hcH);
  const hcYRaw =
    safeW <= 90 ? Math.max(8, hHandle - hcH) : safeW <= 170 ? 23 : 25;
  const hcY = Math.max(6, Math.min(hcYRaw, hHandle - hcH));

  const rPeak = Math.min(20, Math.max(8, Math.round(safeW * 0.1714)));
  const hTri = Math.min(93.09, safeW * 0.66513);
  const thetaPeak = Math.atan2(hTri, safeW / 2);
  const dxPeakArc = rPeak * Math.sin(thetaPeak);
  const dyPeakArc = rPeak * (1 - Math.cos(thetaPeak));
  const dxPeakLine = safeW / 2 - dxPeakArc;
  const dyPeakLine = dxPeakLine * Math.tan(thetaPeak);
  const peakHeight = dyPeakLine + dyPeakArc;
  const yPeakTop = yTopFold - peakHeight;
  const yPeakTan = yTopFold - dyPeakLine;
  const yPeakCenter = yPeakTop + rPeak;

  const slotR = K.slotR;
  const slotGap = Math.min(25, Math.max(8, Math.round(safeW * 0.1857)));
  const ySideTopFold = yTopFold - boardD;
  const ySlotBot = ySideTopFold;
  const ySlotTop = Math.min(yPeakTop + slotGap, ySlotBot - 2 * slotR - 4);
  const sideTopInset = boardD / Math.tan(thetaPeak);

  const N = Math.max(1, Math.floor(safeL / safeW - 0.5 + 1e-9));
  const bevelClamped = safeL < 1.5 * safeW;
  const D = bevelClamped ? (safeL - Math.round(safeL / 3)) / 2 : safeW / 2;
  const hSh = safeW / 2;
  const bevelDeg = (Math.atan2(D, hSh) * 180) / Math.PI;

  const M = safeL - 2 * D;
  const wSlot = Math.round(M / (2 * N - 1));
  const wMid = N > 1 ? (M - N * wSlot) / (N - 1) : 0;
  const hookClear = N >= 2 ? 0.5 : 0.42;
  const wHook = wSlot - hookClear;
  const wHookGap = wMid + hookClear;

  const hHookTotal = Math.max(18, Math.round(safeW * 0.2));
  const rawRHook = Math.max(5, Math.round(safeW * 0.05));
  const rHook = Math.max(
    2,
    Math.min(
      rawRHook,
      wHook / 2 - 0.5,
      N > 1 ? wMid / 2 - 0.5 : 999,
      D - 1,
      safeW / 2 - 1,
      hHookTotal - 4
    )
  );
  const hHookS = Math.max(4, hHookTotal - rHook);

  const dyExt = Math.max(
    rHook + 1,
    N === 1 ? Math.round(0.4 * wSlot) : hHookTotal
  );
  const hSide = D + dyExt;

  const netW = G + 2 * safeL + 2 * safeW - K.rightClear;
  const netH = yBotFold + hSh + hHookTotal;

  return {
    L: safeL,
    W: safeW,
    H: safeH,
    boardD,
    G,
    hRoof,
    hHandle,
    yGableFold,
    yTopFold,
    yBotFold,
    earR,
    earY,
    slAng: effSlAng,
    rTop,
    unrSlDx,
    tTop: effTTop,
    hcW,
    hcH,
    hcR,
    hcFlat,
    hcY,
    rPeak,
    hTri,
    thetaPeak,
    dxPeakArc,
    dyPeakLine,
    peakHeight,
    yPeakTop,
    yPeakTan,
    yPeakCenter,
    slotR,
    slotGap,
    ySideTopFold,
    ySlotTop,
    ySlotBot,
    sideTopInset,
    N,
    bevelClamped,
    bevelDeg,
    D,
    hSh,
    M,
    wSlot,
    wMid,
    hookClear,
    wHook,
    wHookGap,
    hHookTotal,
    rHook,
    hHookS,
    dyExt,
    hSide,
    netW,
    netH
  };
}

/**
 * Validates Gable SLB dimensions in millimeters and computes operational limits/warnings.
 */
export function limitsGableSlbMm(L, W, H) {
  const min = { L: 60, W: 45, H: 40 };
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
    const s = computeGableSlbSpec({ L, W, H });
    if (s.N > 1) {
      warnings.push(`Rezim Multi-Lock (${s.N}Ã— Hooks & Slots): L/W = ${(L / W).toFixed(2)} â‰¥ ${(s.N + 0.5).toFixed(1)}.`);
    }
    if (s.bevelClamped) {
      warnings.push(`Sudut bevel bawah non-45Â° (${s.bevelDeg.toFixed(1)}Â°, D=${s.D.toFixed(1)} mm) karena L < 1,5Â·W.`);
    }
    if (s.wSlot < 18) {
      warnings.push(`Lebar slot snap-lock sempit (${s.wSlot} mm).`);
    }
  }

  return { ok: errors.length === 0, errors, warnings, min };
}

export const STUDIO_BLUEPRINT = {
  "schemaVersion": 1,
  "id": "gableslb",
  "label": "GABLE BOX AUTO-LOCK BOTTOM",
  "keywords": "gable snap lock bottom 1-2-3 bottom handle carrier gift box",
  "bleedMode": "offset",
  "icon": "<svg xmlns=\"http://www.w3.org/2000/svg\" id=\"Layer_2\" data-name=\"Layer 2\" viewBox=\"0 0 360.154 239.98\" class=\"bt-icon\" aria-hidden=\"true\" fill=\"none\"><g id=\"Layer_1-2\" data-name=\"Layer 1\"><g><line x1=\"258.341\" y1=\"50.27\" x2=\"102.891\" y2=\"26.89\" fill=\"none\" stroke=\"currentColor\" stroke-linecap=\"round\" stroke-linejoin=\"round\" stroke-width=\"8\"/><line x1=\"284.154\" y1=\"235.98\" x2=\"356.154\" y2=\"163.98\" fill=\"none\" stroke=\"currentColor\" stroke-linecap=\"round\" stroke-linejoin=\"round\" stroke-width=\"8\"/><line x1=\"4\" y1=\"94.84\" x2=\"4\" y2=\"193.84\" fill=\"none\" stroke=\"currentColor\" stroke-linecap=\"round\" stroke-linejoin=\"round\" stroke-width=\"8\"/><line x1=\"284.154\" y1=\"136.98\" x2=\"284.154\" y2=\"235.98\" fill=\"none\" stroke=\"currentColor\" stroke-linecap=\"round\" stroke-linejoin=\"round\" stroke-width=\"8\"/><path d=\"M356.15,64.98l-36,36v-55.81l36,19.81Z\" fill=\"none\" stroke=\"currentColor\" stroke-linecap=\"round\" stroke-linejoin=\"round\" stroke-width=\"8\"/><line x1=\"356.151\" y1=\"163.98\" x2=\"356.151\" y2=\"64.98\" fill=\"none\" stroke=\"currentColor\" stroke-linecap=\"round\" stroke-linejoin=\"round\" stroke-width=\"8\"/><line x1=\"4\" y1=\"193.84\" x2=\"284.154\" y2=\"235.98\" fill=\"none\" stroke=\"currentColor\" stroke-linecap=\"round\" stroke-linejoin=\"round\" stroke-width=\"8\"/><path d=\"M55.69,16.1c-.01.36-.02.72-.02,1.07l-15.67,23.55V13.66c0-12.24,16.04-14.33,15.69,2.44Z\" fill=\"none\" stroke=\"currentColor\" stroke-linecap=\"round\" stroke-linejoin=\"round\" stroke-width=\"8\"/><polygon points=\"258.341 50.27 282.591 78.25 77.561 50.42 102.891 26.89 107.251 22.84 253.93 45.18 258.341 50.27\" fill=\"none\" stroke=\"currentColor\" stroke-linecap=\"round\" stroke-linejoin=\"round\" stroke-width=\"8\"/><path d=\"M320.15,43.95v55.07l-18.52-32.67v-22.4c0-1.94.39-3.59,1.05-4.95,3.91-8.07,17.47-5.95,17.47,4.95Z\" fill=\"none\" stroke=\"currentColor\" stroke-linecap=\"round\" stroke-linejoin=\"round\" stroke-width=\"8\"/><polygon points=\"282.591 78.25 77.561 50.42 102.891 26.89 107.251 22.84 253.93 45.18 258.341 50.27 282.591 78.25\" fill=\"none\" stroke=\"currentColor\" stroke-linecap=\"round\" stroke-linejoin=\"round\" stroke-width=\"8\"/><path d=\"M277.221,32.39L83.301,4l-11.55,11.93-16.41,16.95.01-.49-15.35,26.45,246.59,37.09,2.44-41.05.29-4.9-12.1-17.59ZM77.561,50.42l25.33-23.53,4.36-4.05,146.68,22.34,4.41,5.09,24.25,27.98-205.03-27.83Z\" fill=\"none\" stroke=\"currentColor\" stroke-linecap=\"round\" stroke-linejoin=\"round\" stroke-width=\"8\"/><path d=\"M55.341,32.88l.01-.49-15.35,26.45L4.001,94.84l36-54.12,15.67-23.55,8.76-13.17,7.32,11.93-16.41,16.95Z\" fill=\"none\" stroke=\"currentColor\" stroke-linecap=\"round\" stroke-linejoin=\"round\" stroke-width=\"8\"/><polygon points=\"286.591 95.93 284.15 136.98 4.001 94.84 40.001 58.84 286.591 95.93\" fill=\"none\" stroke=\"currentColor\" stroke-linecap=\"round\" stroke-linejoin=\"round\" stroke-width=\"8\"/><path d=\"M320.15,99.02v1.96l-36,36,4.88-82.1.29-4.9,1.01-16.98,12.35,6c-.66,1.36-1.05,3.01-1.05,4.95v22.4l18.52,32.67Z\" fill=\"none\" stroke=\"currentColor\" stroke-linecap=\"round\" stroke-linejoin=\"round\" stroke-width=\"8\"/><polyline points=\"321.261 100.98 320.861 100.27 320.151 99.02\" fill=\"none\" stroke=\"currentColor\" stroke-linecap=\"round\" stroke-linejoin=\"round\" stroke-width=\"8\"/><line x1=\"301.631\" y1=\"66.35\" x2=\"300.061\" y2=\"63.58\" fill=\"none\" stroke=\"currentColor\" stroke-linecap=\"round\" stroke-linejoin=\"round\" stroke-width=\"8\"/><line x1=\"58.541\" y1=\"26.89\" x2=\"55.351\" y2=\"32.39\" fill=\"none\" stroke=\"currentColor\" stroke-linecap=\"round\" stroke-linejoin=\"round\" stroke-width=\"8\"/></g></g></svg>",
  "params": [
    { "key": "L", "label": "Length (L)", "unit": "mm", "def": 150, "min": 60, "max": 2000, "step": 1, "type": "number" },
    { "key": "W", "label": "Width (W)", "unit": "mm", "def": 150, "min": 45, "max": 2000, "step": 1, "type": "number" },
    { "key": "H", "label": "Height (H)", "unit": "mm", "def": 160, "min": 40, "max": 2000, "step": 1, "type": "number" },
    { "key": "bleed", "label": "Bleed", "unit": "mm", "def": 3, "min": 0, "max": 20, "step": 0.5, "type": "number" }
  ],
  "features": [],
  "constraints": [
    {
      "id": "gableslb-narrow-lw",
      "terms": { "L": 1, "W": -0.9 },
      "op": ">=",
      "rhs": 0,
      "severity": "warn",
      "message": "Length (L) is shorter than 0.9Ã— Width (W); verify central snap-lock hook clearance."
    }
  ],
  "variables": [
    { "key": "sL", "rule": "max(50, L)" },
    { "key": "sW", "rule": "max(40, W)" },
    { "key": "sH", "rule": "max(35, H)" },
    { "key": "rightClear", "rule": 0.5 },
    { "key": "botReliefR", "rule": 0.5 },
    { "key": "botReliefYOff", "rule": 0.3 },
    { "key": "slotR", "rule": 1.5 },
    { "key": "p4W", "rule": "sW - rightClear" },
    { "key": "boardD", "rule": "ifle(sW, 90, 0.35, 0.42)" },
    { "key": "rawG", "rule": "ifge(sW, 180, 35, 19)" },
    { "key": "G", "rule": "min(rawG, max(10, sW - 2), max(10, (sH - 4) / (2 * tand(15))))" },
    { "key": "gTap", "rule": "G * tand(15)" },
    { "key": "hRoof", "rule": "sW / 2" },
    { "key": "hHandle", "rule": "min(80, sW / 2)" },
    { "key": "yGableFold", "rule": "hHandle" },
    { "key": "yTopFold", "rule": "hHandle + hRoof" },
    { "key": "rawEarR", "rule": "ifle(sW, 90, max(5, round(sW * 0.1)), min(16, round(sW / 15)))" },
    { "key": "earR", "rule": "min(rawEarR, max(4, sL / 10))" },
    { "key": "earY", "rule": "ifle(sW, 90, round(hHandle * 0.4), ifle(sW, 170, round(hHandle / 3), round(hHandle * 0.3625)))" },
    { "key": "dEar", "rule": "yTopFold - earY" },
    { "key": "slAng", "rule": "ifle(sW, 90, 55, ifle(sW, 170, 67, 61))" },
    { "key": "rTop", "rule": "boardD" },
    { "key": "tTop", "rule": "rTop * tand(slAng / 2)" },
    { "key": "rawUnrSlDx", "rule": "earY / tand(slAng)" },
    { "key": "maxSlDx", "rule": "max(2, (sL - 4 * earR - 6 - 2 * tTop) / 2)" },
    { "key": "unrSlDx", "rule": "min(rawUnrSlDx, maxSlDx)" },
    { "key": "hcW", "rule": "min(max(16, round(sL / 3)), max(16, sL - 4 * earR - 12))" },
    { "key": "hcH", "rule": "min(30, max(12, round(sW * 0.257)), max(12, hHandle - 6), max(12, hcW - 4))" },
    { "key": "hcR", "rule": "hcH / 2" },
    { "key": "hcFlat", "rule": "max(2, hcW - hcH)" },
    { "key": "hcTotalW", "rule": "hcFlat + 2 * hcR" },
    { "key": "hcYRaw", "rule": "ifle(sW, 90, max(8, hHandle - hcH), ifle(sW, 170, 23, 25))" },
    { "key": "hcY", "rule": "max(6, min(hcYRaw, hHandle - hcH))" },
    { "key": "hcOffsetY", "rule": "hcY + hcR - yTopFold" },
    { "key": "rPeak", "rule": "min(20, max(8, round(sW * 0.1714)))" },
    { "key": "hTri", "rule": "min(93.09, sW * 0.66513)" },
    { "key": "thetaPeakDeg", "rule": "atan2d(hTri, sW / 2)" },
    { "key": "dxPeakArc", "rule": "rPeak * sind(thetaPeakDeg)" },
    { "key": "dyPeakArc", "rule": "rPeak * (1 - cosd(thetaPeakDeg))" },
    { "key": "dxPeakLine", "rule": "sW / 2 - dxPeakArc" },
    { "key": "dyPeakLine", "rule": "dxPeakLine * tand(thetaPeakDeg)" },
    { "key": "peakHeight", "rule": "dyPeakLine + dyPeakArc" },
    { "key": "yPeakTop", "rule": "yTopFold - peakHeight" },
    { "key": "slotGap", "rule": "min(25, max(8, round(sW * 0.1857)))" },
    { "key": "ySideTopFold", "rule": "yTopFold - boardD" },
    { "key": "ySlotBot", "rule": "ySideTopFold" },
    { "key": "ySlotTop", "rule": "min(yPeakTop + slotGap, ySlotBot - 2 * slotR - 4)" },
    { "key": "slotH", "rule": "ySlotBot - ySlotTop" },
    { "key": "slotOffsetY", "rule": "(ySlotTop + ySlotBot) / 2 - yTopFold" },
    { "key": "sideTopInset", "rule": "boardD / tand(thetaPeakDeg)" },
    { "key": "N", "rule": "max(1, floor(sL / sW - 0.5 + 0.000000001))" },
    { "key": "D", "rule": "iflt(sL, 1.5 * sW, (sL - round(sL / 3)) / 2, sW / 2)" },
    { "key": "hSh", "rule": "sW / 2" },
    { "key": "M", "rule": "sL - 2 * D" },
    { "key": "wSlot", "rule": "round(M / (2 * N - 1))" },
    { "key": "wMid", "rule": "ifgt(N, 1, (M - N * wSlot) / (N - 1), 0)" },
    { "key": "hookClear", "rule": "ifge(N, 2, 0.5, 0.42)" },
    { "key": "wHook", "rule": "wSlot - hookClear" },
    { "key": "wHookGap", "rule": "wMid + hookClear" },
    { "key": "hHookTotal", "rule": "max(18, round(sW * 0.2))" },
    { "key": "rawRHook", "rule": "max(5, round(sW * 0.05))" },
    { "key": "rHook", "rule": "max(2, min(rawRHook, wHook / 2 - 0.5, ifgt(N, 1, wMid / 2 - 0.5, 999), D - 1, sW / 2 - 1, hHookTotal - 4))" },
    { "key": "hBotMax", "rule": "hSh + hHookTotal" },
    { "key": "dyExt", "rule": "max(rHook + 1, ifeq(N, 1, round(0.4 * wSlot), hHookTotal))" },
    { "key": "hSide", "rule": "D + dyExt" },
    { "key": "dx3", "rule": "D + hookClear / 2" },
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
          "creaseStartInset": 0,
          "creaseEndInset": 0.2,
          "startS": 0,
          "startD": 0,
          "endS": "sH - 0.2",
          "endD": 0,
          "segments": [
            { "kind": "anchor", "s": "gTap", "d": "G" },
            { "kind": "anchor", "s": "sH - 0.2 - gTap", "d": "G" }
          ]
        },
        "top": {
          "type": "custom",
          "mirror": true,
          "hasCrease": true,
          "segments": [
            { "kind": "anchor", "s": 0, "d": "dEar" },
            { "kind": "arc", "s": "2 * earR", "d": "dEar", "arcRadius": "earR", "arch": "left" },
            { "kind": "anchor", "s": "2 * earR + unrSlDx", "d": "yTopFold", "radius": "rTop" },
            { "kind": "anchor", "s": "0.5 * sL", "d": "yTopFold" }
          ],
          "extraFolds": [
            { "kind": "across", "layer": "fold", "dRule": "hRoof", "startInsetRule": 0, "endInsetRule": 0 }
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
      "topInsetRule": 0,
      "bottomInsetRule": 0,
      "edges": {
        "top": {
          "type": "custom",
          "hasCrease": false,
          "segments": [
            { "kind": "anchor", "s": "sW / 2 - dxPeakArc", "d": "dyPeakLine" },
            { "kind": "arc", "s": "sW / 2 + dxPeakArc", "d": "dyPeakLine", "arcRadius": "rPeak", "arch": "left" }
          ],
          "extraFolds": [
            { "kind": "across", "layer": "fold", "dRule": "boardD", "startInsetRule": "sideTopInset", "endInsetRule": "sideTopInset" }
          ]
        },
        "bottom": {
          "type": "custom",
          "hasCrease": true,
          "creaseStartInset": 0.4,
          "creaseEndInset": 0.4,
          "startS": "-rightClear",
          "startD": "botReliefYOff",
          "endS": "sW - rightClear",
          "endD": "botReliefYOff",
          "segments": [
            { "kind": "arc", "s": "botReliefR * cosd(t2)", "d": "botReliefYOff + botReliefR * sind(t2)", "arcRadius": "botReliefR", "arch": "right" },
            { "kind": "anchor", "s": "sW / 2", "d": "D" },
            { "kind": "anchor", "s": "sW / 2", "d": "hSide", "radius": "rHook" },
            { "kind": "anchor", "s": "sW - rightClear", "d": "hSide" }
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
            { "kind": "anchor", "s": 0, "d": "dEar" },
            { "kind": "arc", "s": "2 * earR", "d": "dEar", "arcRadius": "earR", "arch": "left" },
            { "kind": "anchor", "s": "2 * earR + unrSlDx", "d": "yTopFold", "radius": "rTop" },
            { "kind": "anchor", "s": "0.5 * sL", "d": "yTopFold" }
          ],
          "extraFolds": [
            { "kind": "across", "layer": "fold", "dRule": "hRoof", "startInsetRule": 0, "endInsetRule": 0 }
          ]
        },
        "bottom": {
          "type": "custom",
          "hasCrease": true,
          "creaseStartInset": 0.4,
          "creaseEndInset": 0.4,
          "startS": "-rightClear",
          "startD": "botReliefYOff",
          "endS": "sL + rightClear",
          "endD": "botReliefYOff",
          "segments": [
            { "kind": "arc", "s": "botReliefR * cosd(t3)", "d": "botReliefYOff + botReliefR * sind(t3)", "arcRadius": "botReliefR", "arch": "right" },
            { "kind": "anchor", "s": "D + hookClear / 2", "d": "hSh" },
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
      "topInsetRule": 0,
      "bottomInsetRule": 0,
      "edges": {
        "top": {
          "type": "custom",
          "hasCrease": false,
          "endD": "boardD",
          "segments": [
            { "kind": "anchor", "s": "sW / 2 - dxPeakArc", "d": "dyPeakLine" },
            { "kind": "arc", "s": "sW / 2 + dxPeakArc", "d": "dyPeakLine", "arcRadius": "rPeak", "arch": "left" }
          ],
          "extraFolds": [
            { "kind": "across", "layer": "fold", "dRule": "boardD", "startInsetRule": "sideTopInset", "endInsetRule": 0 }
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
            { "kind": "anchor", "s": "sW / 2", "d": "hSide", "radius": "rHook" },
            { "kind": "anchor", "s": "sW / 2", "d": "D" }
          ]
        }
      }
    }
  ],
  "panelFolds": {
    "seam:front:side1": { "startInsetRule": 0, "endInsetRule": 0.2 },
    "seam:side1:back": { "startInsetRule": 0, "endInsetRule": 0.2 },
    "seam:back:side2": { "startInsetRule": 0, "endInsetRule": 0.2 }
  },
  "cutouts": [
    {
      "id": "slot_side2",
      "panelId": "side2",
      "shape": "stadium",
      "layer": "cut",
      "anchorX": "left",
      "offsetXRule": "sW / 2",
      "anchorY": "top",
      "offsetYRule": "slotOffsetY",
      "wRule": "2 * slotR",
      "hRule": "slotH"
    },
    {
      "id": "slot_side1",
      "panelId": "side1",
      "shape": "stadium",
      "layer": "cut",
      "anchorX": "left",
      "offsetXRule": "sW / 2",
      "anchorY": "top",
      "offsetYRule": "slotOffsetY",
      "wRule": "2 * slotR",
      "hRule": "slotH"
    },
    {
      "id": "handle_front",
      "panelId": "front",
      "shape": "stadium",
      "layer": "cut",
      "anchorX": "center",
      "offsetXRule": 0,
      "anchorY": "top",
      "offsetYRule": "hcOffsetY",
      "wRule": "hcTotalW",
      "hRule": "2 * hcR"
    },
    {
      "id": "handle_back",
      "panelId": "back",
      "shape": "stadium",
      "openTop": true,
      "topCrease": true,
      "layer": "cut",
      "anchorX": "center",
      "offsetXRule": 0,
      "anchorY": "top",
      "offsetYRule": "hcOffsetY",
      "wRule": "hcTotalW",
      "hRule": "2 * hcR"
    }
  ]
};

export default createDescriptor({
  id: 'gableslb',
  label: 'GABLE BOX AUTO-LOCK BOTTOM',
  keywords: 'gable snap lock bottom 1-2-3 bottom handle carrier gift box',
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
