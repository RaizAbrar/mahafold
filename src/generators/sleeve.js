/**
 * Sleeve Bag (sleeve) â€” Packaging Dieline Descriptor
 * MAHAFOLD — Parametric Blueprint Template
 * Topology: Strip / Tubular Carton
 */

import { createDescriptor } from '../primitives.js';
import { evaluateBlueprint } from '../studio/blueprint.js';

export const STUDIO_BLUEPRINT = {
  "schemaVersion": 1,
  "id": "sleeve",
  "label": "Sleeve Bag",
  "keywords": "sleeve band slipcase wrap cover",
  "bleedMode": "offset",
  "icon": "<svg xmlns=\"http://www.w3.org/2000/svg\" id=\"Layer_2\" data-name=\"Layer 2\" viewBox=\"0 0 301.66 301.66\" class=\"bt-icon\" aria-hidden=\"true\" fill=\"none\"><g id=\"Layer_1-2\" data-name=\"Layer 1\"><g><rect x=\"47.006\" y=\"47.006\" width=\"207.649\" height=\"207.649\" transform=\"translate(150.83 -62.476) rotate(45)\" fill=\"none\" stroke=\"currentColor\" stroke-linecap=\"round\" stroke-linejoin=\"round\" stroke-width=\"8\"/><path d=\"M40.675,114.155s66.267-5.383,86.772,31.898,26.563,58.485,26.563,58.485l143.65-53.709S145.495,83.83,40.675,114.155Z\" fill=\"none\" stroke=\"currentColor\" stroke-linecap=\"round\" stroke-linejoin=\"round\" stroke-width=\"8\"/></g></g></svg>",
  "params": [
    { "key": "L", "label": "Length (L)", "unit": "mm", "def": 125, "min": 10, "max": 2000, "step": 1, "type": "number" },
    { "key": "W", "label": "Width (W)", "unit": "mm", "def": 125, "min": 10, "max": 2000, "step": 1, "type": "number" },
    { "key": "bleed", "label": "Bleed", "unit": "mm", "def": 3, "min": 0, "max": 20, "step": 0.5, "type": "number" }
  ],
  "features": [],
  "constraints": [],
  "variables": [
    { "key": "gw", "rule": { "mode": "fixed", "value": 15 } },
    { "key": "flapCutIn", "rule": { "mode": "fixed", "value": 5 } }
  ],
  "topology": "strip",
  "stripHeightRule": { "mode": "formula", "expr": "W", "minExpr": "", "maxExpr": "" },
  "panels": [
    {
      "id": "front",
      "name": "FRONT",
      "wRule": "L",
      "edges": {}
    },
    {
      "id": "back",
      "name": "BACK",
      "wRule": "L",
      "edges": {
        "bottom": {
          "type": "custom",
          "mirror": true,
          "hasCrease": true,
          "segments": [
            { "kind": "delta", "ds": "flapCutIn", "dd": "gw" }
          ]
        }
      }
    }
  ],
  "panelFolds": {},
  "cutouts": []
};

export default createDescriptor({
  id: 'sleeve',
  label: 'Sleeve Bag',
  keywords: 'sleeve band slipcase wrap cover',
  icon: STUDIO_BLUEPRINT.icon,
  params: STUDIO_BLUEPRINT.params,
  features: STUDIO_BLUEPRINT.features,
  constraints: STUDIO_BLUEPRINT.constraints,
  blueprint: STUDIO_BLUEPRINT,
  bleedMode: 'offset',
  sizeLabel: v => `${v.L} Ã— ${v.W} mm`,
  geometry(v) {
    return evaluateBlueprint(STUDIO_BLUEPRINT, v);
  }
});
