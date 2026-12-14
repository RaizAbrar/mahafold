/**
 * MAHAFOLD Unified Registry of 3D Fold Rigs (9 Parametric Dieline Models)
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

export function supports3DFold(boxId) {
  return Boolean(boxId && Object.prototype.hasOwnProperty.call(RIG_BUILDERS, boxId));
}

export function getFoldRig(boxId, values = {}, caliper = 0.5) {
  const fn = RIG_BUILDERS[boxId];
  if (!fn) return null;
  return fn(values, caliper);
}
