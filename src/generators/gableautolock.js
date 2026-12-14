/**
 * Gable Box Auto-Lock Bottom (gableautolock) â€” Packaging Dieline Descriptor
 * MAHAFOLD — Parametric Blueprint Template
 * (covering L, W, H isolation, small/large extremes, and board thickness 0.42 vs 0.55 mm).
 * Topology: Strip / Tube (4 body panels + glue flap + gable roof/handle + auto-lock bottom)
 *
 * Strip Panel Tree:
 *   - PANEL DEPAN (p1, w = L, topInset = board)
 *     - left: Glue Flap (15 deg top bevel + 45 deg R15 bottom relief)
 *     - top -> ATAP DEPAN (roof_front, d = roofH)
 *       - outer -> HANDLE DEPAN (hdl_front, d = handleE) + stadium handle cutout
 *     - bottom: Auto-Lock Bottom Flap (hBot = 0.8 * W) + 45 deg diagonal fold
 *   - SAMPING KIRI (p2, w = W)
 *     - top: Gable Side Triangle (rounded apex R = gableR) + vertical locking slot
 *     - bottom: Auto-Lock Side Flap (hSide = 0.5 * W, 20 deg / 45 deg)
 *   - PANEL BELAKANG (p3, w = L, topInset = board)
 *     - top -> ATAP BELAKANG (roof_back, d = roofH)
 *       - outer -> HANDLE BELAKANG (hdl_back, d = handleE) + hinged handle flap cutout
 *     - bottom: Auto-Lock Bottom Flap (hBot = 0.8 * W) + 45 deg diagonal fold
 *   - SAMPING KANAN (p4, w = W - 0.5)
 *     - top: Gable Side Triangle (rounded apex R = gableR) + vertical locking slot
 *     - bottom: Auto-Lock Side Flap (hSide = 0.5 * W, 20 deg / 45 deg)
 */

import { createDescriptor } from '../primitives.js';
import { evaluateBlueprint } from '../studio/blueprint.js';

export const STUDIO_BLUEPRINT = {
  "schemaVersion": 1,
  "id": "gableautolock",
  "label": "Gable Box Auto-Lock",
  "labelId": "Gable Box Auto-Lock",
  "code": "DL-GBL-201",
  "role": "STUDIO / STRIP",
  "roleId": "STUDIO / STRIP",
  "keywords": "gable box auto-lock autolock crash lock bottom handle folding carton gift bakery",
  "bleedMode": "offset",
  "boardDefault": 0.42,
  "icon": "<svg class=\"bt-icon\" viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.5\" stroke-linecap=\"round\" stroke-linejoin=\"round\">\n  <path d=\"M4 11l8-6 8 6v8a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1v-8z\" />\n  <path d=\"M9 11a3 3 0 0 1 6 0\" />\n  <path d=\"M4 16l8 4 8-4\" />\n</svg>",
  "params": [
    {
      "key": "L",
      "label": "Length (L)",
      "unit": "mm",
      "def": 180,
      "min": 50,
      "max": 2000,
      "step": 1,
      "type": "number"
    },
    {
      "key": "W",
      "label": "Width (W)",
      "unit": "mm",
      "def": 120,
      "min": 40,
      "max": 2000,
      "step": 1,
      "type": "number"
    },
    {
      "key": "H",
      "label": "Height (H)",
      "unit": "mm",
      "def": 80,
      "min": 25,
      "max": 2000,
      "step": 1,
      "type": "number"
    },
    {
      "key": "board",
      "label": "Board Thickness",
      "unit": "mm",
      "def": 0.42,
      "min": 0.2,
      "max": 5,
      "step": 0.01,
      "type": "number"
    },
    {
      "key": "bleed",
      "label": "Bleed",
      "unit": "mm",
      "def": 3,
      "min": 0,
      "max": 20,
      "step": 0.5,
      "type": "number"
    }
  ],
  "features": [],
  "variables": [
    {
      "key": "halfPerim",
      "label": "Setengah Keliling (L + W)",
      "rule": {
        "mode": "formula",
        "expr": "L + W",
        "minExpr": "",
        "maxExpr": ""
      }
    },
    {
      "key": "glueW",
      "label": "Lebar Lidah Lem",
      "rule": {
        "mode": "tiers",
        "param": "halfPerim",
        "tiers": [
          { "max": 160, "expr": "16" },
          { "max": 320, "expr": "19" },
          { "max": 450, "expr": "35" }
        ],
        "elseExpr": "45",
        "minExpr": "12",
        "maxExpr": "min(45, 0.8 * W)"
      }
    },
    {
      "key": "glueR",
      "label": "Radius Bawah Lidah Lem",
      "rule": {
        "mode": "formula",
        "expr": "15",
        "minExpr": "3",
        "maxExpr": "min(15, 0.45 * (H - board), 0.85 * glueW)"
      }
    },
    {
      "key": "roofH",
      "label": "Tinggi Atap Gable",
      "rule": {
        "mode": "formula",
        "expr": "0.5 * W - 0.5",
        "minExpr": "15",
        "maxExpr": ""
      }
    },
    {
      "key": "handleH",
      "label": "Tinggi Total Handle",
      "rule": {
        "mode": "formula",
        "expr": "0.5 * W - 0.5",
        "minExpr": "30",
        "maxExpr": "80"
      }
    },
    {
      "key": "handleR",
      "label": "Jari-jari Telinga Handle",
      "rule": {
        "mode": "tiers",
        "param": "W",
        "tiers": [
          { "max": 100, "expr": "round(W / 12)" },
          { "max": 200, "expr": "12" }
        ],
        "elseExpr": "13",
        "minExpr": "4",
        "maxExpr": "min(20, round(0.12 * L))"
      }
    },
    {
      "key": "handleA",
      "label": "Tinggi Bagian Miring Handle",
      "rule": {
        "mode": "formula",
        "expr": "handleR + 0.2 * handleH",
        "minExpr": "handleR + 2",
        "maxExpr": "0.65 * handleH"
      }
    },
    {
      "key": "handleE",
      "label": "Tinggi Badan Lurus Handle",
      "rule": {
        "mode": "formula",
        "expr": "handleH - handleA",
        "minExpr": "8",
        "maxExpr": ""
      }
    },
    {
      "key": "handleTheta",
      "label": "Sudut Miring Handle (deg)",
      "rule": {
        "mode": "tiers",
        "param": "W",
        "tiers": [
          { "max": 80, "expr": "29" },
          { "max": 150, "expr": "35" },
          { "max": 200, "expr": "26" }
        ],
        "elseExpr": "29",
        "minExpr": "15",
        "maxExpr": "45"
      }
    },
    {
      "key": "capL",
      "label": "Panjang Lubang Handle",
      "rule": {
        "mode": "formula",
        "expr": "round(L / 3)",
        "minExpr": "18",
        "maxExpr": "min(90, L - 4 * handleR - 6)"
      }
    },
    {
      "key": "capH",
      "label": "Tinggi Lubang Handle",
      "rule": {
        "mode": "formula",
        "expr": "round(0.5 * handleH)",
        "minExpr": "12",
        "maxExpr": "min(30, capL - 4, handleH - 8)"
      }
    },
    {
      "key": "capR",
      "label": "Radius Lubang Handle",
      "rule": {
        "mode": "formula",
        "expr": "0.5 * capH",
        "minExpr": "4",
        "maxExpr": ""
      }
    },
    {
      "key": "capFlat",
      "label": "Panjang Lurus Lubang Handle",
      "rule": {
        "mode": "formula",
        "expr": "capL - capH",
        "minExpr": "2",
        "maxExpr": ""
      }
    },
    {
      "key": "capHalfFlat",
      "label": "Setengah Panjang Lurus Lubang Handle",
      "rule": {
        "mode": "formula",
        "expr": "0.5 * capFlat",
        "minExpr": "1",
        "maxExpr": ""
      }
    },
    {
      "key": "capYMid",
      "label": "Posisi Tengah Lubang Handle dari Atas",
      "rule": {
        "mode": "formula",
        "expr": "max(round(0.5 * handleH), handleA + 3.5 + capR)",
        "minExpr": "capR + 4",
        "maxExpr": "handleH - capR - 0.5"
      }
    },
    {
      "key": "capFromCrease",
      "label": "Jarak Tengah Lubang Handle dari Lipatan Atap",
      "rule": {
        "mode": "formula",
        "expr": "handleH - capYMid",
        "minExpr": "capR + 0.5",
        "maxExpr": ""
      }
    },
    {
      "key": "gableR",
      "label": "Radius Puncak Segitiga Samping",
      "rule": {
        "mode": "formula",
        "expr": "round(W / 6)",
        "minExpr": "8",
        "maxExpr": "20"
      }
    },
    {
      "key": "gableApexH",
      "label": "Tinggi Puncak Segitiga Samping",
      "rule": {
        "mode": "formula",
        "expr": "min(85.2, 0.55 * W)",
        "minExpr": "gableR + 12",
        "maxExpr": ""
      }
    },
    {
      "key": "gableHalfBase",
      "label": "Setengah Alas Segitiga Samping",
      "rule": {
        "mode": "formula",
        "expr": "0.5 * W - 0.75",
        "minExpr": "10",
        "maxExpr": ""
      }
    },
    {
      "key": "gableArcCtr",
      "label": "Tinggi Pusat Radius Segitiga Samping",
      "rule": {
        "mode": "formula",
        "expr": "gableApexH - gableR",
        "minExpr": "4",
        "maxExpr": ""
      }
    },
    {
      "key": "gableSharpH",
      "label": "Tinggi Puncak Tajam Segitiga Samping (Sebelum Fillet)",
      "rule": {
        "mode": "formula",
        "expr": "gableHalfBase * tan(atan2(gableArcCtr, gableHalfBase) + asin(min(0.95, gableR / hypot(gableHalfBase, gableArcCtr))))",
        "minExpr": "gableApexH",
        "maxExpr": ""
      }
    },
    {
      "key": "slotGap",
      "label": "Jarak Slot Pengunci dari Puncak",
      "rule": {
        "mode": "formula",
        "expr": "round(11 * W / 60)",
        "minExpr": "8",
        "maxExpr": "25"
      }
    },
    {
      "key": "slotLen",
      "label": "Panjang Slot Pengunci Vertikal",
      "rule": {
        "mode": "formula",
        "expr": "gableApexH - slotGap",
        "minExpr": "10",
        "maxExpr": ""
      }
    },
    {
      "key": "slotW",
      "label": "Lebar Slot Pengunci Vertikal",
      "rule": {
        "mode": "fixed",
        "value": 3
      }
    },
    {
      "key": "hSide",
      "label": "Tinggi Flap Samping Bawah (0.5 W)",
      "rule": {
        "mode": "formula",
        "expr": "0.5 * W",
        "minExpr": "15",
        "maxExpr": ""
      }
    },
    {
      "key": "hExt",
      "label": "Tinggi Ekstensi Auto-Lock (0.3 W)",
      "rule": {
        "mode": "formula",
        "expr": "0.3 * W",
        "minExpr": "10",
        "maxExpr": ""
      }
    },
    {
      "key": "hBot",
      "label": "Tinggi Total Flap Auto-Lock (0.8 W)",
      "rule": {
        "mode": "formula",
        "expr": "hSide + hExt",
        "minExpr": "25",
        "maxExpr": ""
      }
    },
    {
      "key": "botInsetR",
      "label": "Inset Sisi Kanan Auto-Lock",
      "rule": {
        "mode": "tiers",
        "param": "W",
        "tiers": [
          { "max": 80, "expr": "2" }
        ],
        "elseExpr": "3",
        "minExpr": "1.5",
        "maxExpr": "4"
      }
    },
    {
      "key": "botR",
      "label": "Radius Sudut Auto-Lock",
      "rule": {
        "mode": "formula",
        "expr": "4",
        "minExpr": "1.5",
        "maxExpr": "min(4, hExt - 2, 0.2 * L)"
      }
    },
    {
      "key": "botNotchD",
      "label": "Kedalaman Coakan 45 Derajat Auto-Lock",
      "rule": {
        "mode": "formula",
        "expr": "3.8 + 0.028 * W",
        "minExpr": "4",
        "maxExpr": "0.4 * hSide"
      }
    },
    {
      "key": "botNotchTopD",
      "label": "Titik Transisi Vertikal Coakan Auto-Lock",
      "rule": {
        "mode": "formula",
        "expr": "2 * botNotchD + 0.4 - botInsetR",
        "minExpr": "botNotchD + 1",
        "maxExpr": "hBot - botR - 2"
      }
    },
    {
      "key": "botDiagS",
      "label": "Posisi X Ujung Lipatan Diagonal Auto-Lock",
      "rule": {
        "mode": "formula",
        "expr": "max(0.5 * L, L - hSide)",
        "minExpr": "0.5 * L",
        "maxExpr": "L - botInsetR - 4"
      }
    },
    {
      "key": "botDiagEndS",
      "label": "Posisi X Dasar Sisi Miring Tab Lem Auto-Lock",
      "rule": {
        "mode": "formula",
        "expr": "min(L - botInsetR - botR, botDiagS + hExt)",
        "minExpr": "0.5 * L + 2",
        "maxExpr": "L - botInsetR - 1"
      }
    }
  ],
  "topology": "strip",
  "stripHeightRule": {
    "mode": "formula",
    "expr": "H",
    "minExpr": "",
    "maxExpr": ""
  },
  "panels": [
    {
      "id": "p1",
      "name": "PANEL DEPAN",
      "shape": "rect",
      "wRule": {
        "mode": "formula",
        "expr": "L",
        "minExpr": "",
        "maxExpr": ""
      },
      "topInsetRule": {
        "mode": "formula",
        "expr": "board",
        "minExpr": "",
        "maxExpr": ""
      },
      "bottomInsetRule": {
        "mode": "fixed",
        "value": 0
      },
      "edges": {
        "left": {
          "type": "custom",
          "hasCrease": true,
          "mirror": false,
          "startInset": { "mode": "fixed", "value": 0 },
          "endInset": { "mode": "fixed", "value": 0 },
          "segments": [
            {
              "kind": "angle",
              "angleRef": "normal",
              "driveBy": "out",
              "dirOut": "out",
              "dirAlong": "forward",
              "angle": { "mode": "fixed", "value": 15 },
              "span": { "mode": "formula", "expr": "glueW", "minExpr": "", "maxExpr": "" },
              "radius": { "mode": "fixed", "value": 0 }
            },
            {
              "kind": "anchor",
              "anchorRef": "end",
              "offsetS": { "mode": "formula", "expr": "-glueW", "minExpr": "", "maxExpr": "" },
              "targetD": { "mode": "formula", "expr": "glueW", "minExpr": "", "maxExpr": "" },
              "radius": { "mode": "formula", "expr": "glueR", "minExpr": "", "maxExpr": "" }
            }
          ],
          "extraFolds": []
        },
        "top": { "type": "none" },
        "bottom": {
          "type": "custom",
          "hasCrease": true,
          "mirror": false,
          "startInset": { "mode": "fixed", "value": 0.4 },
          "endInset": { "mode": "fixed", "value": 0.4 },
          "segments": [
            {
              "kind": "angle",
              "angleRef": "normal",
              "driveBy": "out",
              "dirOut": "out",
              "dirAlong": "forward",
              "angle": { "mode": "fixed", "value": 5 },
              "span": { "mode": "formula", "expr": "hBot", "minExpr": "", "maxExpr": "" },
              "radius": { "mode": "fixed", "value": 0 }
            },
            {
              "kind": "anchor",
              "anchorRef": "center",
              "offsetS": { "mode": "formula", "expr": "-(hExt - botR)", "minExpr": "", "maxExpr": "" },
              "targetD": { "mode": "formula", "expr": "hBot", "minExpr": "", "maxExpr": "" },
              "radius": { "mode": "fixed", "value": 0 }
            },
            {
              "kind": "anchor",
              "anchorRef": "center",
              "offsetS": { "mode": "fixed", "value": 0 },
              "targetD": { "mode": "formula", "expr": "hSide + botR", "minExpr": "", "maxExpr": "" },
              "radius": { "mode": "formula", "expr": "botR", "minExpr": "", "maxExpr": "" }
            },
            {
              "kind": "anchor",
              "anchorRef": "center",
              "offsetS": { "mode": "fixed", "value": 0 },
              "targetD": { "mode": "formula", "expr": "hSide", "minExpr": "", "maxExpr": "" },
              "radius": { "mode": "fixed", "value": 0 }
            },
            {
              "kind": "anchor",
              "anchorRef": "start",
              "offsetS": { "mode": "formula", "expr": "botDiagS", "minExpr": "", "maxExpr": "" },
              "targetD": { "mode": "formula", "expr": "hSide", "minExpr": "", "maxExpr": "" },
              "radius": { "mode": "fixed", "value": 0 }
            },
            {
              "kind": "anchor",
              "anchorRef": "start",
              "offsetS": { "mode": "formula", "expr": "botDiagEndS", "minExpr": "", "maxExpr": "" },
              "targetD": { "mode": "formula", "expr": "hBot", "minExpr": "", "maxExpr": "" },
              "radius": { "mode": "fixed", "value": 0 }
            },
            {
              "kind": "anchor",
              "anchorRef": "end",
              "offsetS": { "mode": "formula", "expr": "-botInsetR", "minExpr": "", "maxExpr": "" },
              "targetD": { "mode": "formula", "expr": "hBot", "minExpr": "", "maxExpr": "" },
              "radius": { "mode": "formula", "expr": "botR", "minExpr": "", "maxExpr": "" }
            },
            {
              "kind": "anchor",
              "anchorRef": "end",
              "offsetS": { "mode": "formula", "expr": "-botInsetR", "minExpr": "", "maxExpr": "" },
              "targetD": { "mode": "formula", "expr": "botNotchTopD", "minExpr": "", "maxExpr": "" },
              "radius": { "mode": "fixed", "value": 0 }
            },
            {
              "kind": "anchor",
              "anchorRef": "end",
              "offsetS": { "mode": "formula", "expr": "-(botNotchD + 0.4)", "minExpr": "", "maxExpr": "" },
              "targetD": { "mode": "formula", "expr": "botNotchD", "minExpr": "", "maxExpr": "" },
              "radius": { "mode": "fixed", "value": 0 }
            }
          ],
          "extraFolds": [
            {
              "enabled": true,
              "kind": "segment",
              "segMode": "points",
              "layer": "fold",
              "s1Rule": { "mode": "formula", "expr": "L - botNotchD - 0.4", "minExpr": "", "maxExpr": "" },
              "d1Rule": { "mode": "formula", "expr": "botNotchD", "minExpr": "", "maxExpr": "" },
              "s2Rule": { "mode": "formula", "expr": "botDiagS", "minExpr": "", "maxExpr": "" },
              "d2Rule": { "mode": "formula", "expr": "hSide", "minExpr": "", "maxExpr": "" },
              "bulgeRule": { "mode": "fixed", "value": 0 }
            }
          ]
        }
      },
      "children": {
        "top": {
          "id": "roof_front",
          "enabled": true,
          "name": "ATAP DEPAN",
          "shape": "rect",
          "depthRule": { "mode": "formula", "expr": "roofH", "minExpr": "", "maxExpr": "" },
          "attachMode": "inset",
          "insetStartRule": { "mode": "formula", "expr": "2 * board", "minExpr": "", "maxExpr": "" },
          "insetEndRule": { "mode": "formula", "expr": "2 * board", "minExpr": "", "maxExpr": "" },
          "edges": {
            "left": { "type": "none" },
            "outer": { "type": "none" },
            "right": { "type": "none" }
          },
          "children": {
            "outer": {
              "id": "hdl_front",
              "enabled": true,
              "name": "HANDLE DEPAN",
              "shape": "rect",
              "depthRule": { "mode": "formula", "expr": "handleE", "minExpr": "", "maxExpr": "" },
              "attachMode": "inset",
              "insetStartRule": { "mode": "fixed", "value": 0 },
              "insetEndRule": { "mode": "fixed", "value": 0 },
              "edges": {
                "left": { "type": "none" },
                "outer": {
                  "type": "custom",
                  "hasCrease": false,
                  "mirror": true,
                  "startInset": { "mode": "fixed", "value": 0 },
                  "endInset": { "mode": "fixed", "value": 0 },
                  "segments": [
                    {
                      "kind": "dir",
                      "dir": "out",
                      "length": { "mode": "formula", "expr": "handleR", "minExpr": "", "maxExpr": "" },
                      "radius": { "mode": "formula", "expr": "handleR", "minExpr": "", "maxExpr": "" }
                    },
                    {
                      "kind": "dir",
                      "dir": "forward",
                      "length": { "mode": "formula", "expr": "2 * handleR", "minExpr": "", "maxExpr": "" },
                      "radius": { "mode": "formula", "expr": "handleR", "minExpr": "", "maxExpr": "" }
                    },
                    {
                      "kind": "dir",
                      "dir": "in",
                      "length": { "mode": "formula", "expr": "handleR", "minExpr": "", "maxExpr": "" },
                      "radius": { "mode": "formula", "expr": "board", "minExpr": "", "maxExpr": "" }
                    },
                    {
                      "kind": "angle",
                      "angleRef": "normal",
                      "driveBy": "out",
                      "dirOut": "out",
                      "dirAlong": "forward",
                      "angle": { "mode": "formula", "expr": "handleTheta", "minExpr": "", "maxExpr": "" },
                      "span": { "mode": "formula", "expr": "handleA", "minExpr": "", "maxExpr": "" },
                      "radius": { "mode": "fixed", "value": 0 }
                    }
                  ],
                  "extraFolds": []
                },
                "right": { "type": "none" }
              },
              "children": {}
            }
          }
        }
      }
    },
    {
      "id": "p2",
      "name": "SAMPING KIRI",
      "shape": "rect",
      "wRule": {
        "mode": "formula",
        "expr": "W",
        "minExpr": "",
        "maxExpr": ""
      },
      "topInsetRule": { "mode": "fixed", "value": 0 },
      "bottomInsetRule": { "mode": "fixed", "value": 0 },
      "edges": {
        "top": {
          "type": "custom",
          "hasCrease": true,
          "mirror": true,
          "startInset": { "mode": "fixed", "value": 0.75 },
          "endInset": { "mode": "fixed", "value": 0.75 },
          "segments": [
            {
              "kind": "anchor",
              "anchorRef": "center",
              "offsetS": { "mode": "fixed", "value": 0 },
              "targetD": { "mode": "formula", "expr": "gableSharpH", "minExpr": "", "maxExpr": "" },
              "radius": { "mode": "formula", "expr": "gableR", "minExpr": "", "maxExpr": "" }
            }
          ],
          "extraFolds": []
        },
        "bottom": {
          "type": "custom",
          "hasCrease": true,
          "mirror": false,
          "startInset": { "mode": "fixed", "value": 0.4 },
          "endInset": { "mode": "fixed", "value": 0.4 },
          "segments": [
            {
              "kind": "angle",
              "angleRef": "normal",
              "driveBy": "out",
              "dirOut": "out",
              "dirAlong": "forward",
              "angle": { "mode": "fixed", "value": 20 },
              "span": { "mode": "formula", "expr": "hSide", "minExpr": "", "maxExpr": "" },
              "radius": { "mode": "fixed", "value": 0 }
            },
            {
              "kind": "anchor",
              "anchorRef": "center",
              "offsetS": { "mode": "fixed", "value": 0 },
              "targetD": { "mode": "formula", "expr": "hSide", "minExpr": "", "maxExpr": "" },
              "radius": { "mode": "fixed", "value": 0 }
            }
          ],
          "extraFolds": []
        }
      },
      "children": {}
    },
    {
      "id": "p3",
      "name": "PANEL BELAKANG",
      "shape": "rect",
      "wRule": {
        "mode": "formula",
        "expr": "L",
        "minExpr": "",
        "maxExpr": ""
      },
      "topInsetRule": {
        "mode": "formula",
        "expr": "board",
        "minExpr": "",
        "maxExpr": ""
      },
      "bottomInsetRule": {
        "mode": "fixed",
        "value": 0
      },
      "edges": {
        "top": { "type": "none" },
        "bottom": {
          "type": "custom",
          "hasCrease": true,
          "mirror": false,
          "startInset": { "mode": "fixed", "value": 0.4 },
          "endInset": { "mode": "fixed", "value": 0.4 },
          "segments": [
            {
              "kind": "angle",
              "angleRef": "normal",
              "driveBy": "out",
              "dirOut": "out",
              "dirAlong": "forward",
              "angle": { "mode": "fixed", "value": 5 },
              "span": { "mode": "formula", "expr": "hBot", "minExpr": "", "maxExpr": "" },
              "radius": { "mode": "fixed", "value": 0 }
            },
            {
              "kind": "anchor",
              "anchorRef": "center",
              "offsetS": { "mode": "formula", "expr": "-(hExt - botR)", "minExpr": "", "maxExpr": "" },
              "targetD": { "mode": "formula", "expr": "hBot", "minExpr": "", "maxExpr": "" },
              "radius": { "mode": "fixed", "value": 0 }
            },
            {
              "kind": "anchor",
              "anchorRef": "center",
              "offsetS": { "mode": "fixed", "value": 0 },
              "targetD": { "mode": "formula", "expr": "hSide + botR", "minExpr": "", "maxExpr": "" },
              "radius": { "mode": "formula", "expr": "botR", "minExpr": "", "maxExpr": "" }
            },
            {
              "kind": "anchor",
              "anchorRef": "center",
              "offsetS": { "mode": "fixed", "value": 0 },
              "targetD": { "mode": "formula", "expr": "hSide", "minExpr": "", "maxExpr": "" },
              "radius": { "mode": "fixed", "value": 0 }
            },
            {
              "kind": "anchor",
              "anchorRef": "start",
              "offsetS": { "mode": "formula", "expr": "botDiagS", "minExpr": "", "maxExpr": "" },
              "targetD": { "mode": "formula", "expr": "hSide", "minExpr": "", "maxExpr": "" },
              "radius": { "mode": "fixed", "value": 0 }
            },
            {
              "kind": "anchor",
              "anchorRef": "start",
              "offsetS": { "mode": "formula", "expr": "botDiagEndS", "minExpr": "", "maxExpr": "" },
              "targetD": { "mode": "formula", "expr": "hBot", "minExpr": "", "maxExpr": "" },
              "radius": { "mode": "fixed", "value": 0 }
            },
            {
              "kind": "anchor",
              "anchorRef": "end",
              "offsetS": { "mode": "formula", "expr": "-botInsetR", "minExpr": "", "maxExpr": "" },
              "targetD": { "mode": "formula", "expr": "hBot", "minExpr": "", "maxExpr": "" },
              "radius": { "mode": "formula", "expr": "botR", "minExpr": "", "maxExpr": "" }
            },
            {
              "kind": "anchor",
              "anchorRef": "end",
              "offsetS": { "mode": "formula", "expr": "-botInsetR", "minExpr": "", "maxExpr": "" },
              "targetD": { "mode": "formula", "expr": "botNotchTopD", "minExpr": "", "maxExpr": "" },
              "radius": { "mode": "fixed", "value": 0 }
            },
            {
              "kind": "anchor",
              "anchorRef": "end",
              "offsetS": { "mode": "formula", "expr": "-(botNotchD + 0.4)", "minExpr": "", "maxExpr": "" },
              "targetD": { "mode": "formula", "expr": "botNotchD", "minExpr": "", "maxExpr": "" },
              "radius": { "mode": "fixed", "value": 0 }
            }
          ],
          "extraFolds": [
            {
              "enabled": true,
              "kind": "segment",
              "segMode": "points",
              "layer": "fold",
              "s1Rule": { "mode": "formula", "expr": "L - botNotchD - 0.4", "minExpr": "", "maxExpr": "" },
              "d1Rule": { "mode": "formula", "expr": "botNotchD", "minExpr": "", "maxExpr": "" },
              "s2Rule": { "mode": "formula", "expr": "botDiagS", "minExpr": "", "maxExpr": "" },
              "d2Rule": { "mode": "formula", "expr": "hSide", "minExpr": "", "maxExpr": "" },
              "bulgeRule": { "mode": "fixed", "value": 0 }
            }
          ]
        }
      },
      "children": {
        "top": {
          "id": "roof_back",
          "enabled": true,
          "name": "ATAP BELAKANG",
          "shape": "rect",
          "depthRule": { "mode": "formula", "expr": "roofH", "minExpr": "", "maxExpr": "" },
          "attachMode": "inset",
          "insetStartRule": { "mode": "formula", "expr": "2 * board", "minExpr": "", "maxExpr": "" },
          "insetEndRule": { "mode": "formula", "expr": "2 * board", "minExpr": "", "maxExpr": "" },
          "edges": {
            "left": { "type": "none" },
            "outer": { "type": "none" },
            "right": { "type": "none" }
          },
          "children": {
            "outer": {
              "id": "hdl_back",
              "enabled": true,
              "name": "HANDLE BELAKANG",
              "shape": "rect",
              "depthRule": { "mode": "formula", "expr": "handleE", "minExpr": "", "maxExpr": "" },
              "attachMode": "inset",
              "insetStartRule": { "mode": "fixed", "value": 0 },
              "insetEndRule": { "mode": "fixed", "value": 0 },
              "edges": {
                "left": { "type": "none" },
                "outer": {
                  "type": "custom",
                  "hasCrease": false,
                  "mirror": true,
                  "startInset": { "mode": "fixed", "value": 0 },
                  "endInset": { "mode": "fixed", "value": 0 },
                  "segments": [
                    {
                      "kind": "dir",
                      "dir": "out",
                      "length": { "mode": "formula", "expr": "handleR", "minExpr": "", "maxExpr": "" },
                      "radius": { "mode": "formula", "expr": "handleR", "minExpr": "", "maxExpr": "" }
                    },
                    {
                      "kind": "dir",
                      "dir": "forward",
                      "length": { "mode": "formula", "expr": "2 * handleR", "minExpr": "", "maxExpr": "" },
                      "radius": { "mode": "formula", "expr": "handleR", "minExpr": "", "maxExpr": "" }
                    },
                    {
                      "kind": "dir",
                      "dir": "in",
                      "length": { "mode": "formula", "expr": "handleR", "minExpr": "", "maxExpr": "" },
                      "radius": { "mode": "formula", "expr": "board", "minExpr": "", "maxExpr": "" }
                    },
                    {
                      "kind": "angle",
                      "angleRef": "normal",
                      "driveBy": "out",
                      "dirOut": "out",
                      "dirAlong": "forward",
                      "angle": { "mode": "formula", "expr": "handleTheta", "minExpr": "", "maxExpr": "" },
                      "span": { "mode": "formula", "expr": "handleA", "minExpr": "", "maxExpr": "" },
                      "radius": { "mode": "fixed", "value": 0 }
                    }
                  ],
                  "extraFolds": []
                },
                "right": { "type": "none" }
              },
              "children": {}
            }
          }
        }
      }
    },
    {
      "id": "p4",
      "name": "SAMPING KANAN",
      "shape": "rect",
      "wRule": {
        "mode": "formula",
        "expr": "W - 0.5",
        "minExpr": "15",
        "maxExpr": ""
      },
      "topInsetRule": { "mode": "fixed", "value": 0 },
      "bottomInsetRule": { "mode": "fixed", "value": 0 },
      "edges": {
        "top": {
          "type": "custom",
          "hasCrease": true,
          "mirror": true,
          "startInset": { "mode": "fixed", "value": 0.75 },
          "endInset": { "mode": "fixed", "value": 0.75 },
          "segments": [
            {
              "kind": "anchor",
              "anchorRef": "center",
              "offsetS": { "mode": "fixed", "value": 0 },
              "targetD": { "mode": "formula", "expr": "gableSharpH", "minExpr": "", "maxExpr": "" },
              "radius": { "mode": "formula", "expr": "gableR", "minExpr": "", "maxExpr": "" }
            }
          ],
          "extraFolds": []
        },
        "bottom": {
          "type": "custom",
          "hasCrease": true,
          "mirror": false,
          "startInset": { "mode": "fixed", "value": 0.4 },
          "endInset": { "mode": "fixed", "value": 0 },
          "segments": [
            {
              "kind": "angle",
              "angleRef": "normal",
              "driveBy": "out",
              "dirOut": "out",
              "dirAlong": "forward",
              "angle": { "mode": "fixed", "value": 20 },
              "span": { "mode": "formula", "expr": "hSide", "minExpr": "", "maxExpr": "" },
              "radius": { "mode": "fixed", "value": 0 }
            },
            {
              "kind": "anchor",
              "anchorRef": "center",
              "offsetS": { "mode": "fixed", "value": 0 },
              "targetD": { "mode": "formula", "expr": "hSide", "minExpr": "", "maxExpr": "" },
              "radius": { "mode": "fixed", "value": 0 }
            }
          ],
          "extraFolds": []
        },
        "right": { "type": "none" }
      },
      "children": {}
    }
  ],
  "panelFolds": {},
  "cutouts": [
    {
      "id": "cut_hdl_front",
      "name": "Lubang Handle Depan",
      "panelId": "hdl_front",
      "shape": "stadium",
      "layer": "cut",
      "anchorX": "center",
      "offsetXRule": { "mode": "fixed", "value": 0 },
      "anchorY": "bottom",
      "offsetYRule": { "mode": "formula", "expr": "-capFromCrease", "minExpr": "", "maxExpr": "" },
      "wRule": { "mode": "formula", "expr": "capL", "minExpr": "", "maxExpr": "" },
      "hRule": { "mode": "formula", "expr": "capH", "minExpr": "", "maxExpr": "" }
    },
    {
      "id": "fold_hdl_back_top",
      "name": "Lipatan Lidah Handle Belakang",
      "panelId": "hdl_back",
      "shape": "line",
      "layer": "fold",
      "anchorX": "center",
      "offsetXRule": { "mode": "formula", "expr": "-capHalfFlat", "minExpr": "", "maxExpr": "" },
      "anchorY": "bottom",
      "offsetYRule": { "mode": "formula", "expr": "-(capFromCrease + capR)", "minExpr": "", "maxExpr": "" },
      "lineMode": "delta",
      "dxRule": { "mode": "formula", "expr": "capFlat", "minExpr": "", "maxExpr": "" },
      "dyRule": { "mode": "fixed", "value": 0 },
      "bulgeRule": { "mode": "fixed", "value": 0 }
    },
    {
      "id": "cut_hdl_back_right",
      "name": "Potong Lengkung Kanan Handle Belakang",
      "panelId": "hdl_back",
      "shape": "line",
      "layer": "cut",
      "anchorX": "center",
      "offsetXRule": { "mode": "formula", "expr": "capHalfFlat", "minExpr": "", "maxExpr": "" },
      "anchorY": "bottom",
      "offsetYRule": { "mode": "formula", "expr": "-(capFromCrease + capR)", "minExpr": "", "maxExpr": "" },
      "lineMode": "delta",
      "dxRule": { "mode": "fixed", "value": 0 },
      "dyRule": { "mode": "formula", "expr": "capH", "minExpr": "", "maxExpr": "" },
      "bulgeRule": { "mode": "formula", "expr": "-capR", "minExpr": "", "maxExpr": "" }
    },
    {
      "id": "cut_hdl_back_bot",
      "name": "Potong Bawah Handle Belakang",
      "panelId": "hdl_back",
      "shape": "line",
      "layer": "cut",
      "anchorX": "center",
      "offsetXRule": { "mode": "formula", "expr": "capHalfFlat", "minExpr": "", "maxExpr": "" },
      "anchorY": "bottom",
      "offsetYRule": { "mode": "formula", "expr": "-(capFromCrease - capR)", "minExpr": "", "maxExpr": "" },
      "lineMode": "delta",
      "dxRule": { "mode": "formula", "expr": "-capFlat", "minExpr": "", "maxExpr": "" },
      "dyRule": { "mode": "fixed", "value": 0 },
      "bulgeRule": { "mode": "fixed", "value": 0 }
    },
    {
      "id": "cut_hdl_back_left",
      "name": "Potong Lengkung Kiri Handle Belakang",
      "panelId": "hdl_back",
      "shape": "line",
      "layer": "cut",
      "anchorX": "center",
      "offsetXRule": { "mode": "formula", "expr": "-capHalfFlat", "minExpr": "", "maxExpr": "" },
      "anchorY": "bottom",
      "offsetYRule": { "mode": "formula", "expr": "-(capFromCrease - capR)", "minExpr": "", "maxExpr": "" },
      "lineMode": "delta",
      "dxRule": { "mode": "fixed", "value": 0 },
      "dyRule": { "mode": "formula", "expr": "-capH", "minExpr": "", "maxExpr": "" },
      "bulgeRule": { "mode": "formula", "expr": "-capR", "minExpr": "", "maxExpr": "" }
    },
    {
      "id": "cut_slot_left",
      "name": "Slot Pengunci Kiri",
      "panelId": "p2",
      "shape": "stadium",
      "layer": "cut",
      "anchorX": "center",
      "offsetXRule": { "mode": "fixed", "value": 0 },
      "anchorY": "top",
      "offsetYRule": { "mode": "formula", "expr": "-0.5 * slotLen", "minExpr": "", "maxExpr": "" },
      "wRule": { "mode": "formula", "expr": "slotW", "minExpr": "", "maxExpr": "" },
      "hRule": { "mode": "formula", "expr": "slotLen", "minExpr": "", "maxExpr": "" }
    },
    {
      "id": "cut_slot_right",
      "name": "Slot Pengunci Kanan",
      "panelId": "p4",
      "shape": "stadium",
      "layer": "cut",
      "anchorX": "center",
      "offsetXRule": { "mode": "fixed", "value": 0 },
      "anchorY": "top",
      "offsetYRule": { "mode": "formula", "expr": "-0.5 * slotLen", "minExpr": "", "maxExpr": "" },
      "wRule": { "mode": "formula", "expr": "slotW", "minExpr": "", "maxExpr": "" },
      "hRule": { "mode": "formula", "expr": "slotLen", "minExpr": "", "maxExpr": "" }
    }
  ],
  "constraints": [
    {
      "type": "ratio",
      "num": "L",
      "den": "W",
      "min": 0.8,
      "max": 4.0,
      "severity": "warn",
      "message": "Proporsi gable auto-lock paling ideal jika Length (L) >= Width (W)."
    }
  ],
  "stressCases": [
    {
      "id": "default",
      "label": "Standar (180x120x80)",
      "values": { "L": 180, "W": 120, "H": 80, "board": 0.42 }
    },
    {
      "id": "tall",
      "label": "Tinggi (180x120x150)",
      "values": { "L": 180, "W": 120, "H": 150, "board": 0.42 }
    },
    {
      "id": "wide",
      "label": "Lebar (180x180x80)",
      "values": { "L": 180, "W": 180, "H": 80, "board": 0.42 }
    },
    {
      "id": "long",
      "label": "Panjang (260x120x80)",
      "values": { "L": 260, "W": 120, "H": 80, "board": 0.42 }
    },
    {
      "id": "small",
      "label": "Kecil (70x60x35)",
      "values": { "L": 70, "W": 60, "H": 35, "board": 0.42 }
    },
    {
      "id": "large",
      "label": "Besar (300x220x200)",
      "values": { "L": 300, "W": 220, "H": 200, "board": 0.42 }
    },
    {
      "id": "large_thick",
      "label": "Besar Tebal 0.55mm (300x220x200)",
      "values": { "L": 300, "W": 220, "H": 200, "board": 0.55 }
    }
  ]
};

export default createDescriptor({
  id: STUDIO_BLUEPRINT.id,
  label: STUDIO_BLUEPRINT.label,
  labelId: STUDIO_BLUEPRINT.labelId,
  role: STUDIO_BLUEPRINT.role,
  roleId: STUDIO_BLUEPRINT.roleId,
  keywords: STUDIO_BLUEPRINT.keywords,
  icon: STUDIO_BLUEPRINT.icon,
  params: STUDIO_BLUEPRINT.params,
  features: STUDIO_BLUEPRINT.features,
  constraints: STUDIO_BLUEPRINT.constraints,
  blueprint: STUDIO_BLUEPRINT,
  bleedMode: STUDIO_BLUEPRINT.bleedMode,
  sizeLabel: v => `${v.L} Ã— ${v.W} Ã— ${v.H} mm`,
  geometry(v) {
    return evaluateBlueprint(STUDIO_BLUEPRINT, v);
  }
});
