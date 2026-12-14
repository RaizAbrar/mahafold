/**
 * Hinged Lid Side-Lock Tab Tray (HL-SLT / Kait Tab Clamshell) Packaging Descriptor
 * MAHAFOLD — Parametric Blueprint Template
 */

import { clamp, createDescriptor } from '../primitives.js';
import { evaluateBlueprint } from '../studio/blueprint.js';

const K = {
  rLid: 10.0,
  earDx: 2.96,
  earDy: 2.98,
  earMaxH: 50.333,
  earMidGapHalf: 1.75,
  slotMouthOff: 18.0055,
  slotBevDx: 2.413,
  slotBevDy: 2.3731,
  slotFilletR: 2.16,
  slotSpanY: 25.0321,
  slotCreaseOff: 15.009,
  tabLeftInset: 13.9665,
  tabRightInset: 14.007,
  tabEdgeOffY: 12.975,
  tabBevX: 2.0115,
  tabBevY: 1.9741,
  tabStemH: 15.2989,
  tabHeadR: 7.7593,
  tabFlatW: 4.4323
};

const STD_TAB_W = 2 * K.tabBevX + 2 * K.tabHeadR + K.tabFlatW;
const REF_OUTER_MARGIN = K.earMaxH - K.slotCreaseOff - K.slotSpanY;
const REF_LEFT_BIAS = K.tabLeftInset - ((K.slotCreaseOff + 0.5 * K.slotSpanY) - 0.5 * STD_TAB_W);
const REF_RIGHT_BIAS = K.tabRightInset - ((K.slotCreaseOff + 0.5 * K.slotSpanY) - 0.5 * STD_TAB_W);

function lerp(a, b, t) {
  return a + (b - a) * t;
}

/**
 * Computes closed-form parametric dimensions for a Hinged Lid Side-Lock Tab Tray.
 * @param {{ L: number, W: number, H: number }} dims
 */
export function computeHlsltSpec({ L, W, H }) {
  const safeL = Math.max(50, Number(L) || 220);
  const safeW = Math.max(45, Number(W) || 110);
  const safeH = Math.max(35, Number(H) || 80);

  const netW = 2 * safeW + 3 * safeH;
  const netH = safeL + 2 * safeH;

  const tallH = Math.max(0, safeH - 80);
  const scaleHUp = clamp(1 + tallH / 140, 1, 3.0);

  const rLid = Math.min(
    K.rLid * clamp(1 + tallH / 240, 1, 1.8),
    0.5 * safeW - 1,
    safeH - 1
  );

  const maxEarByH = Math.max(12, safeH - 2);
  const earTarget = K.earMaxH * scaleHUp;
  const earHBase = Math.min(earTarget, 0.5 * safeW - K.earMidGapHalf, maxEarByH);
  const earHLid = Math.min(Math.max(K.earMaxH, earHBase), earTarget, safeW - 5.7, maxEarByH);
  const earDx = Math.min(K.earDx, 0.25 * safeH);
  const earDy = Math.min(K.earDy, 0.4 * Math.min(earHLid, earHBase));

  const scaleWDown = clamp(safeW / 97.4, 0.45, 1);
  const scaleHDown = clamp(safeH / 55.0, 0.5, 1);
  const sDown = Math.min(scaleWDown, scaleHDown);

  const earGrowth = earHBase > K.earMaxH ? (earHBase / K.earMaxH) : 1;
  const maxTabScaleByW = Math.max(1, (0.36 * safeW) / STD_TAB_W);
  const sTabW = sDown < 1
    ? sDown
    : Math.min(1 + 0.8 * (earGrowth - 1), maxTabScaleByW, 2.2);

  const sLockH = safeH <= 80 ? scaleHDown : Math.min(scaleHUp, 2.6);

  const slotBevDx = K.slotBevDx * sTabW;
  const slotBevDy = K.slotBevDy * sTabW;
  const slotFilletR = K.slotFilletR * sTabW;
  const slotSpanY = K.slotSpanY * sTabW;

  const slotCreaseOffLid = Math.min(
    K.slotCreaseOff * sTabW,
    Math.max(4, earHLid - slotSpanY - 2)
  );
  const baseSlack = Math.max(0, earHBase - slotSpanY);
  const baseOuterMargin = Math.min(REF_OUTER_MARGIN * sTabW, 0.5 * baseSlack);
  const slotCreaseOffBase = Math.min(
    slotCreaseOffLid,
    Math.max(4, earHBase - slotSpanY - baseOuterMargin)
  );

  const tabBevX = K.tabBevX * sTabW;
  const tabBevY = K.tabBevY * sTabW;

  let flatW;
  let tabHeadR;
  let tabStemH;
  if (sTabW < 1) {
    const refS = 0.616;
    const t = clamp((sTabW - refS) / (1 - refS), 0, 1);
    const subScale = sTabW < refS ? (sTabW / refS) : 1;
    flatW = lerp(0, K.tabFlatW, t) * subScale;
    const neckRefSmall = (K.tabHeadR * 2 + K.tabFlatW) * 0.5628;
    const neckStd = 2 * K.tabHeadR + K.tabFlatW;
    const neckW = lerp(neckRefSmall, neckStd, t) * subScale;
    tabHeadR = (neckW - flatW) / 2;
    tabStemH = lerp(7.3635, K.tabStemH, t) * subScale * Math.max(1, sLockH);
  } else {
    flatW = K.tabFlatW * sTabW;
    tabHeadR = K.tabHeadR * sTabW;
    tabStemH = K.tabStemH * sLockH;
  }
  const tabTotalW = 2 * tabBevX + 2 * tabHeadR + flatW;

  const tabEdgeOffY = K.tabEdgeOffY * sLockH;
  const maxStem = Math.max(4, safeH - tabEdgeOffY - tabBevY - tabHeadR - 6);
  tabStemH = Math.min(tabStemH, maxStem);

  const lockDepthFromEdge = tabEdgeOffY + tabBevY;
  const slotDepthX = slotBevDx + slotFilletR * (1 - Math.SQRT1_2);
  const slotMouthOff = lockDepthFromEdge + slotDepthX;

  const earFullBlend = clamp((earHBase - (K.earMaxH - 3)) / 3, 0, 1);
  const refBlend = earFullBlend
    * clamp(1 - Math.abs(sTabW - 1) * 5, 0, 1)
    * clamp(1 - Math.abs(sLockH - 1) * 5, 0, 1);

  const tabLidInset = Math.max(4, (slotCreaseOffLid + 0.5 * slotSpanY) - 0.5 * tabTotalW + REF_LEFT_BIAS * refBlend);
  const tabLeftInset = Math.max(4, (slotCreaseOffBase + 0.5 * slotSpanY) - 0.5 * tabTotalW + REF_LEFT_BIAS * refBlend);
  const tabRightInset = Math.max(4, (slotCreaseOffBase + 0.5 * slotSpanY) - 0.5 * tabTotalW + REF_RIGHT_BIAS * refBlend);

  return {
    L: safeL,
    W: safeW,
    H: safeH,
    netW,
    netH,
    rLid,
    earDx,
    earDy,
    earHLid,
    earHBase,
    slotMouthOff,
    slotBevDx,
    slotBevDy,
    slotFilletR,
    slotSpanY,
    slotCreaseOff: slotCreaseOffBase,
    slotCreaseOffLid,
    slotCreaseOffBase,
    tabLidInset,
    tabLeftInset,
    tabRightInset,
    tabEdgeOffY,
    tabBevX,
    tabBevY,
    tabStemH,
    tabHeadR,
    flatW,
    tabTotalW
  };
}

export const STUDIO_BLUEPRINT = {
  "schemaVersion": 1,
  "id": "hlsltbox",
  "label": "HINGED LID TAB LOCK (6)",
  "keywords": "hinged lid tray kait tab side lock clamshell catering food packaging hl-slt",
  "bleedMode": "offset",
  "icon": "<svg xmlns=\"http://www.w3.org/2000/svg\" id=\"Layer_2\" data-name=\"Layer 2\" viewBox=\"0 0 296 332\" class=\"bt-icon\" aria-hidden=\"true\" fill=\"none\"><g id=\"Layer_1-2\" data-name=\"Layer 1\"><g><polygon points=\"76 130 76 211 4 202 76 130\" fill=\"none\" stroke=\"currentColor\" stroke-linecap=\"round\" stroke-linejoin=\"round\" stroke-width=\"8\"/><polygon points=\"220 229 220 328 4 301 4 202 220 229\" fill=\"none\" stroke=\"currentColor\" stroke-linecap=\"round\" stroke-linejoin=\"round\" stroke-width=\"8\"/><polygon points=\"260.76 188.24 220 229 76 211 76 130 249.52 151.69 260.76 188.24\" fill=\"none\" stroke=\"currentColor\" stroke-linecap=\"round\" stroke-linejoin=\"round\" stroke-width=\"8\"/><polygon points=\"292 157 292 256 220 328 220 229 260.76 188.24 265 202 292 157\" fill=\"none\" stroke=\"currentColor\" stroke-linecap=\"round\" stroke-linejoin=\"round\" stroke-width=\"8\"/><polygon points=\"292 157 265 202 260.76 188.24 249.52 151.69 229 85 265 31 292 157\" fill=\"none\" stroke=\"currentColor\" stroke-linecap=\"round\" stroke-linejoin=\"round\" stroke-width=\"8\"/><polygon points=\"265 31 229 85 61.88 64.11 13 58 49 4 265 31\" fill=\"none\" stroke=\"currentColor\" stroke-linecap=\"round\" stroke-linejoin=\"round\" stroke-width=\"8\"/><polygon points=\"249.52 151.69 76 130 61.88 64.11 229 85 249.52 151.69\" fill=\"none\" stroke=\"currentColor\" stroke-linecap=\"round\" stroke-linejoin=\"round\" stroke-width=\"8\"/><polygon points=\"76 130 44.76 161.24 13 58 61.88 64.11 76 130\" fill=\"none\" stroke=\"currentColor\" stroke-linecap=\"round\" stroke-linejoin=\"round\" stroke-width=\"8\"/><path d=\"M268.087,86.786l-9.003,10.463c-3.696,3.611-9.741,4.19-12.085-.848-2.534-5.447-2.121-10.986,1.223-14.33l14.33-17.961,5.534,22.676Z\" fill=\"none\" stroke=\"currentColor\" stroke-linecap=\"round\" stroke-linejoin=\"round\" stroke-width=\"8\"/><path d=\"M244.154,257.25h0c-3.587,3.747-9.911,1.209-9.911-3.979v-18.87l15.612-16.311v24.96c0,5.291-2.042,10.378-5.701,14.2Z\" fill=\"none\" stroke=\"currentColor\" stroke-linecap=\"round\" stroke-linejoin=\"round\" stroke-width=\"8\"/><path d=\"M277.998,220.686h0c-3.587,3.747-9.911,1.209-9.911-3.979v-18.87l15.612-16.311v24.96c0,5.291-2.042,10.378-5.701,14.2Z\" fill=\"none\" stroke=\"currentColor\" stroke-linecap=\"round\" stroke-linejoin=\"round\" stroke-width=\"8\"/></g></g></svg>",
  "params": [
    { "key": "L", "label": "Length (L)", "unit": "mm", "def": 220, "min": 60, "max": 2000, "step": 1, "type": "number" },
    { "key": "W", "label": "Width (W)", "unit": "mm", "def": 110, "min": 50, "max": 2000, "step": 1, "type": "number" },
    { "key": "H", "label": "Height (H)", "unit": "mm", "def": 80, "min": 40, "max": 500, "step": 1, "type": "number" },
    { "key": "bleed", "label": "Bleed", "unit": "mm", "def": 3, "min": 0, "max": 20, "step": 0.5, "type": "number" }
  ],
  "features": [],
  "constraints": [
    {
      "id": "hlslt-min-wh",
      "terms": { "W": 1, "H": -0.5 },
      "op": ">=",
      "rhs": 15,
      "severity": "warn",
      "message": "Width (W) is narrow relative to Height (H); locking tabs and opposing dust ears are scaled down."
    }
  ],
  "variables": [
    { "key": "sL", "rule": "max(50, L)" },
    { "key": "sW", "rule": "max(45, W)" },
    { "key": "sH", "rule": "max(35, H)" },
    { "key": "kEarMaxH", "rule": 50.333 },
    { "key": "kSlotBevDx", "rule": 2.413 },
    { "key": "kSlotBevDy", "rule": 2.3731 },
    { "key": "kSlotFilletR", "rule": 2.16 },
    { "key": "kSlotSpanY", "rule": 25.0321 },
    { "key": "kSlotCreaseOff", "rule": 15.009 },
    { "key": "kTabLeftInset", "rule": 13.9665 },
    { "key": "kTabRightInset", "rule": 14.007 },
    { "key": "kTabEdgeOffY", "rule": 12.975 },
    { "key": "kTabBevX", "rule": 2.0115 },
    { "key": "kTabBevY", "rule": 1.9741 },
    { "key": "kTabStemH", "rule": 15.2989 },
    { "key": "kTabHeadR", "rule": 7.7593 },
    { "key": "kTabFlatW", "rule": 4.4323 },
    { "key": "stdTabW", "rule": "2 * kTabBevX + 2 * kTabHeadR + kTabFlatW" },
    { "key": "refOuterMargin", "rule": "kEarMaxH - kSlotCreaseOff - kSlotSpanY" },
    { "key": "refLeftBias", "rule": "kTabLeftInset - ((kSlotCreaseOff + 0.5 * kSlotSpanY) - 0.5 * stdTabW)" },
    { "key": "refRightBias", "rule": "kTabRightInset - ((kSlotCreaseOff + 0.5 * kSlotSpanY) - 0.5 * stdTabW)" },
    { "key": "tallH", "rule": "max(0, sH - 80)" },
    { "key": "scaleHUp", "rule": "min(3.0, max(1, 1 + tallH / 140))" },
    { "key": "rLid", "rule": "min(10.0 * min(1.8, max(1, 1 + tallH / 240)), 0.5 * sW - 1, sH - 1)" },
    { "key": "maxEarByH", "rule": "max(12, sH - 2)" },
    { "key": "earTarget", "rule": "kEarMaxH * scaleHUp" },
    { "key": "earHBase", "rule": "min(earTarget, 0.5 * sW - 1.75, maxEarByH)" },
    { "key": "earHLid", "rule": "min(max(kEarMaxH, earHBase), earTarget, sW - 5.7, maxEarByH)" },
    { "key": "earDx", "rule": "min(2.96, 0.25 * sH)" },
    { "key": "earDy", "rule": "min(2.98, 0.4 * min(earHLid, earHBase))" },
    { "key": "scaleWDown", "rule": "min(1, max(0.45, sW / 97.4))" },
    { "key": "scaleHDown", "rule": "min(1, max(0.5, sH / 55.0))" },
    { "key": "sDown", "rule": "min(scaleWDown, scaleHDown)" },
    { "key": "earGrowth", "rule": "ifgt(earHBase, kEarMaxH, earHBase / kEarMaxH, 1)" },
    { "key": "maxTabScaleByW", "rule": "max(1, (0.36 * sW) / stdTabW)" },
    { "key": "sTabW", "rule": "iflt(sDown, 1, sDown, min(1 + 0.8 * (earGrowth - 1), maxTabScaleByW, 2.2))" },
    { "key": "sLockH", "rule": "ifle(sH, 80, scaleHDown, min(scaleHUp, 2.6))" },
    { "key": "slotBevDx", "rule": "kSlotBevDx * sTabW" },
    { "key": "slotBevDy", "rule": "kSlotBevDy * sTabW" },
    { "key": "slotFilletR", "rule": "kSlotFilletR * sTabW" },
    { "key": "slotSpanY", "rule": "kSlotSpanY * sTabW" },
    { "key": "slotCreaseOffLid", "rule": "min(kSlotCreaseOff * sTabW, max(4, earHLid - slotSpanY - 2))" },
    { "key": "baseSlack", "rule": "max(0, earHBase - slotSpanY)" },
    { "key": "baseOuterMargin", "rule": "min(refOuterMargin * sTabW, 0.5 * baseSlack)" },
    { "key": "slotCreaseOffBase", "rule": "min(slotCreaseOffLid, max(4, earHBase - slotSpanY - baseOuterMargin))" },
    { "key": "tabBevX", "rule": "kTabBevX * sTabW" },
    { "key": "tabBevY", "rule": "kTabBevY * sTabW" },
    { "key": "refS", "rule": 0.616 },
    { "key": "tSmall", "rule": "min(1, max(0, (sTabW - refS) / (1 - refS)))" },
    { "key": "subScale", "rule": "iflt(sTabW, refS, sTabW / refS, 1)" },
    { "key": "flatWSmall", "rule": "(tSmall * kTabFlatW) * subScale" },
    { "key": "neckStd", "rule": "2 * kTabHeadR + kTabFlatW" },
    { "key": "neckRefSmall", "rule": "neckStd * 0.5628" },
    { "key": "neckWSmall", "rule": "(neckRefSmall + (neckStd - neckRefSmall) * tSmall) * subScale" },
    { "key": "flatW", "rule": "iflt(sTabW, 1, flatWSmall, kTabFlatW * sTabW)" },
    { "key": "tabHeadR", "rule": "iflt(sTabW, 1, (neckWSmall - flatWSmall) / 2, kTabHeadR * sTabW)" },
    { "key": "rawTabStemH", "rule": "iflt(sTabW, 1, (7.3635 + (kTabStemH - 7.3635) * tSmall) * subScale * max(1, sLockH), kTabStemH * sLockH)" },
    { "key": "tabTotalW", "rule": "2 * tabBevX + 2 * tabHeadR + flatW" },
    { "key": "tabHeadSpan", "rule": "2 * tabHeadR + flatW" },
    { "key": "tabEdgeOffY", "rule": "kTabEdgeOffY * sLockH" },
    { "key": "maxStem", "rule": "max(4, sH - tabEdgeOffY - tabBevY - tabHeadR - 6)" },
    { "key": "tabStemH", "rule": "min(rawTabStemH, maxStem)" },
    { "key": "invSqrt2", "rule": "1 / sqrt(2)" },
    { "key": "lockDepthFromEdge", "rule": "tabEdgeOffY + tabBevY" },
    { "key": "slotDepthX", "rule": "slotBevDx + slotFilletR * (1 - invSqrt2)" },
    { "key": "slotMouthOff", "rule": "lockDepthFromEdge + slotDepthX" },
    { "key": "slotSharpOffD", "rule": "slotBevDy + slotFilletR * (1 - invSqrt2)" },
    { "key": "earFullBlend", "rule": "min(1, max(0, (earHBase - (kEarMaxH - 3)) / 3))" },
    { "key": "refBlend", "rule": "earFullBlend * min(1, max(0, 1 - abs(sTabW - 1) * 5)) * min(1, max(0, 1 - abs(sLockH - 1) * 5))" },
    { "key": "tabLidInset", "rule": "max(4, (slotCreaseOffLid + 0.5 * slotSpanY) - 0.5 * tabTotalW + refLeftBias * refBlend)" },
    { "key": "tabLeftInset", "rule": "max(4, (slotCreaseOffBase + 0.5 * slotSpanY) - 0.5 * tabTotalW + refLeftBias * refBlend)" },
    { "key": "tabRightS0", "rule": "sW - max(4, (slotCreaseOffBase + 0.5 * slotSpanY) - 0.5 * tabTotalW + refRightBias * refBlend) - tabTotalW" },
    { "key": "dTabBase", "rule": "sH - tabEdgeOffY" },
    { "key": "dTabNeck", "rule": "dTabBase - tabBevY" },
    { "key": "dTabTip", "rule": "dTabNeck - tabStemH - tabHeadR" }
  ],
  "topology": "strip",
  "stripHeightRule": "sL",
  "panels": [
    {
      "id": "col1",
      "name": "LID FRONT",
      "wRule": "sH",
      "edges": {
        "top": {
          "type": "custom",
          "mirror": true,
          "hasCrease": true,
          "segments": [
            { "kind": "anchor", "s": "earDx", "d": "earDy" },
            { "kind": "anchor", "s": "earDx", "d": "earHLid" }
          ],
          "extraFolds": [
            {
              "kind": "polyline",
              "layer": "cut",
              "points": [
                { "sRule": "slotMouthOff", "dRule": "slotCreaseOffLid", "rRule": 0 },
                { "sRule": "slotMouthOff - slotDepthX", "dRule": "slotCreaseOffLid + slotSharpOffD", "rRule": "slotFilletR" },
                { "sRule": "slotMouthOff - slotDepthX", "dRule": "slotCreaseOffLid + slotSpanY - slotSharpOffD", "rRule": "slotFilletR" },
                { "sRule": "slotMouthOff", "dRule": "slotCreaseOffLid + slotSpanY", "rRule": 0 }
              ]
            }
          ]
        },
        "bottom": {
          "type": "custom",
          "mirror": true,
          "hasCrease": true,
          "segments": [
            { "kind": "anchor", "s": "earDx", "d": "earDy" },
            { "kind": "anchor", "s": "earDx", "d": "earHLid" }
          ],
          "extraFolds": [
            {
              "kind": "polyline",
              "layer": "cut",
              "points": [
                { "sRule": "slotMouthOff", "dRule": "slotCreaseOffLid", "rRule": 0 },
                { "sRule": "slotMouthOff - slotDepthX", "dRule": "slotCreaseOffLid + slotSharpOffD", "rRule": "slotFilletR" },
                { "sRule": "slotMouthOff - slotDepthX", "dRule": "slotCreaseOffLid + slotSpanY - slotSharpOffD", "rRule": "slotFilletR" },
                { "sRule": "slotMouthOff", "dRule": "slotCreaseOffLid + slotSpanY", "rRule": 0 }
              ]
            }
          ]
        }
      }
    },
    {
      "id": "col2",
      "name": "TOP LID",
      "wRule": "sW",
      "edges": {
        "top": {
          "type": "custom",
          "hasCrease": true,
          "segments": [
            { "kind": "anchor", "s": 0, "d": "sH" },
            { "kind": "anchor", "s": "sW", "d": "sH", "radius": "rLid" }
          ],
          "extraFolds": [
            {
              "kind": "polyline",
              "layer": "cut",
              "points": [
                { "sRule": "tabLidInset", "dRule": "dTabBase", "rRule": 0 },
                { "sRule": "tabLidInset + tabBevX", "dRule": "dTabNeck", "rRule": 0 },
                { "sRule": "tabLidInset + tabBevX", "dRule": "dTabTip", "rRule": "tabHeadR" },
                { "sRule": "tabLidInset + tabBevX + tabHeadSpan", "dRule": "dTabTip", "rRule": "tabHeadR" },
                { "sRule": "tabLidInset + tabBevX + tabHeadSpan", "dRule": "dTabNeck", "rRule": 0 },
                { "sRule": "tabLidInset + tabTotalW", "dRule": "dTabBase", "rRule": 0 }
              ]
            }
          ]
        },
        "bottom": {
          "type": "custom",
          "hasCrease": true,
          "segments": [
            { "kind": "anchor", "s": 0, "d": "sH" },
            { "kind": "anchor", "s": "sW", "d": "sH", "radius": "rLid" }
          ],
          "extraFolds": [
            {
              "kind": "polyline",
              "layer": "cut",
              "points": [
                { "sRule": "tabLidInset", "dRule": "dTabBase", "rRule": 0 },
                { "sRule": "tabLidInset + tabBevX", "dRule": "dTabNeck", "rRule": 0 },
                { "sRule": "tabLidInset + tabBevX", "dRule": "dTabTip", "rRule": "tabHeadR" },
                { "sRule": "tabLidInset + tabBevX + tabHeadSpan", "dRule": "dTabTip", "rRule": "tabHeadR" },
                { "sRule": "tabLidInset + tabBevX + tabHeadSpan", "dRule": "dTabNeck", "rRule": 0 },
                { "sRule": "tabLidInset + tabTotalW", "dRule": "dTabBase", "rRule": 0 }
              ]
            }
          ]
        }
      }
    },
    {
      "id": "col3",
      "name": "HINGE BACK",
      "wRule": "sH",
      "edges": {
        "top": {
          "type": "custom",
          "mirror": true,
          "hasCrease": true,
          "segments": [
            { "kind": "anchor", "s": "earDx", "d": "earDy" },
            { "kind": "anchor", "s": "earDx", "d": "earHBase" }
          ],
          "extraFolds": [
            {
              "kind": "polyline",
              "layer": "cut",
              "points": [
                { "sRule": "slotMouthOff", "dRule": "slotCreaseOffBase", "rRule": 0 },
                { "sRule": "slotMouthOff - slotDepthX", "dRule": "slotCreaseOffBase + slotSharpOffD", "rRule": "slotFilletR" },
                { "sRule": "slotMouthOff - slotDepthX", "dRule": "slotCreaseOffBase + slotSpanY - slotSharpOffD", "rRule": "slotFilletR" },
                { "sRule": "slotMouthOff", "dRule": "slotCreaseOffBase + slotSpanY", "rRule": 0 }
              ]
            }
          ]
        },
        "bottom": {
          "type": "custom",
          "mirror": true,
          "hasCrease": true,
          "segments": [
            { "kind": "anchor", "s": "earDx", "d": "earDy" },
            { "kind": "anchor", "s": "earDx", "d": "earHBase" }
          ],
          "extraFolds": [
            {
              "kind": "polyline",
              "layer": "cut",
              "points": [
                { "sRule": "slotMouthOff", "dRule": "slotCreaseOffBase", "rRule": 0 },
                { "sRule": "slotMouthOff - slotDepthX", "dRule": "slotCreaseOffBase + slotSharpOffD", "rRule": "slotFilletR" },
                { "sRule": "slotMouthOff - slotDepthX", "dRule": "slotCreaseOffBase + slotSpanY - slotSharpOffD", "rRule": "slotFilletR" },
                { "sRule": "slotMouthOff", "dRule": "slotCreaseOffBase + slotSpanY", "rRule": 0 }
              ]
            }
          ]
        }
      }
    },
    {
      "id": "col4",
      "name": "BASE",
      "wRule": "sW",
      "edges": {
        "top": {
          "type": "custom",
          "mirror": true,
          "hasCrease": true,
          "segments": [
            { "kind": "anchor", "s": 0, "d": "sH" }
          ],
          "extraFolds": [
            {
              "kind": "polyline",
              "layer": "cut",
              "points": [
                { "sRule": "tabLeftInset", "dRule": "dTabBase", "rRule": 0 },
                { "sRule": "tabLeftInset + tabBevX", "dRule": "dTabNeck", "rRule": 0 },
                { "sRule": "tabLeftInset + tabBevX", "dRule": "dTabTip", "rRule": "tabHeadR" },
                { "sRule": "tabLeftInset + tabBevX + tabHeadSpan", "dRule": "dTabTip", "rRule": "tabHeadR" },
                { "sRule": "tabLeftInset + tabBevX + tabHeadSpan", "dRule": "dTabNeck", "rRule": 0 },
                { "sRule": "tabLeftInset + tabTotalW", "dRule": "dTabBase", "rRule": 0 }
              ]
            },
            {
              "kind": "polyline",
              "layer": "cut",
              "points": [
                { "sRule": "tabRightS0", "dRule": "dTabBase", "rRule": 0 },
                { "sRule": "tabRightS0 + tabBevX", "dRule": "dTabNeck", "rRule": 0 },
                { "sRule": "tabRightS0 + tabBevX", "dRule": "dTabTip", "rRule": "tabHeadR" },
                { "sRule": "tabRightS0 + tabBevX + tabHeadSpan", "dRule": "dTabTip", "rRule": "tabHeadR" },
                { "sRule": "tabRightS0 + tabBevX + tabHeadSpan", "dRule": "dTabNeck", "rRule": 0 },
                { "sRule": "tabRightS0 + tabTotalW", "dRule": "dTabBase", "rRule": 0 }
              ]
            }
          ]
        },
        "bottom": {
          "type": "custom",
          "mirror": true,
          "hasCrease": true,
          "segments": [
            { "kind": "anchor", "s": 0, "d": "sH" }
          ],
          "extraFolds": [
            {
              "kind": "polyline",
              "layer": "cut",
              "points": [
                { "sRule": "tabLeftInset", "dRule": "dTabBase", "rRule": 0 },
                { "sRule": "tabLeftInset + tabBevX", "dRule": "dTabNeck", "rRule": 0 },
                { "sRule": "tabLeftInset + tabBevX", "dRule": "dTabTip", "rRule": "tabHeadR" },
                { "sRule": "tabLeftInset + tabBevX + tabHeadSpan", "dRule": "dTabTip", "rRule": "tabHeadR" },
                { "sRule": "tabLeftInset + tabBevX + tabHeadSpan", "dRule": "dTabNeck", "rRule": 0 },
                { "sRule": "tabLeftInset + tabTotalW", "dRule": "dTabBase", "rRule": 0 }
              ]
            },
            {
              "kind": "polyline",
              "layer": "cut",
              "points": [
                { "sRule": "tabRightS0", "dRule": "dTabBase", "rRule": 0 },
                { "sRule": "tabRightS0 + tabBevX", "dRule": "dTabNeck", "rRule": 0 },
                { "sRule": "tabRightS0 + tabBevX", "dRule": "dTabTip", "rRule": "tabHeadR" },
                { "sRule": "tabRightS0 + tabBevX + tabHeadSpan", "dRule": "dTabTip", "rRule": "tabHeadR" },
                { "sRule": "tabRightS0 + tabBevX + tabHeadSpan", "dRule": "dTabNeck", "rRule": 0 },
                { "sRule": "tabRightS0 + tabTotalW", "dRule": "dTabBase", "rRule": 0 }
              ]
            }
          ]
        }
      }
    },
    {
      "id": "col5",
      "name": "TRAY FRONT",
      "wRule": "sH",
      "edges": {
        "top": {
          "type": "custom",
          "mirror": true,
          "hasCrease": true,
          "segments": [
            { "kind": "anchor", "s": "earDx", "d": "earDy" },
            { "kind": "anchor", "s": "earDx", "d": "earHBase" }
          ],
          "extraFolds": [
            {
              "kind": "polyline",
              "layer": "cut",
              "points": [
                { "sRule": "sH - slotMouthOff", "dRule": "slotCreaseOffBase", "rRule": 0 },
                { "sRule": "sH - slotMouthOff + slotDepthX", "dRule": "slotCreaseOffBase + slotSharpOffD", "rRule": "slotFilletR" },
                { "sRule": "sH - slotMouthOff + slotDepthX", "dRule": "slotCreaseOffBase + slotSpanY - slotSharpOffD", "rRule": "slotFilletR" },
                { "sRule": "sH - slotMouthOff", "dRule": "slotCreaseOffBase + slotSpanY", "rRule": 0 }
              ]
            }
          ]
        },
        "bottom": {
          "type": "custom",
          "mirror": true,
          "hasCrease": true,
          "segments": [
            { "kind": "anchor", "s": "earDx", "d": "earDy" },
            { "kind": "anchor", "s": "earDx", "d": "earHBase" }
          ],
          "extraFolds": [
            {
              "kind": "polyline",
              "layer": "cut",
              "points": [
                { "sRule": "sH - slotMouthOff", "dRule": "slotCreaseOffBase", "rRule": 0 },
                { "sRule": "sH - slotMouthOff + slotDepthX", "dRule": "slotCreaseOffBase + slotSharpOffD", "rRule": "slotFilletR" },
                { "sRule": "sH - slotMouthOff + slotDepthX", "dRule": "slotCreaseOffBase + slotSpanY - slotSharpOffD", "rRule": "slotFilletR" },
                { "sRule": "sH - slotMouthOff", "dRule": "slotCreaseOffBase + slotSpanY", "rRule": 0 }
              ]
            }
          ]
        }
      }
    }
  ],
  "panelFolds": {},
  "cutouts": []
};

export default createDescriptor({
  id: 'hlsltbox',
  label: 'HINGED LID TAB LOCK (6)',
  keywords: 'hinged lid tray kait tab side lock clamshell catering food packaging hl-slt',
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
