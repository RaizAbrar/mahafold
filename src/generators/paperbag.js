/**
 * Paper Bag (paperbag) â€” Packaging Dieline Descriptor
 * MAHAFOLD — Parametric Blueprint Template
 * Topology: Strip / Tubular Carton
 */

import { createDescriptor } from '../primitives.js';
import { evaluateBlueprint } from '../studio/blueprint.js';

export const STUDIO_BLUEPRINT = {
  "schemaVersion": 1,
  "id": "paperbag",
  "label": "Paper Bag",
  "keywords": "paper bag shopping sack carrier pouch",
  "bleedMode": "bbox",
  "icon": "<svg xmlns=\"http://www.w3.org/2000/svg\" id=\"Layer_2\" data-name=\"Layer 2\" viewBox=\"0 0 296 402.24\" class=\"bt-icon\" aria-hidden=\"true\" fill=\"none\"><g id=\"Layer_1-2\" data-name=\"Layer 1\"><g><line x1=\"4\" y1=\"76\" x2=\"76\" y2=\"4\" fill=\"none\" stroke=\"currentColor\" stroke-linecap=\"round\" stroke-linejoin=\"round\" stroke-width=\"8\"/><line x1=\"76\" y1=\"4\" x2=\"292\" y2=\"31\" fill=\"none\" stroke=\"currentColor\" stroke-linecap=\"round\" stroke-linejoin=\"round\" stroke-width=\"8\"/><line x1=\"4\" y1=\"76\" x2=\"220\" y2=\"103\" fill=\"none\" stroke=\"currentColor\" stroke-linecap=\"round\" stroke-linejoin=\"round\" stroke-width=\"8\"/><line x1=\"220\" y1=\"103\" x2=\"292\" y2=\"31\" fill=\"none\" stroke=\"currentColor\" stroke-linecap=\"round\" stroke-linejoin=\"round\" stroke-width=\"8\"/><line x1=\"220\" y1=\"398.24\" x2=\"292\" y2=\"326.24\" fill=\"none\" stroke=\"currentColor\" stroke-linecap=\"round\" stroke-linejoin=\"round\" stroke-width=\"8\"/><line x1=\"4\" y1=\"74.24\" x2=\"4\" y2=\"371.24\" fill=\"none\" stroke=\"currentColor\" stroke-linecap=\"round\" stroke-linejoin=\"round\" stroke-width=\"8\"/><line x1=\"220\" y1=\"101.24\" x2=\"220\" y2=\"398.24\" fill=\"none\" stroke=\"currentColor\" stroke-linecap=\"round\" stroke-linejoin=\"round\" stroke-width=\"8\"/><line x1=\"292\" y1=\"29.24\" x2=\"292\" y2=\"326.24\" fill=\"none\" stroke=\"currentColor\" stroke-linecap=\"round\" stroke-linejoin=\"round\" stroke-width=\"8\"/><line x1=\"4\" y1=\"371.24\" x2=\"220\" y2=\"398.24\" fill=\"none\" stroke=\"currentColor\" stroke-linecap=\"round\" stroke-linejoin=\"round\" stroke-width=\"8\"/><line x1=\"76\" y1=\"4\" x2=\"76\" y2=\"85.183\" fill=\"none\" stroke=\"currentColor\" stroke-linecap=\"round\" stroke-linejoin=\"round\" stroke-width=\"8\"/><line x1=\"260.167\" y1=\"62.833\" x2=\"260.167\" y2=\"357.948\" fill=\"none\" stroke=\"currentColor\" stroke-dasharray=\"5 8\" stroke-linecap=\"round\" stroke-linejoin=\"round\" stroke-width=\"8\"/><line x1=\"220\" y1=\"398.24\" x2=\"260.167\" y2=\"265.205\" fill=\"none\" stroke=\"currentColor\" stroke-dasharray=\"5 8\" stroke-linecap=\"round\" stroke-linejoin=\"round\" stroke-width=\"8\"/><line x1=\"292\" y1=\"326.24\" x2=\"260.167\" y2=\"265.205\" fill=\"none\" stroke=\"currentColor\" stroke-dasharray=\"5 8\" stroke-linecap=\"round\" stroke-linejoin=\"round\" stroke-width=\"8\"/></g></g></svg>",
  "params": [
    { "key": "L", "label": "Length (L)", "unit": "mm", "def": 130, "min": 10, "max": 2000, "step": 1, "type": "number" },
    { "key": "W", "label": "Width (W)", "unit": "mm", "def": 75, "min": 10, "max": 2000, "step": 1, "type": "number" },
    { "key": "H", "label": "Height (H)", "unit": "mm", "def": 175, "min": 10, "max": 2000, "step": 1, "type": "number" },
    { "key": "bleed", "label": "Bleed", "unit": "mm", "def": 3, "min": 0, "max": 20, "step": 0.5, "type": "number" }
  ],
  "features": [
    { "key": "topfold", "label": "Top Fold", "unit": "mm", "def": 40, "min": 0, "max": 200, "step": 1, "type": "number" },
    { "key": "handle", "label": "With Handle Hole", "type": "toggle", "def": false },
    { "key": "hw", "label": "Hole Width", "unit": "mm", "def": 80, "min": 20, "max": 200, "step": 1, "type": "number" },
    { "key": "hh", "label": "Hole Height", "unit": "mm", "def": 25, "min": 10, "max": 100, "step": 1, "type": "number" }
  ],
  "constraints": [
    { "type": "ratio", "num": "H", "den": "W", "min": 1.0, "max": 8.0, "severity": "error", "message": "Bag Height must be at least equal to Width for the bottom gusset fold to form." },
    { "type": "ratio", "num": "L", "den": "W", "min": 0.8, "max": 6.0, "severity": "warn", "message": "Bag front Length is usually greater than or equal to gusset Width." }
  ],
  "variables": [
    { "key": "T", "rule": "max(0, topfold)" },
    { "key": "O", "rule": "round(W * 2 / 3)" },
    { "key": "gw", "rule": 15 },
    { "key": "openW", "rule": "2 * L + 2 * W + gw" },
    { "key": "openH", "rule": "T + H + O" },
    { "key": "yA", "rule": "T + H - W / 2" },
    { "key": "yB", "rule": "T + H" },
    { "key": "glueDx", "rule": "min(O, gw)" }
  ],
  "topology": "strip",
  "stripHeightRule": "openH",
  "panels": [
    { "id": "front", "name": "FRONT", "wRule": "L", "edges": {} },
    { "id": "side1", "name": "SIDE", "wRule": "W", "edges": {} },
    { "id": "back", "name": "BACK", "wRule": "L", "edges": {} },
    { "id": "side2", "name": "SIDE", "wRule": "W", "edges": {} },
    { "id": "glue", "name": "GLUE", "wRule": "gw", "edges": {} }
  ],
  "panelFolds": {},
  "cutouts": [
    { "panelId": "front", "layer": "fold", "shape": "line", "lineMode": "delta", "anchorX": "left", "anchorY": "top", "offsetXRule": 0, "offsetYRule": "yA", "dxRule": "openW", "dyRule": 0 },
    { "panelId": "front", "layer": "fold", "shape": "line", "lineMode": "delta", "anchorX": "left", "anchorY": "top", "offsetXRule": 0, "offsetYRule": "yB", "dxRule": "openW", "dyRule": 0 },
    { "panelId": "front", "layer": "fold", "shape": "line", "lineMode": "delta", "anchorX": "left", "anchorY": "top", "offsetXRule": 0, "offsetYRule": "T", "dxRule": "openW", "dyRule": 0, "enabledWhen": "T > 0" },

    { "panelId": "side1", "layer": "fold", "shape": "line", "lineMode": "delta", "anchorX": "left", "anchorY": "top", "offsetXRule": "W / 2", "offsetYRule": 0, "dxRule": 0, "dyRule": "yA" },
    { "panelId": "side1", "layer": "fold", "shape": "line", "lineMode": "delta", "anchorX": "left", "anchorY": "top", "offsetXRule": "W / 2", "offsetYRule": "yA", "dxRule": "-W / 2", "dyRule": "W / 2" },
    { "panelId": "side1", "layer": "fold", "shape": "line", "lineMode": "delta", "anchorX": "left", "anchorY": "top", "offsetXRule": "W / 2", "offsetYRule": "yA", "dxRule": "W / 2", "dyRule": "W / 2" },

    { "panelId": "side2", "layer": "fold", "shape": "line", "lineMode": "delta", "anchorX": "left", "anchorY": "top", "offsetXRule": "W / 2", "offsetYRule": 0, "dxRule": 0, "dyRule": "yA" },
    { "panelId": "side2", "layer": "fold", "shape": "line", "lineMode": "delta", "anchorX": "left", "anchorY": "top", "offsetXRule": "W / 2", "offsetYRule": "yA", "dxRule": "-W / 2", "dyRule": "W / 2" },
    { "panelId": "side2", "layer": "fold", "shape": "line", "lineMode": "delta", "anchorX": "left", "anchorY": "top", "offsetXRule": "W / 2", "offsetYRule": "yA", "dxRule": "W / 2", "dyRule": "W / 2" },

    { "panelId": "front", "layer": "fold", "shape": "line", "lineMode": "delta", "anchorX": "left", "anchorY": "top", "offsetXRule": 0, "offsetYRule": "yB", "dxRule": "O", "dyRule": "O" },
    { "panelId": "front", "layer": "fold", "shape": "line", "lineMode": "delta", "anchorX": "left", "anchorY": "top", "offsetXRule": "L", "offsetYRule": "yB", "dxRule": "-O", "dyRule": "O" },
    { "panelId": "back", "layer": "fold", "shape": "line", "lineMode": "delta", "anchorX": "left", "anchorY": "top", "offsetXRule": 0, "offsetYRule": "yB", "dxRule": "O", "dyRule": "O" },
    { "panelId": "back", "layer": "fold", "shape": "line", "lineMode": "delta", "anchorX": "left", "anchorY": "top", "offsetXRule": "L", "offsetYRule": "yB", "dxRule": "-O", "dyRule": "O" },
    { "panelId": "glue", "layer": "fold", "shape": "line", "lineMode": "delta", "anchorX": "left", "anchorY": "top", "offsetXRule": 0, "offsetYRule": "yB", "dxRule": "glueDx", "dyRule": "glueDx" },

    { "panelId": "front", "layer": "cut", "shape": "stadium", "anchorX": "center", "anchorY": "top", "offsetXRule": 0, "offsetYRule": "T / 2", "wRule": "hw", "hRule": "hh", "enabledWhen": "handle && T > 0" },
    { "panelId": "front", "layer": "cut", "shape": "stadium", "anchorX": "center", "anchorY": "top", "offsetXRule": 0, "offsetYRule": "1.5 * T", "wRule": "hw", "hRule": "hh", "enabledWhen": "handle && T > 0" },
    { "panelId": "back", "layer": "cut", "shape": "stadium", "anchorX": "center", "anchorY": "top", "offsetXRule": 0, "offsetYRule": "T / 2", "wRule": "hw", "hRule": "hh", "enabledWhen": "handle && T > 0" },
    { "panelId": "back", "layer": "cut", "shape": "stadium", "anchorX": "center", "anchorY": "top", "offsetXRule": 0, "offsetYRule": "1.5 * T", "wRule": "hw", "hRule": "hh", "enabledWhen": "handle && T > 0" }
  ]
};

export default createDescriptor({
  id: 'paperbag',
  label: 'Paper Bag',
  keywords: 'paper bag shopping sack carrier pouch',
  icon: STUDIO_BLUEPRINT.icon,
  params: STUDIO_BLUEPRINT.params,
  features: STUDIO_BLUEPRINT.features,
  constraints: STUDIO_BLUEPRINT.constraints,
  blueprint: STUDIO_BLUEPRINT,
  bleedMode: 'bbox',
  sizeLabel: v => `${v.L} Ã— ${v.W} Ã— ${v.H} mm`,
  geometry(v) {
    return evaluateBlueprint(STUDIO_BLUEPRINT, v);
  }
});
