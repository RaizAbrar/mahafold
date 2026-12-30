/**
 * Unified Registry of 3D Fold Rigs (Legacy Hand-Crafted + Stage 1 Blueprint Auto-Rig)
 */

import {
  buildSleeveRig,
  buildRteRig,
  buildMailerRig,
  buildTrayDoubleWallRig,
  buildTrayHollowWallRig
} from './rigs-phase1.js';

import {
  buildTtslbRig,
  buildTtalbRig,
  buildGableRig,
  buildPaperBagRig
} from './rigs-phase2.js';

import { getBox } from '../registry.js';
import { buildBlueprintRig } from './blueprint-rig.js';
import { getFold3DConfig } from './fold3d-store.js';

export const RIG_BUILDERS = {
  // Core Cartons & Trays
  sleeve: buildSleeveRig,
  rtebox: buildRteRig,
  mailerbox: buildMailerRig,
  traydoublewall: buildTrayDoubleWallRig,
  trayhollowwall: buildTrayHollowWallRig,

  // Gable, Snap/Auto-Lock Bottom, & Paper Bag Models
  ttslbbox: buildTtslbRig,
  ttalbbox: buildTtalbRig,
  gableslb: (v, c) => buildGableRig(v, true, c),
  paperbag: buildPaperBagRig
};

export function hasLegacy3DRig(boxId) {
  return Boolean(boxId && Object.prototype.hasOwnProperty.call(RIG_BUILDERS, boxId));
}

export function get3DRigInfo(boxId) {
  const hasLegacy = hasLegacy3DRig(boxId);
  const desc = boxId ? getBox(boxId) : null;
  const hasBlueprint = Boolean(desc && desc.blueprint);
  const serverCfgRaw = (desc?.fold3d && typeof desc.fold3d === 'object')
    ? desc.fold3d
    : (desc?.blueprint?.fold3d && typeof desc.blueprint.fold3d === 'object' ? desc.blueprint.fold3d : null);
  const localCfg = boxId ? getFold3DConfig(boxId) : null;
  const effectiveCfg = (serverCfgRaw || localCfg)
    ? {
        ...(serverCfgRaw || {}),
        ...(localCfg || {}),
        overrides: {
          ...(serverCfgRaw?.overrides || {}),
          ...(localCfg?.overrides || {})
        }
      }
    : null;
  const hasConfigData = (cfg) => Boolean(
    cfg && (
      cfg.rootPanelId ||
      cfg.orientation ||
      (cfg.overrides && Object.keys(cfg.overrides).length > 0)
    )
  );
  const hasServerOverrides = hasConfigData(serverCfgRaw);
  const hasLocalOverrides = hasConfigData(localCfg);

  let rigMode = 'none';
  if (hasLegacy && hasBlueprint) {
    rigMode = effectiveCfg?.rigMode === 'auto' ? 'auto' : 'legacy';
  } else if (hasLegacy) {
    rigMode = 'legacy';
  } else if (hasBlueprint) {
    rigMode = 'auto';
  }

  return {
    supported: hasLegacy || hasBlueprint,
    source: rigMode,
    hasLegacy,
    hasBlueprint,
    hasServerOverrides,
    hasLocalOverrides,
    hasAnyOverrides: hasServerOverrides || hasLocalOverrides,
    serverCfg: serverCfgRaw,
    localCfg,
    effectiveCfg
  };
}

export function supports3DFold(boxId) {
  return get3DRigInfo(boxId).supported;
}

export function getFoldRig(boxId, values = {}, caliper = 0.5, options = {}) {
  const info = get3DRigInfo(boxId);
  const useAuto = Boolean(options.forceAuto) || info.source === 'auto';

  if (!useAuto && info.hasLegacy) {
    const fn = RIG_BUILDERS[boxId];
    return fn ? fn(values, caliper) : null;
  }

  const bp = options.blueprint || getBox(boxId)?.blueprint || null;
  if (bp) {
    const fold3d = options.fold3d || info.effectiveCfg || undefined;
    return buildBlueprintRig(bp, values, caliper, { fold3d });
  }

  if (info.hasLegacy) {
    return RIG_BUILDERS[boxId](values, caliper);
  }
  return null;
}
