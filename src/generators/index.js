import { curType, isHandleActive } from '../state.js';
import { getVal } from '../ui.js';
import { getBox } from '../registry.js';
import { renderDescriptor } from '../render.js';

export function regen() {
  const desc = getBox(curType);
  if (!desc) {
    console.error(`Box type '${curType}' not found in registry.`);
    return;
  }

  const v = {
    L: getVal('inp-L', 120),
    W: getVal('inp-W', 150),
    H: getVal('inp-H', 60),
    rim: getVal('inp-rim', 7),
    bleed: getVal('inp-bleed', 3),
    topfold: getVal('inp-topfold', 40),
    handle: isHandleActive,
    hw: getVal('inp-hw', 80),
    hh: getVal('inp-hh', 25)
  };

  if (Array.isArray(desc.params)) {
    for (const p of desc.params) {
      if (!p?.key || Object.hasOwn(v, p.key)) continue;
      const defVal = Number.isFinite(Number(p.def)) ? Number(p.def) : 0;
      v[p.key] = getVal(`inp-${p.key}`, defVal);
    }
  }

  renderDescriptor(desc, v);
}