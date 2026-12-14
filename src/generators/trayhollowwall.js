/**
 * Tray Hollow Wall (Roll-Over Frame / Glue-less Interlocking End-Wing Tray) Packaging Descriptor
 * MAHAFOLD — Parametric Blueprint Template
 */

import { createDescriptor } from '../primitives.js';
import { evaluateBlueprint } from '../studio/blueprint.js';

/**
 * Computes all closed-form parametric dimensions (in mm) for a Tray Hollow Wall.
 * @param {{ L: number, W: number, H: number, rim?: number }} dims
 */
export function computeTrayHollowWallSpec({ L, W, H, rim = 7 }) {
  const safeL = Math.max(60, Number(L) || 250);
  const safeW = Math.max(50, Number(W) || 130);
  const safeH = Math.max(20, Number(H) || 40);
  const rawRim = Number.isFinite(Number(rim)) && Number(rim) > 0 ? Number(rim) : 7;
  const T = Math.max(4, Math.min(40, safeH - 6, rawRim));

  const hEndOut = safeH;
  const hEndIn = safeH;
  const hSideOut = Math.max(12, safeH - 1);
  const hSideIn = Math.max(10, safeH - 2);

  const baseL = safeL + 2 * T;
  const baseW = safeW + 2 * T;

  const rawFootW = Math.round((T + 0.5) * 2) / 2;
  const footW = Math.max(5, Math.min(18, rawFootW, Math.floor(Math.min(safeL, safeW) / 4)));

  const slotDist = safeW / 2;
  const slotGap = 1.0;
  const rWing = Math.min(
    2.5,
    Math.max(1.0, Math.floor(((hSideIn - 6) / 6) * 2) / 2),
    Math.max(1.0, (slotDist - 4) / 2)
  );
  const slotDepth = Math.min(hSideIn - rWing - 3, Math.round(hSideIn / 2) + 1);
  const slotFlat = Math.max(2, slotDepth - rWing);

  const rawHookStraight = Math.min(14, Math.max(5, Math.round(safeW * 0.108)));
  const maxWingLen = safeW + T - 3;
  const wingClamped = slotDist + slotGap + 2 * rWing + rawHookStraight > maxWingLen;
  const hookStraight = Math.max(
    3,
    Math.min(rawHookStraight, maxWingLen - slotDist - slotGap - 2 * rWing)
  );
  const hookTip = 2 * rWing + hookStraight;
  const wingLen = slotDist + slotGap + hookTip;

  const hAvg = (hEndOut + hSideOut) / 2;
  const uStep = Number(((19.74 / 39.5) * hAvg).toFixed(4));
  const uMid = uStep / 2;
  const diagTotal = uStep * Math.SQRT2;
  const gussetSpanSide = Number(((27.62 / 39) * hSideOut).toFixed(4));
  const gussetSpanEnd = Number(((27.82 / 40) * hEndOut).toFixed(4));
  const rGusset = Math.min(3.5, Math.max(1.2, Number(((3.5 / 40) * safeH).toFixed(2))));

  const tabW = Math.min(20, Math.max(8, Math.floor(safeL * 0.22)));
  const tabDepth = Math.min(5, Math.max(2.5, Math.round(hSideIn * 0.25 * 2) / 2));
  const midTabGap = Math.max(12, Math.round(safeL * 0.4));
  const endTabGap = Math.max(6, (safeL - 2 * tabW - midTabGap) / 2);

  const sideReach = hSideOut + T + hSideIn + footW;
  const endWallReach = hEndOut + T + hEndIn + footW;
  const topReach = Math.max(endWallReach, wingLen - T);
  const wingExceedsEndWall = wingLen - T > endWallReach;

  const netW = baseW + 2 * sideReach;
  const netH = baseL + 2 * topReach;

  return {
    L: safeL,
    W: safeW,
    H: safeH,
    T,
    rim: T,
    hEndOut,
    hEndIn,
    hSideOut,
    hSideIn,
    baseL,
    baseW,
    footW,
    slotDist,
    slotGap,
    rWing,
    slotDepth,
    slotFlat,
    hookStraight,
    hookTip,
    wingLen,
    wingClamped,
    uStep,
    uMid,
    diagTotal,
    gussetSpanSide,
    gussetSpanEnd,
    rGusset,
    tabW,
    tabDepth,
    midTabGap,
    endTabGap,
    sideReach,
    endWallReach,
    topReach,
    wingExceedsEndWall,
    netW,
    netH
  };
}

/**
 * Validates Tray Hollow Wall dimensions in millimeters and computes operational limits/warnings.
 */
export function limitsTrayHollowWallMm(L, W, H, rim = 7) {
  const min = { L: 60, W: 50, H: 20, rim: 4 };
  const errors = [];
  const warnings = [];

  if (
    !Number.isFinite(L) || !Number.isFinite(W) || !Number.isFinite(H) || !Number.isFinite(rim) ||
    L <= 0 || W <= 0 || H <= 0 || rim <= 0
  ) {
    errors.push('Semua dimensi (L, W, H, Rim) harus berupa angka positif.');
    return { ok: false, errors, warnings, min };
  }
  if (L < min.L) errors.push(`Panjang dalam L minimal ${min.L} mm (${min.L / 10} cm).`);
  if (W < min.W) errors.push(`Lebar dalam W minimal ${min.W} mm (${min.W / 10} cm).`);
  if (H < min.H) errors.push(`Tinggi dinding H minimal ${min.H} mm (${min.H / 10} cm).`);
  if (rim < min.rim) errors.push(`Tebal rim berongga (T) minimal ${min.rim} mm.`);
  if (rim > 40) errors.push('Tebal rim berongga (T) maksimal 40 mm.');
  if (H < rim + 8) {
    errors.push(`Tinggi H (${H} mm) harus minimal Rim + 8 mm (${rim + 8} mm) agar dinding dalam & gusset sudut memiliki ruang lipat.`);
  }

  if (errors.length === 0) {
    const s = computeTrayHollowWallSpec({ L, W, H, rim });
    if (L < 1.5 * H) {
      warnings.push(`Panjang L (${L} mm) kurang dari 1,5Ã— Tinggi H; periksa jarak antar gusset sudut.`);
    }
    if (W < 1.5 * H) {
      warnings.push(`Lebar W (${W} mm) kurang dari 1,5Ã— Tinggi H; periksa ruang sayap pengunci ujung.`);
    }
    if (s.wingClamped) {
      warnings.push(`Ujung kait sayap dipangkas (${s.hookTip.toFixed(1)} mm) agar tidak menabrak dinding luar seberang.`);
    }
    if (s.wingExceedsEndWall) {
      warnings.push(`Bentangan sayap pengunci (${s.wingLen.toFixed(1)} mm) melampaui bukaan dinding ujung (${s.endWallReach.toFixed(1)} mm).`);
    }
  }

  return { ok: errors.length === 0, errors, warnings, min };
}

export const STUDIO_BLUEPRINT = {
  "schemaVersion": 1,
  "id": "trayhollowwall",
  "label": "TRAY HOLLOW WALL",
  "keywords": "tray hollow wall frame box double rim auto lock tanpa lem gift pastry",
  "bleedMode": "offset",
  "icon": "<svg xmlns=\"http://www.w3.org/2000/svg\" id=\"Layer_2\" data-name=\"Layer 2\" viewBox=\"0 0 387.02 192.5\" class=\"bt-icon\" aria-hidden=\"true\" fill=\"none\"><g id=\"Layer_1-2\" data-name=\"Layer 1\"><g><path d=\"M98.76,4L4,98.75l60.76,7.59,223.51,27.94,37.6-37.6,35.62-35.62,21.53-21.53L98.76,4ZM284.66,123.75l-210.94-26.37-48.19-6.02L102.37,14.53l259.12,32.39-76.83,76.83Z\" fill=\"none\" stroke=\"currentColor\" stroke-linecap=\"round\" stroke-linejoin=\"round\" stroke-width=\"8\"/><polygon points=\"102.37 14.53 102.37 68.74 73.72 97.38 25.53 91.36 102.37 14.53\" fill=\"none\" stroke=\"currentColor\" stroke-linecap=\"round\" stroke-linejoin=\"round\" stroke-width=\"8\"/><polygon points=\"361.49 46.92 313.3 95.11 102.37 68.73 102.37 14.53 361.49 46.92\" fill=\"none\" stroke=\"currentColor\" stroke-linecap=\"round\" stroke-linejoin=\"round\" stroke-width=\"8\"/><polygon points=\"313.3 95.11 284.66 123.75 73.72 97.38 102.37 68.74 102.37 68.73 313.3 95.11\" fill=\"none\" stroke=\"currentColor\" stroke-linecap=\"round\" stroke-linejoin=\"round\" stroke-width=\"8\"/><polygon points=\"288.27 134.28 288.27 188.5 4 152.96 4 98.75 64.76 106.34 288.27 134.28\" fill=\"none\" stroke=\"currentColor\" stroke-linecap=\"round\" stroke-linejoin=\"round\" stroke-width=\"8\"/><line x1=\"4\" y1=\"98.75\" x2=\"4\" y2=\"97.88\" fill=\"none\" stroke=\"currentColor\" stroke-linecap=\"round\" stroke-linejoin=\"round\" stroke-width=\"8\"/><polygon points=\"383.02 39.53 383.02 93.74 288.27 188.5 288.27 134.28 325.87 96.68 361.49 61.06 383.02 39.53\" fill=\"none\" stroke=\"currentColor\" stroke-linecap=\"round\" stroke-linejoin=\"round\" stroke-width=\"8\"/></g></g></svg>",
  "params": [
    { "key": "L", "label": "Length (L)", "unit": "mm", "def": 250, "min": 60, "max": 2000, "step": 1, "type": "number" },
    { "key": "W", "label": "Width (W)", "unit": "mm", "def": 130, "min": 50, "max": 2000, "step": 1, "type": "number" },
    { "key": "H", "label": "Height (H)", "unit": "mm", "def": 40, "min": 20, "max": 500, "step": 1, "type": "number" },
    { "key": "rim", "label": "Rim Width (T)", "unit": "mm", "def": 7, "min": 4, "max": 40, "step": 0.5, "type": "number" },
    { "key": "bleed", "label": "Bleed", "unit": "mm", "def": 3, "min": 0, "max": 20, "step": 0.5, "type": "number" }
  ],
  "features": [],
  "constraints": [
    {
      "id": "thw-h-rim",
      "terms": { "H": 1, "rim": -1 },
      "op": ">=",
      "rhs": 8,
      "severity": "error",
      "message": "Height (H) must be at least Rim Width (T) + 8 mm so inner walls and corner gussets have fold clearance."
    },
    {
      "id": "thw-l-corner",
      "terms": { "L": 1, "H": -1.5 },
      "op": ">=",
      "rhs": 0,
      "severity": "warn",
      "message": "Length (L) should be at least 1.5Ã— Height (H) so folded corner gussets do not touch."
    },
    {
      "id": "thw-w-corner",
      "terms": { "W": 1, "H": -1.5 },
      "op": ">=",
      "rhs": 0,
      "severity": "warn",
      "message": "Width (W) should be at least 1.5Ã— Height (H) for smooth end-wing interlocking."
    }
  ],
  "variables": [
    { "key": "sL", "rule": "max(60, L)" },
    { "key": "sW", "rule": "max(50, W)" },
    { "key": "sH", "rule": "max(20, H)" },
    { "key": "T", "rule": "max(4, min(40, sH - 6, ifgt(rim, 0, rim, 7)))" },
    { "key": "hEndOut", "rule": "sH" },
    { "key": "hEndIn", "rule": "sH" },
    { "key": "hSideOut", "rule": "max(12, sH - 1)" },
    { "key": "hSideIn", "rule": "max(10, sH - 2)" },
    { "key": "baseL", "rule": "sL + 2 * T" },
    { "key": "baseW", "rule": "sW + 2 * T" },
    { "key": "rawFootW", "rule": "round((T + 0.5) * 2) / 2" },
    { "key": "footW", "rule": "max(5, min(18, rawFootW, floor(min(sL, sW) / 4)))" },
    { "key": "slotDist", "rule": "sW / 2" },
    { "key": "slotGap", "rule": 1.0 },
    { "key": "rWing", "rule": "min(2.5, max(1.0, floor(((hSideIn - 6) / 6) * 2) / 2), max(1.0, (slotDist - 4) / 2))" },
    { "key": "slotDepth", "rule": "min(hSideIn - rWing - 3, round(hSideIn / 2) + 1)" },
    { "key": "rawHookStraight", "rule": "min(14, max(5, round(sW * 0.108)))" },
    { "key": "maxWingLen", "rule": "sW + T - 3" },
    { "key": "hookStraight", "rule": "max(3, min(rawHookStraight, maxWingLen - slotDist - slotGap - 2 * rWing))" },
    { "key": "hookTip", "rule": "2 * rWing + hookStraight" },
    { "key": "wingLen", "rule": "slotDist + slotGap + hookTip" },
    { "key": "hAvg", "rule": "(hEndOut + hSideOut) / 2" },
    { "key": "uStep", "rule": "round(((19.74 / 39.5) * hAvg) * 10000) / 10000" },
    { "key": "uMid", "rule": "uStep / 2" },
    { "key": "gussetSpanSide", "rule": "round(((27.62 / 39) * hSideOut) * 10000) / 10000" },
    { "key": "gussetSpanEnd", "rule": "round(((27.82 / 40) * hEndOut) * 10000) / 10000" },
    { "key": "rGusset", "rule": "min(3.5, max(1.2, round(((3.5 / 40) * sH) * 100) / 100))" },
    { "key": "tabW", "rule": "min(20, max(8, floor(sL * 0.22)))" },
    { "key": "tabDepth", "rule": "min(5, max(2.5, round(hSideIn * 0.25 * 2) / 2))" },
    { "key": "midTabGap", "rule": "max(12, round(sL * 0.4))" },
    { "key": "endTabGap", "rule": "max(6, (sL - 2 * tabW - midTabGap) / 2)" },
    { "key": "dEndRimIn", "rule": "hEndOut + T" },
    { "key": "dEndFoot", "rule": "hEndOut + T + hEndIn" },
    { "key": "endWallReach", "rule": "dEndFoot + footW" },
    { "key": "dSideRimIn", "rule": "hSideOut + T" },
    { "key": "dSideFoot", "rule": "hSideOut + T + hSideIn" },
    { "key": "sideReach", "rule": "dSideFoot + footW" },
    { "key": "sWingTip", "rule": "T - wingLen" },
    { "key": "sSlotBot", "rule": "T - slotDist" },
    { "key": "sSlotTop", "rule": "sSlotBot - slotGap" },
    { "key": "sTab1A", "rule": "T + endTabGap" },
    { "key": "sTab1B", "rule": "sTab1A + tabW" }
  ],
  "topology": "tray",
  "base": {
    "shape": "rect",
    "name": "BASE",
    "wRule": "baseW",
    "hRule": "baseL",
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
          { "kind": "anchor", "s": "-uStep", "d": "gussetSpanEnd", "radius": "rGusset" },
          { "kind": "anchor", "s": 0, "d": "hEndOut" },
          { "kind": "arc", "s": "T", "d": "dEndRimIn", "arcRadius": "T", "arch": "left" },
          { "kind": "anchor", "s": "T", "d": "dEndFoot" },
          { "kind": "anchor", "s": "T + footW", "d": "endWallReach" },
          { "kind": "anchor", "s": "0.5 * baseW", "d": "endWallReach" }
        ],
        "extraFolds": [
          { "kind": "segment", "segMode": "points", "layer": "fold", "mirror": true, "s1Rule": 0, "d1Rule": 0, "s2Rule": 0, "d2Rule": "hEndOut" },
          { "kind": "across", "layer": "fold", "dRule": "hEndOut", "startInsetRule": 0, "endInsetRule": 0 },
          { "kind": "across", "layer": "fold", "dRule": "dEndRimIn", "startInsetRule": "T", "endInsetRule": "T" },
          { "kind": "across", "layer": "fold", "dRule": "dEndFoot", "startInsetRule": "T", "endInsetRule": "T" },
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
          { "kind": "anchor", "s": "-uStep", "d": "gussetSpanSide", "radius": "rGusset" },
          { "kind": "anchor", "s": 0, "d": "hSideOut" },
          { "kind": "arc", "s": "T", "d": "dSideRimIn", "arcRadius": "T", "arch": "left" },
          { "kind": "anchor", "s": "sWingTip", "d": "dSideRimIn" },
          { "kind": "anchor", "s": "sWingTip", "d": "dSideFoot", "radius": "rWing" },
          { "kind": "anchor", "s": "sSlotTop", "d": "dSideFoot", "radius": "rWing" },
          { "kind": "anchor", "s": "sSlotTop", "d": "dSideFoot - slotDepth" },
          { "kind": "anchor", "s": "sSlotBot", "d": "dSideFoot - slotDepth" },
          { "kind": "anchor", "s": "sSlotBot", "d": "dSideFoot", "radius": "rWing" },
          { "kind": "anchor", "s": "T", "d": "dSideFoot" },
          { "kind": "anchor", "s": "T + footW", "d": "sideReach" },
          { "kind": "anchor", "s": "0.5 * baseL", "d": "sideReach" }
        ],
        "extraFolds": [
          { "kind": "segment", "segMode": "points", "layer": "fold", "mirror": true, "s1Rule": 0, "d1Rule": 0, "s2Rule": 0, "d2Rule": "hSideOut" },
          { "kind": "across", "layer": "fold", "dRule": "hSideOut", "startInsetRule": 0, "endInsetRule": 0 },
          { "kind": "across", "layer": "fold", "dRule": "dSideRimIn", "startInsetRule": "T", "endInsetRule": "T" },
          { "kind": "segment", "segMode": "points", "layer": "fold", "mirror": true, "s1Rule": "T", "d1Rule": "dSideRimIn", "s2Rule": "T", "d2Rule": "dSideFoot" },
          { "kind": "segment", "segMode": "points", "layer": "fold", "mirror": true, "s1Rule": "T", "d1Rule": "dSideFoot", "s2Rule": "sTab1A", "d2Rule": "dSideFoot" },
          { "kind": "across", "layer": "fold", "dRule": "dSideFoot", "startInsetRule": "sTab1B", "endInsetRule": "sTab1B" },
          {
            "kind": "polyline",
            "layer": "cut",
            "mirror": true,
            "points": [
              { "sRule": "sTab1A", "dRule": "dSideFoot", "rRule": 0 },
              { "sRule": "sTab1A", "dRule": "dSideFoot - tabDepth", "rRule": 0 },
              { "sRule": "sTab1B", "dRule": "dSideFoot - tabDepth", "rRule": 0 },
              { "sRule": "sTab1B", "dRule": "dSideFoot", "rRule": 0 }
            ]
          }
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
          { "kind": "anchor", "s": "-uStep", "d": "gussetSpanEnd", "radius": "rGusset" },
          { "kind": "anchor", "s": 0, "d": "hEndOut" },
          { "kind": "arc", "s": "T", "d": "dEndRimIn", "arcRadius": "T", "arch": "left" },
          { "kind": "anchor", "s": "T", "d": "dEndFoot" },
          { "kind": "anchor", "s": "T + footW", "d": "endWallReach" },
          { "kind": "anchor", "s": "0.5 * baseW", "d": "endWallReach" }
        ],
        "extraFolds": [
          { "kind": "segment", "segMode": "points", "layer": "fold", "mirror": true, "s1Rule": 0, "d1Rule": 0, "s2Rule": 0, "d2Rule": "hEndOut" },
          { "kind": "across", "layer": "fold", "dRule": "hEndOut", "startInsetRule": 0, "endInsetRule": 0 },
          { "kind": "across", "layer": "fold", "dRule": "dEndRimIn", "startInsetRule": "T", "endInsetRule": "T" },
          { "kind": "across", "layer": "fold", "dRule": "dEndFoot", "startInsetRule": "T", "endInsetRule": "T" },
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
          { "kind": "anchor", "s": "-uStep", "d": "gussetSpanSide", "radius": "rGusset" },
          { "kind": "anchor", "s": 0, "d": "hSideOut" },
          { "kind": "arc", "s": "T", "d": "dSideRimIn", "arcRadius": "T", "arch": "left" },
          { "kind": "anchor", "s": "sWingTip", "d": "dSideRimIn" },
          { "kind": "anchor", "s": "sWingTip", "d": "dSideFoot", "radius": "rWing" },
          { "kind": "anchor", "s": "sSlotTop", "d": "dSideFoot", "radius": "rWing" },
          { "kind": "anchor", "s": "sSlotTop", "d": "dSideFoot - slotDepth" },
          { "kind": "anchor", "s": "sSlotBot", "d": "dSideFoot - slotDepth" },
          { "kind": "anchor", "s": "sSlotBot", "d": "dSideFoot", "radius": "rWing" },
          { "kind": "anchor", "s": "T", "d": "dSideFoot" },
          { "kind": "anchor", "s": "T + footW", "d": "sideReach" },
          { "kind": "anchor", "s": "0.5 * baseL", "d": "sideReach" }
        ],
        "extraFolds": [
          { "kind": "segment", "segMode": "points", "layer": "fold", "mirror": true, "s1Rule": 0, "d1Rule": 0, "s2Rule": 0, "d2Rule": "hSideOut" },
          { "kind": "across", "layer": "fold", "dRule": "hSideOut", "startInsetRule": 0, "endInsetRule": 0 },
          { "kind": "across", "layer": "fold", "dRule": "dSideRimIn", "startInsetRule": "T", "endInsetRule": "T" },
          { "kind": "segment", "segMode": "points", "layer": "fold", "mirror": true, "s1Rule": "T", "d1Rule": "dSideRimIn", "s2Rule": "T", "d2Rule": "dSideFoot" },
          { "kind": "segment", "segMode": "points", "layer": "fold", "mirror": true, "s1Rule": "T", "d1Rule": "dSideFoot", "s2Rule": "sTab1A", "d2Rule": "dSideFoot" },
          { "kind": "across", "layer": "fold", "dRule": "dSideFoot", "startInsetRule": "sTab1B", "endInsetRule": "sTab1B" },
          {
            "kind": "polyline",
            "layer": "cut",
            "mirror": true,
            "points": [
              { "sRule": "sTab1A", "dRule": "dSideFoot", "rRule": 0 },
              { "sRule": "sTab1A", "dRule": "dSideFoot - tabDepth", "rRule": 0 },
              { "sRule": "sTab1B", "dRule": "dSideFoot - tabDepth", "rRule": 0 },
              { "sRule": "sTab1B", "dRule": "dSideFoot", "rRule": 0 }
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
  id: 'trayhollowwall',
  label: 'TRAY HOLLOW WALL',
  keywords: 'tray hollow wall frame box double rim auto lock tanpa lem gift pastry',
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
