/**
 * Hot Dog Tray Box (hotdogtray) â€” Packaging Dieline Descriptor
 * MAHAFOLD — Parametric Blueprint Template
 * (22 distinct sizes: L 20..500, W 20..300, H 20..120 mm, both A and U latch-notch regimes).
 *
 * Topology: Tray / Cross Base (100% Handmade-Native Generator Studio Blueprint)
 *   - ALAS BAWAH (base, L x W)
 *     - BELAKANG (wall_top, trapezoid 14 deg flare, H) + corner ears on left/right
 *     - KANAN (wall_right, trapezoid 10 deg flare, H) + A/U latch notch + chevron lock slits
 *     - DEPAN (wall_bottom, trapezoid 14 deg flare, H) + corner ears on left/right
 *     - KIRI (wall_left, trapezoid 10 deg flare, H) + chevron lock slits
 */

import { createDescriptor } from '../primitives.js';
import { evaluateBlueprint } from '../studio/blueprint.js';

export const STUDIO_BLUEPRINT = {
  "schemaVersion": 1,
  "id": "hotdogtray",
  "label": "Hot Dog Tray Box",
  "labelId": "Tray Hot Dog",
  "code": "TB-HDT",
  "role": "TYPE-B",
  "roleId": "TYPE-B",
  "keywords": "hot dog tray box food boat flared wall chevron lock slit snack",
  "bleedMode": "offset",
  "boardDefault": 0.5,
  "icon": "<svg class=\"bt-icon\" viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.6\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><path d=\"M3 10l2.5 8h13L21 10\"/><path d=\"M5.5 18L4 7.5 8.5 6l1 3h5l1-3L20 7.5 18.5 18\"/><path d=\"M7 10h10\"/></svg>",
  "params": [
    {
      "key": "L",
      "label": "Length (L)",
      "unit": "mm",
      "def": 120,
      "min": 20,
      "max": 2000,
      "step": 1,
      "type": "number"
    },
    {
      "key": "W",
      "label": "Width (W)",
      "unit": "mm",
      "def": 50,
      "min": 20,
      "max": 2000,
      "step": 1,
      "type": "number"
    },
    {
      "key": "H",
      "label": "Height (H)",
      "unit": "mm",
      "def": 35,
      "min": 20,
      "max": 500,
      "step": 1,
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
  "constraints": [
    {
      "id": "hdt-h-le-w",
      "terms": { "W": 1, "H": -1 },
      "op": ">=",
      "rhs": 0,
      "severity": "error",
      "message": "Height (H) cannot exceed Width (W) (H <= W required for side-wall corner locks)."
    },
    {
      "id": "hdt-l-ge-h",
      "terms": { "L": 1, "H": -1 },
      "op": ">=",
      "rhs": 0,
      "severity": "warn",
      "message": "Length (L) should be at least Height (H) so corner ears do not crowd along the front/back walls."
    }
  ],
  "stressCases": [
    { "id": "default", "label": "Default (120 x 50 x 35 mm)", "values": { "L": 120, "W": 50, "H": 35 } },
    { "id": "min", "label": "Minimum (20 x 20 x 20 mm)", "values": { "L": 20, "W": 20, "H": 20 } },
    { "id": "u_notch", "label": "U-Notch (120 x 150 x 35 mm)", "values": { "L": 120, "W": 150, "H": 35 } },
    { "id": "u_notch_wide", "label": "U-Notch Wide (120 x 250 x 35 mm)", "values": { "L": 120, "W": 250, "H": 35 } },
    { "id": "square_deep", "label": "Square Deep (120 x 100 x 100 mm)", "values": { "L": 120, "W": 100, "H": 100 } },
    { "id": "large", "label": "Large (300 x 150 x 80 mm)", "values": { "L": 300, "W": 150, "H": 80 } },
    { "id": "long", "label": "Long (500 x 50 x 35 mm)", "values": { "L": 500, "W": 50, "H": 35 } },
    { "id": "max_tested", "label": "Max Tested (120 x 300 x 120 mm)", "values": { "L": 120, "W": 300, "H": 120 } }
  ],
  "variables": [
    {
      "key": "flareS",
      "label": "Flare Dinding Samping (10 deg)",
      "rule": { "mode": "formula", "expr": "H * tand(10)", "minExpr": "1", "maxExpr": "" }
    },
    {
      "key": "dS",
      "label": "Panjang Celah Sudut Samping",
      "rule": { "mode": "formula", "expr": "min(floor(0.6 * W), floor(8 * H / 9))", "minExpr": "6", "maxExpr": "" }
    },
    {
      "key": "earR",
      "label": "Radius Ujung Telinga Sudut",
      "rule": { "mode": "formula", "expr": "min(floor(2 * (0.3 * dS) + 0.5) / 2, floor(2 * (0.205 * H + 0.27) + 0.5) / 2)", "minExpr": "1", "maxExpr": "" }
    },
    {
      "key": "d12",
      "label": "Panjang Kaki Luar Telinga",
      "rule": { "mode": "formula", "expr": "floor(2 * (0.372 * H - 0.206 * dS - 0.42) + 0.5) / 2", "minExpr": "0.5", "maxExpr": "" }
    },
    {
      "key": "d34",
      "label": "Panjang Kaki Dalam Telinga",
      "rule": { "mode": "formula", "expr": "floor(2 * (0.182 * H - 0.104 * dS) + 0.5) / 2", "minExpr": "0.5", "maxExpr": "" }
    },
    {
      "key": "chevR",
      "label": "Radius Puncak Celah Pengunci",
      "rule": { "mode": "formula", "expr": "floor(earR / 4 + 0.5)", "minExpr": "0.5", "maxExpr": "" }
    },
    {
      "key": "chevBase",
      "label": "Jarak Pangkal Celah Pengunci",
      "rule": { "mode": "formula", "expr": "dS - 2 * earR", "minExpr": "1", "maxExpr": "" }
    },
    {
      "key": "chevBulge",
      "label": "Lengkungan Busur Puncak Chevron",
      "rule": { "mode": "formula", "expr": "-chevR * (1 - cosd(45))", "minExpr": "", "maxExpr": "" }
    },
    {
      "key": "notchD",
      "label": "Kedalaman Coakan Dinding Kanan",
      "rule": { "mode": "formula", "expr": "ceil(0.35 * H)", "minExpr": "2", "maxExpr": "" }
    },
    {
      "key": "rn",
      "label": "Radius / Setengah Lebar Coakan",
      "rule": { "mode": "formula", "expr": "floor(2 * (0.09 * W) + 0.5) / 2", "minExpr": "1", "maxExpr": "" }
    },
    {
      "key": "rs",
      "label": "Radius Bahu Coakan Mode A",
      "rule": { "mode": "formula", "expr": "floor((notchD - rn) / 3 + 0.5)", "minExpr": "0", "maxExpr": "" }
    },
    {
      "key": "notchMid",
      "label": "Titik Tengah Sisi Lurus Coakan",
      "rule": { "mode": "formula", "expr": "rs + 0.5 * max(0, notchD - rs - rn)", "minExpr": "0", "maxExpr": "" }
    }
  ],
  "topology": "tray",
  "base": {
    "shape": "rect",
    "name": "ALAS BAWAH",
    "wRule": { "mode": "formula", "expr": "L", "minExpr": "", "maxExpr": "" },
    "hRule": { "mode": "formula", "expr": "W", "minExpr": "", "maxExpr": "" },
    "edges": {}
  },
  "walls": {
    "top": {
      "enabled": true,
      "name": "BELAKANG",
      "shape": "trapezoid",
      "taperMode": "angles",
      "depthRule": { "mode": "formula", "expr": "H", "minExpr": "", "maxExpr": "" },
      "insetStartRule": { "mode": "fixed", "value": 0 },
      "insetEndRule": { "mode": "fixed", "value": 0 },
      "angleLeftRule": { "mode": "fixed", "value": 14 },
      "angleRightRule": { "mode": "fixed", "value": 14 },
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
              "driveBy": "length",
              "dirOut": "out",
              "dirAlong": "forward",
              "angle": { "mode": "fixed", "value": 24 },
              "length": { "mode": "formula", "expr": "dS", "minExpr": "", "maxExpr": "" },
              "radius": { "mode": "fixed", "value": 0 }
            },
            {
              "kind": "angle",
              "angleRef": "crease",
              "driveBy": "length",
              "dirOut": "in",
              "dirAlong": "forward",
              "angle": { "mode": "fixed", "value": 5 },
              "length": { "mode": "formula", "expr": "d12 + earR", "minExpr": "", "maxExpr": "" },
              "radius": { "mode": "formula", "expr": "earR", "minExpr": "", "maxExpr": "" }
            },
            {
              "kind": "angle",
              "angleRef": "normal",
              "driveBy": "length",
              "dirOut": "in",
              "dirAlong": "back",
              "angle": { "mode": "fixed", "value": 5 },
              "length": { "mode": "formula", "expr": "2 * earR", "minExpr": "", "maxExpr": "" },
              "radius": { "mode": "formula", "expr": "earR", "minExpr": "", "maxExpr": "" }
            },
            {
              "kind": "angle",
              "angleRef": "crease",
              "driveBy": "length",
              "dirOut": "out",
              "dirAlong": "back",
              "angle": { "mode": "fixed", "value": 5 },
              "length": { "mode": "formula", "expr": "d34 + earR", "minExpr": "", "maxExpr": "" },
              "radius": { "mode": "fixed", "value": 0 }
            }
          ]
        },
        "outer": {
          "type": "none"
        },
        "right": {
          "type": "custom",
          "hasCrease": true,
          "mirror": false,
          "startInset": { "mode": "fixed", "value": 0 },
          "endInset": { "mode": "fixed", "value": 0 },
          "segments": [
            {
              "kind": "anchor",
              "anchorRef": "end",
              "offsetS": { "mode": "formula", "expr": "-(dS * sind(24) + (d12 - d34) * cosd(5) - 2 * earR * sind(5))", "minExpr": "", "maxExpr": "" },
              "targetD": { "mode": "formula", "expr": "dS * cosd(24) - (d12 - d34) * sind(5) - 2 * earR * cosd(5)", "minExpr": "", "maxExpr": "" },
              "radius": { "mode": "fixed", "value": 0 }
            },
            {
              "kind": "angle",
              "angleRef": "crease",
              "driveBy": "length",
              "dirOut": "in",
              "dirAlong": "back",
              "angle": { "mode": "fixed", "value": 5 },
              "length": { "mode": "formula", "expr": "d34 + earR", "minExpr": "", "maxExpr": "" },
              "radius": { "mode": "formula", "expr": "earR", "minExpr": "", "maxExpr": "" }
            },
            {
              "kind": "angle",
              "angleRef": "normal",
              "driveBy": "length",
              "dirOut": "out",
              "dirAlong": "back",
              "angle": { "mode": "fixed", "value": 5 },
              "length": { "mode": "formula", "expr": "2 * earR", "minExpr": "", "maxExpr": "" },
              "radius": { "mode": "formula", "expr": "earR", "minExpr": "", "maxExpr": "" }
            },
            {
              "kind": "angle",
              "angleRef": "crease",
              "driveBy": "length",
              "dirOut": "out",
              "dirAlong": "forward",
              "angle": { "mode": "fixed", "value": 5 },
              "length": { "mode": "formula", "expr": "d12 + earR", "minExpr": "", "maxExpr": "" },
              "radius": { "mode": "fixed", "value": 0 }
            }
          ]
        }
      }
    },
    "right": {
      "enabled": true,
      "name": "KANAN",
      "shape": "trapezoid",
      "taperMode": "angles",
      "depthRule": { "mode": "formula", "expr": "H", "minExpr": "", "maxExpr": "" },
      "insetStartRule": { "mode": "fixed", "value": 0 },
      "insetEndRule": { "mode": "fixed", "value": 0 },
      "angleLeftRule": { "mode": "fixed", "value": 10 },
      "angleRightRule": { "mode": "fixed", "value": 10 },
      "edges": {
        "left": {
          "type": "none"
        },
        "outer": {
          "type": "custom",
          "hasCrease": false,
          "mirror": true,
          "startInset": { "mode": "fixed", "value": 0 },
          "endInset": { "mode": "fixed", "value": 0 },
          "segments": [
            {
              "kind": "anchor",
              "anchorRef": "center",
              "offsetS": { "mode": "formula", "expr": "-rn", "minExpr": "", "maxExpr": "" },
              "targetD": { "mode": "fixed", "value": 0 },
              "radius": { "mode": "formula", "expr": "rs", "minExpr": "", "maxExpr": "" }
            },
            {
              "kind": "dir",
              "dir": "in",
              "length": { "mode": "formula", "expr": "notchMid", "minExpr": "", "maxExpr": "" },
              "radius": { "mode": "fixed", "value": 0 }
            },
            {
              "kind": "dir",
              "dir": "in",
              "length": { "mode": "formula", "expr": "notchD - notchMid", "minExpr": "", "maxExpr": "" },
              "radius": { "mode": "formula", "expr": "min(rn, notchD)", "minExpr": "", "maxExpr": "" }
            },
            {
              "kind": "anchor",
              "anchorRef": "center",
              "offsetS": { "mode": "fixed", "value": 0 },
              "targetD": { "mode": "formula", "expr": "-notchD", "minExpr": "", "maxExpr": "" },
              "radius": { "mode": "fixed", "value": 0 }
            }
          ],
          "extraFolds": [
            {
              "kind": "segment",
              "segMode": "angle",
              "layer": "cut",
              "mirror": true,
              "s1Rule": { "mode": "formula", "expr": "flareS + chevBase * sind(56)", "minExpr": "", "maxExpr": "" },
              "d1Rule": { "mode": "formula", "expr": "-(H - chevBase * cosd(56))", "minExpr": "", "maxExpr": "" },
              "lengthRule": { "mode": "formula", "expr": "2 * earR - chevR", "minExpr": "", "maxExpr": "" },
              "angleRule": { "mode": "fixed", "value": 124 },
              "bulgeRule": { "mode": "fixed", "value": 0 }
            },
            {
              "kind": "segment",
              "segMode": "angle",
              "layer": "cut",
              "mirror": true,
              "s1Rule": { "mode": "formula", "expr": "flareS + chevBase * sind(56) - 2 * earR * sind(34) + chevR * sind(56)", "minExpr": "", "maxExpr": "" },
              "d1Rule": { "mode": "formula", "expr": "-(H - chevBase * cosd(56) - 2 * earR * cosd(34) - chevR * cosd(56))", "minExpr": "", "maxExpr": "" },
              "lengthRule": { "mode": "formula", "expr": "2 * earR - chevR", "minExpr": "", "maxExpr": "" },
              "angleRule": { "mode": "fixed", "value": 34 },
              "bulgeRule": { "mode": "fixed", "value": 0 }
            },
            {
              "kind": "segment",
              "segMode": "angle",
              "layer": "cut",
              "mirror": false,
              "s1Rule": { "mode": "formula", "expr": "flareS + chevBase * sind(56) - (2 * earR - chevR) * sind(34)", "minExpr": "", "maxExpr": "" },
              "d1Rule": { "mode": "formula", "expr": "-(H - chevBase * cosd(56) - (2 * earR - chevR) * cosd(34))", "minExpr": "", "maxExpr": "" },
              "lengthRule": { "mode": "formula", "expr": "chevR * sqrt(2)", "minExpr": "", "maxExpr": "" },
              "angleRule": { "mode": "fixed", "value": 79 },
              "bulgeRule": { "mode": "formula", "expr": "chevBulge", "minExpr": "", "maxExpr": "" }
            },
            {
              "kind": "segment",
              "segMode": "angle",
              "layer": "cut",
              "mirror": false,
              "s1Rule": { "mode": "formula", "expr": "edgeLen - (flareS + chevBase * sind(56) - 2 * earR * sind(34) + chevR * sind(56))", "minExpr": "", "maxExpr": "" },
              "d1Rule": { "mode": "formula", "expr": "-(H - chevBase * cosd(56) - 2 * earR * cosd(34) - chevR * cosd(56))", "minExpr": "", "maxExpr": "" },
              "lengthRule": { "mode": "formula", "expr": "chevR * sqrt(2)", "minExpr": "", "maxExpr": "" },
              "angleRule": { "mode": "fixed", "value": -79 },
              "bulgeRule": { "mode": "formula", "expr": "chevBulge", "minExpr": "", "maxExpr": "" }
            }
          ]
        },
        "right": {
          "type": "none"
        }
      }
    },
    "bottom": {
      "enabled": true,
      "name": "DEPAN",
      "shape": "trapezoid",
      "taperMode": "angles",
      "depthRule": { "mode": "formula", "expr": "H", "minExpr": "", "maxExpr": "" },
      "insetStartRule": { "mode": "fixed", "value": 0 },
      "insetEndRule": { "mode": "fixed", "value": 0 },
      "angleLeftRule": { "mode": "fixed", "value": 14 },
      "angleRightRule": { "mode": "fixed", "value": 14 },
      "edges": {
        "left": {
          "type": "custom",
          "hasCrease": true,
          "mirror": false,
          "startInset": { "mode": "fixed", "value": 0 },
          "endInset": { "mode": "fixed", "value": 0 },
          "segments": [
            {
              "kind": "anchor",
              "anchorRef": "end",
              "offsetS": { "mode": "formula", "expr": "-(dS * sind(24) + (d12 - d34) * cosd(5) - 2 * earR * sind(5))", "minExpr": "", "maxExpr": "" },
              "targetD": { "mode": "formula", "expr": "dS * cosd(24) - (d12 - d34) * sind(5) - 2 * earR * cosd(5)", "minExpr": "", "maxExpr": "" },
              "radius": { "mode": "fixed", "value": 0 }
            },
            {
              "kind": "angle",
              "angleRef": "crease",
              "driveBy": "length",
              "dirOut": "in",
              "dirAlong": "back",
              "angle": { "mode": "fixed", "value": 5 },
              "length": { "mode": "formula", "expr": "d34 + earR", "minExpr": "", "maxExpr": "" },
              "radius": { "mode": "formula", "expr": "earR", "minExpr": "", "maxExpr": "" }
            },
            {
              "kind": "angle",
              "angleRef": "normal",
              "driveBy": "length",
              "dirOut": "out",
              "dirAlong": "back",
              "angle": { "mode": "fixed", "value": 5 },
              "length": { "mode": "formula", "expr": "2 * earR", "minExpr": "", "maxExpr": "" },
              "radius": { "mode": "formula", "expr": "earR", "minExpr": "", "maxExpr": "" }
            },
            {
              "kind": "angle",
              "angleRef": "crease",
              "driveBy": "length",
              "dirOut": "out",
              "dirAlong": "forward",
              "angle": { "mode": "fixed", "value": 5 },
              "length": { "mode": "formula", "expr": "d12 + earR", "minExpr": "", "maxExpr": "" },
              "radius": { "mode": "fixed", "value": 0 }
            }
          ]
        },
        "outer": {
          "type": "none"
        },
        "right": {
          "type": "custom",
          "hasCrease": true,
          "mirror": false,
          "startInset": { "mode": "fixed", "value": 0 },
          "endInset": { "mode": "fixed", "value": 0 },
          "segments": [
            {
              "kind": "angle",
              "angleRef": "normal",
              "driveBy": "length",
              "dirOut": "out",
              "dirAlong": "forward",
              "angle": { "mode": "fixed", "value": 24 },
              "length": { "mode": "formula", "expr": "dS", "minExpr": "", "maxExpr": "" },
              "radius": { "mode": "fixed", "value": 0 }
            },
            {
              "kind": "angle",
              "angleRef": "crease",
              "driveBy": "length",
              "dirOut": "in",
              "dirAlong": "forward",
              "angle": { "mode": "fixed", "value": 5 },
              "length": { "mode": "formula", "expr": "d12 + earR", "minExpr": "", "maxExpr": "" },
              "radius": { "mode": "formula", "expr": "earR", "minExpr": "", "maxExpr": "" }
            },
            {
              "kind": "angle",
              "angleRef": "normal",
              "driveBy": "length",
              "dirOut": "in",
              "dirAlong": "back",
              "angle": { "mode": "fixed", "value": 5 },
              "length": { "mode": "formula", "expr": "2 * earR", "minExpr": "", "maxExpr": "" },
              "radius": { "mode": "formula", "expr": "earR", "minExpr": "", "maxExpr": "" }
            },
            {
              "kind": "angle",
              "angleRef": "crease",
              "driveBy": "length",
              "dirOut": "out",
              "dirAlong": "back",
              "angle": { "mode": "fixed", "value": 5 },
              "length": { "mode": "formula", "expr": "d34 + earR", "minExpr": "", "maxExpr": "" },
              "radius": { "mode": "fixed", "value": 0 }
            }
          ]
        }
      }
    },
    "left": {
      "enabled": true,
      "name": "KIRI",
      "shape": "trapezoid",
      "taperMode": "angles",
      "depthRule": { "mode": "formula", "expr": "H", "minExpr": "", "maxExpr": "" },
      "insetStartRule": { "mode": "fixed", "value": 0 },
      "insetEndRule": { "mode": "fixed", "value": 0 },
      "angleLeftRule": { "mode": "fixed", "value": 10 },
      "angleRightRule": { "mode": "fixed", "value": 10 },
      "edges": {
        "left": {
          "type": "none"
        },
        "outer": {
          "type": "custom",
          "hasCrease": false,
          "mirror": true,
          "startInset": { "mode": "fixed", "value": 0 },
          "endInset": { "mode": "fixed", "value": 0 },
          "segments": [],
          "extraFolds": [
            {
              "kind": "segment",
              "segMode": "angle",
              "layer": "cut",
              "mirror": true,
              "s1Rule": { "mode": "formula", "expr": "flareS + chevBase * sind(56)", "minExpr": "", "maxExpr": "" },
              "d1Rule": { "mode": "formula", "expr": "-(H - chevBase * cosd(56))", "minExpr": "", "maxExpr": "" },
              "lengthRule": { "mode": "formula", "expr": "2 * earR - chevR", "minExpr": "", "maxExpr": "" },
              "angleRule": { "mode": "fixed", "value": 124 },
              "bulgeRule": { "mode": "fixed", "value": 0 }
            },
            {
              "kind": "segment",
              "segMode": "angle",
              "layer": "cut",
              "mirror": true,
              "s1Rule": { "mode": "formula", "expr": "flareS + chevBase * sind(56) - 2 * earR * sind(34) + chevR * sind(56)", "minExpr": "", "maxExpr": "" },
              "d1Rule": { "mode": "formula", "expr": "-(H - chevBase * cosd(56) - 2 * earR * cosd(34) - chevR * cosd(56))", "minExpr": "", "maxExpr": "" },
              "lengthRule": { "mode": "formula", "expr": "2 * earR - chevR", "minExpr": "", "maxExpr": "" },
              "angleRule": { "mode": "fixed", "value": 34 },
              "bulgeRule": { "mode": "fixed", "value": 0 }
            },
            {
              "kind": "segment",
              "segMode": "angle",
              "layer": "cut",
              "mirror": false,
              "s1Rule": { "mode": "formula", "expr": "flareS + chevBase * sind(56) - (2 * earR - chevR) * sind(34)", "minExpr": "", "maxExpr": "" },
              "d1Rule": { "mode": "formula", "expr": "-(H - chevBase * cosd(56) - (2 * earR - chevR) * cosd(34))", "minExpr": "", "maxExpr": "" },
              "lengthRule": { "mode": "formula", "expr": "chevR * sqrt(2)", "minExpr": "", "maxExpr": "" },
              "angleRule": { "mode": "fixed", "value": 79 },
              "bulgeRule": { "mode": "formula", "expr": "chevBulge", "minExpr": "", "maxExpr": "" }
            },
            {
              "kind": "segment",
              "segMode": "angle",
              "layer": "cut",
              "mirror": false,
              "s1Rule": { "mode": "formula", "expr": "edgeLen - (flareS + chevBase * sind(56) - 2 * earR * sind(34) + chevR * sind(56))", "minExpr": "", "maxExpr": "" },
              "d1Rule": { "mode": "formula", "expr": "-(H - chevBase * cosd(56) - 2 * earR * cosd(34) - chevR * cosd(56))", "minExpr": "", "maxExpr": "" },
              "lengthRule": { "mode": "formula", "expr": "chevR * sqrt(2)", "minExpr": "", "maxExpr": "" },
              "angleRule": { "mode": "fixed", "value": -79 },
              "bulgeRule": { "mode": "formula", "expr": "chevBulge", "minExpr": "", "maxExpr": "" }
            }
          ]
        },
        "right": {
          "type": "none"
        }
      }
    }
  },
  "panelFolds": {
    "seam:base:wall_top": {
      "enabled": true,
      "mode": "fold",
      "offsetRule": { "mode": "fixed", "value": 0 },
      "startInsetRule": { "mode": "fixed", "value": 0 },
      "endInsetRule": { "mode": "fixed", "value": 0 },
      "bulgeRule": { "mode": "fixed", "value": 0 }
    },
    "seam:base:wall_right": {
      "enabled": true,
      "mode": "fold",
      "offsetRule": { "mode": "fixed", "value": 0 },
      "startInsetRule": { "mode": "fixed", "value": 0 },
      "endInsetRule": { "mode": "fixed", "value": 0 },
      "bulgeRule": { "mode": "fixed", "value": 0 }
    },
    "seam:base:wall_bottom": {
      "enabled": true,
      "mode": "fold",
      "offsetRule": { "mode": "fixed", "value": 0 },
      "startInsetRule": { "mode": "fixed", "value": 0 },
      "endInsetRule": { "mode": "fixed", "value": 0 },
      "bulgeRule": { "mode": "fixed", "value": 0 }
    },
    "seam:base:wall_left": {
      "enabled": true,
      "mode": "fold",
      "offsetRule": { "mode": "fixed", "value": 0 },
      "startInsetRule": { "mode": "fixed", "value": 0 },
      "endInsetRule": { "mode": "fixed", "value": 0 },
      "bulgeRule": { "mode": "fixed", "value": 0 }
    }
  },
  "cutouts": []
};

export default createDescriptor({
  id: 'hotdogtray',
  label: 'Hot Dog Tray Box',
  labelId: 'Tray Hot Dog',
  role: 'TYPE-B',
  roleId: 'TYPE-B',
  keywords: 'hot dog tray box food boat flared wall chevron lock slit snack',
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
