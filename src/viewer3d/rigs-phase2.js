/**
 * Phase 2 Parametric 3D Fold Rigs (6 Gable, Snap/Auto-Lock Bottom, & Paper Bag Models):
 *  8. ttslbbox   — TT-SLB Box (Tuck Top + 1-2-3 Snap Lock Bottom)
 *  9. ttalbbox   — TT-ALB Box (Tuck Top + Crash-Lock / Auto-Lock Bottom)
 * 10. gable      — Gable Box (Pitched Roof + Vertical Handle + 1-2-3 Bottom)
 * 11. gableslb   — Gable Snap Lock (Pitched Roof + Locking Ears + Snap-Lock Bottom)
 * 12. gabletray  — Gable Handle Tray (Base + 4 Walls + Dual Roof & Handle Ridge + Side Wings)
 * 13. paperbag   — Paper Bag (V-Gusset Sides + Top Hem & Handle Holes + Block Bottom)
 */

import { CONFIG } from '../state.js';
import { computeTtslbSpec } from '../generators/ttslbbox.js';
import { computeTtalbSpec } from '../generators/ttalbbox.js';
import { computeGableSlbSpec } from '../generators/gableslb.js';
import { rectPoly, stadiumPoly, roundedTopFlapPoly } from './rigs-phase1.js';

// 8. TT-SLB BOX (Tuck Top Snap Lock Bottom)
export function buildTtslbRig(v) {
  const spec = computeTtslbSpec({
    L: Number(v.L) || 150,
    W: Number(v.W) || 100,
    H: Number(v.H) || 70
  });
  const { L, W, H, G, T, rTuck, hDust, D, hSh, hSide, hHookTotal } = spec;
  const botDepth = Math.min(W * 0.92, hSh + hHookTotal);
  const wingDepth = Math.min(L * 0.48, hSide);

  return {
    orientation: 'upright',
    caliperDefault: 0.45,
    checks: [
      {
        violated: hSh + hHookTotal > W + 8,
        panels: ['bot-front-lock', 'bot-back-lock'],
        minProgress: 0.65,
        message: `Snap-lock hook depth (${(hSh + hHookTotal).toFixed(1)} mm) over-travels Width (${W} mm).`
      }
    ],
    root: {
      id: 'back',
      label: 'BACK PANEL',
      outline: rectPoly(0, 0, L, H),
      children: [
        // Top Tuck Lid & Tongue
        {
          id: 'top-lid',
          label: 'TOP LID',
          hinge: [[0, H], [L, H]],
          maxAngleDeg: 90,
          stage: [0.60, 0.88],
          allowTouch: ['dust-l', 'dust-r', 'front'],
          outline: rectPoly(0.5, H, L - 0.5, H + W),
          children: [
            {
              id: 'top-tuck',
              label: 'TOP TUCK',
              hinge: [[0.5, H + W], [L - 0.5, H + W]],
              maxAngleDeg: 90,
              stage: [0.80, 1.0],
              allowTouch: ['front', 'dust-l', 'dust-r', 'glue'],
              outline: roundedTopFlapPoly(1, L - 1, H + W, T, rTuck, +1)
            }
          ]
        },
        // Bottom Back Major Snap-Lock Flap (folds first at bottom)
        {
          id: 'bot-back-lock',
          label: 'SNAP-LOCK MAJOR B',
          hinge: [[0, 0], [L, 0]],
          maxAngleDeg: 90,
          stage: [0.30, 0.62],
          allowTouch: ['bot-wing-l', 'bot-wing-r', 'bot-front-lock', 'front'],
          outline: [
            [0.5, 0],
            [L - 0.5, 0],
            [L - D, -botDepth],
            [D, -botDepth]
          ]
        },
        // Left Side Panel + Glue + Top Dust + Bottom Snap Wing
        {
          id: 'side-l',
          label: 'LEFT SIDE',
          hinge: [[0, 0], [0, H]],
          maxAngleDeg: 90,
          stage: [0.0, 0.38],
          outline: rectPoly(-W, 0, 0, H),
          children: [
            {
              id: 'glue',
              label: 'GLUE FLAP',
              hinge: [[-W, 0], [-W, H]],
              maxAngleDeg: 90,
              stage: [0.15, 0.48],
              allowTouch: ['front'],
              outline: [
                [-W, 0.5],
                [-W, H - 0.5],
                [-W - G, H - Math.min(12, H * 0.2)],
                [-W - G, Math.min(12, H * 0.2)]
              ]
            },
            {
              id: 'dust-l',
              label: 'TOP DUST L',
              hinge: [[-W, H], [0, H]],
              maxAngleDeg: 90,
              stage: [0.35, 0.65],
              allowTouch: ['top-lid', 'top-tuck', 'dust-r'],
              outline: [
                [-W + 1, H],
                [-1, H],
                [-3, H + hDust],
                [-W + 4, H + hDust]
              ]
            },
            {
              id: 'bot-wing-l',
              label: 'SNAP WING L',
              hinge: [[-W, 0], [0, 0]],
              maxAngleDeg: 90,
              stage: [0.48, 0.78],
              allowTouch: ['bot-back-lock', 'bot-front-lock', 'bot-wing-r'],
              outline: [
                [-W + 0.5, 0],
                [-0.5, 0],
                [-W * 0.45, -wingDepth],
                [-W + 0.5, -wingDepth]
              ]
            }
          ]
        },
        // Right Side Panel + Top Dust + Bottom Snap Wing + Front Panel
        {
          id: 'side-r',
          label: 'RIGHT SIDE',
          hinge: [[L, 0], [L, H]],
          maxAngleDeg: 90,
          stage: [0.0, 0.38],
          outline: rectPoly(L, 0, L + W, H),
          children: [
            {
              id: 'dust-r',
              label: 'TOP DUST R',
              hinge: [[L, H], [L + W, H]],
              maxAngleDeg: 90,
              stage: [0.35, 0.65],
              allowTouch: ['top-lid', 'top-tuck', 'dust-l'],
              outline: [
                [L + 1, H],
                [L + W - 1, H],
                [L + W - 4, H + hDust],
                [L + 3, H + hDust]
              ]
            },
            {
              id: 'bot-wing-r',
              label: 'SNAP WING R',
              hinge: [[L, 0], [L + W, 0]],
              maxAngleDeg: 90,
              stage: [0.48, 0.78],
              allowTouch: ['bot-back-lock', 'bot-front-lock', 'bot-wing-l'],
              outline: [
                [L + 0.5, 0],
                [L + W - 0.5, 0],
                [L + W - 0.5, -wingDepth],
                [L + W * 0.45, -wingDepth]
              ]
            },
            {
              id: 'front',
              label: 'FRONT PANEL',
              hinge: [[L + W, 0], [L + W, H]],
              maxAngleDeg: 90,
              stage: [0.12, 0.50],
              allowTouch: ['glue', 'top-tuck'],
              outline: rectPoly(L + W, 0, 2 * L + W, H),
              children: [
                {
                  id: 'bot-front-lock',
                  label: 'SNAP-LOCK MAJOR F',
                  hinge: [[L + W, 0], [2 * L + W, 0]],
                  maxAngleDeg: 90,
                  stage: [0.64, 0.94],
                  allowTouch: ['bot-back-lock', 'bot-wing-l', 'bot-wing-r', 'back'],
                  outline: [
                    [L + W + 0.5, 0],
                    [2 * L + W - 0.5, 0],
                    [2 * L + W - D, -botDepth],
                    [L + W + D, -botDepth]
                  ]
                }
              ]
            }
          ]
        }
      ]
    }
  };
}

// 9. TT-ALB BOX (Auto-Lock / Crash-Lock Bottom)
export function buildTtalbRig(v) {
  const spec = computeTtalbSpec({
    L: Number(v.L) || 120,
    W: Number(v.W) || 60,
    H: Number(v.H) || 160
  });
  const { L, W, H, G, T, rTuck, dH, hSide, hBot } = spec;
  const effBot = Math.min(W * 0.88, hBot);

  return {
    orientation: 'upright',
    caliperDefault: 0.5,
    checks: [
      {
        violated: L < 0.8 * W,
        panels: ['alb-back', 'alb-front', 'alb-side-l', 'alb-side-r'],
        minProgress: 0.55,
        message: `Auto-lock bottom jams when Length (${L} mm) < 0.8×Width (${(0.8 * W).toFixed(1)} mm).`
      }
    ],
    root: {
      id: 'back',
      label: 'BACK PANEL',
      outline: rectPoly(0, 0, L, H),
      children: [
        {
          id: 'top-lid',
          label: 'TOP LID',
          hinge: [[0, H], [L, H]],
          maxAngleDeg: 90,
          stage: [0.60, 0.88],
          allowTouch: ['dust-l', 'dust-r', 'front'],
          outline: rectPoly(0.5, H, L - 0.5, H + W),
          children: [
            {
              id: 'top-tuck',
              label: 'TOP TUCK',
              hinge: [[0.5, H + W], [L - 0.5, H + W]],
              maxAngleDeg: 90,
              stage: [0.80, 1.0],
              allowTouch: ['front', 'dust-l', 'dust-r', 'glue'],
              outline: roundedTopFlapPoly(1, L - 1, H + W, T, rTuck, +1)
            }
          ]
        },
        {
          id: 'alb-back',
          label: 'CRASH-LOCK BACK',
          hinge: [[0, 0], [L, 0]],
          maxAngleDeg: 90,
          stage: [0.22, 0.72],
          allowTouch: ['alb-front', 'alb-side-l', 'alb-side-r', 'front'],
          outline: [
            [1, 0],
            [L - 1, 0],
            [L - Math.min(L * 0.35, hSide), -effBot],
            [2, -effBot * 0.75]
          ]
        },
        {
          id: 'side-l',
          label: 'LEFT SIDE',
          hinge: [[0, 0], [0, H]],
          maxAngleDeg: 90,
          stage: [0.0, 0.40],
          outline: rectPoly(-W, 0, 0, H),
          children: [
            {
              id: 'glue',
              label: 'GLUE FLAP',
              hinge: [[-W, 0], [-W, H]],
              maxAngleDeg: 90,
              stage: [0.15, 0.48],
              allowTouch: ['front'],
              outline: [
                [-W, 0.5],
                [-W, H - 0.5],
                [-W - G, H - Math.min(14, H * 0.2)],
                [-W - G, Math.min(14, H * 0.2)]
              ]
            },
            {
              id: 'dust-l',
              label: 'TOP DUST L',
              hinge: [[-W, H], [0, H]],
              maxAngleDeg: 90,
              stage: [0.38, 0.68],
              allowTouch: ['top-lid', 'top-tuck', 'dust-r'],
              outline: [[-W + 1, H], [-1, H], [-3, H + dH], [-W + 4, H + dH]]
            },
            {
              id: 'alb-side-l',
              label: 'CRASH GUSSET L',
              hinge: [[-W, 0], [0, 0]],
              maxAngleDeg: 90,
              stage: [0.25, 0.75],
              allowTouch: ['alb-back', 'alb-front', 'alb-side-r'],
              outline: [[-W + 0.5, 0], [-0.5, 0], [-0.5, -hSide], [-W * 0.45, -hSide]]
            }
          ]
        },
        {
          id: 'side-r',
          label: 'RIGHT SIDE',
          hinge: [[L, 0], [L, H]],
          maxAngleDeg: 90,
          stage: [0.0, 0.40],
          outline: rectPoly(L, 0, L + W, H),
          children: [
            {
              id: 'dust-r',
              label: 'TOP DUST R',
              hinge: [[L, H], [L + W, H]],
              maxAngleDeg: 90,
              stage: [0.38, 0.68],
              allowTouch: ['top-lid', 'top-tuck', 'dust-l'],
              outline: [[L + 1, H], [L + W - 1, H], [L + W - 4, H + dH], [L + 3, H + dH]]
            },
            {
              id: 'alb-side-r',
              label: 'CRASH GUSSET R',
              hinge: [[L, 0], [L + W, 0]],
              maxAngleDeg: 90,
              stage: [0.25, 0.75],
              allowTouch: ['alb-back', 'alb-front', 'alb-side-l'],
              outline: [[L + 0.5, 0], [L + W - 0.5, 0], [L + W * 0.45, -hSide], [L + 0.5, -hSide]]
            },
            {
              id: 'front',
              label: 'FRONT PANEL',
              hinge: [[L + W, 0], [L + W, H]],
              maxAngleDeg: 90,
              stage: [0.12, 0.50],
              allowTouch: ['glue', 'top-tuck'],
              outline: rectPoly(L + W, 0, 2 * L + W, H),
              children: [
                {
                  id: 'alb-front',
                  label: 'CRASH-LOCK FRONT',
                  hinge: [[L + W, 0], [2 * L + W, 0]],
                  maxAngleDeg: 90,
                  stage: [0.32, 0.80],
                  allowTouch: ['alb-back', 'alb-side-l', 'alb-side-r', 'back'],
                  outline: [
                    [L + W + 1, 0],
                    [2 * L + W - 1, 0],
                    [2 * L + W - 2, -effBot * 0.75],
                    [L + W + Math.min(L * 0.35, hSide), -effBot]
                  ]
                }
              ]
            }
          ]
        }
      ]
    }
  };
}

// 10 & 11. GABLE BOX & GABLE SNAP LOCK
export function buildGableRig(v, useSnapSpec = false) {
  const L = Math.max(40, Number(v.L) || (useSnapSpec ? 150 : 300));
  const W = Math.max(40, Number(v.W) || 150);
  const H = Math.max(35, Number(v.H) || (useSnapSpec ? 160 : 180));

  let G, hHandle, hcW, hcH;
  if (useSnapSpec) {
    const spec = computeGableSlbSpec({ L, W, H });
    G = spec.G;
    hHandle = spec.hHandle;
    hcW = spec.hcW;
    hcH = spec.hcH;
  } else {
    G = Math.min(35, Math.max(20, Math.round(W * 0.2)));
    hHandle = Math.min(80, W / 2);
    hcW = Math.min(80, Math.max(16, L - 24));
    hcH = Math.min(28, Math.max(12, hHandle * 0.4));
  }

  // Pitched barn roof geometry: slant length S > W/2 so roof pitches at angle pitchFromWallDeg
  const roofRise = Math.max(18, W * 0.36);
  const roofSlant = Math.hypot(W / 2, roofRise);
  // Wall stands vertical; roof tilts inward from vertical by atan2(W/2, roofRise)
  const roofBendDeg = (Math.atan2(W / 2, roofRise) * 180) / Math.PI;
  const botDepth = Math.min(W * 0.72, W / 2 + 16);
  const sideWingDepth = Math.min(L * 0.45, W * 0.62);

  const handleHoleB = hcW > 14 && L > 44
    ? [stadiumPoly(L / 2, H + roofSlant + hHandle * 0.48, hcW, hcH)]
    : [];
  const handleHoleF = hcW > 14 && L > 44
    ? [stadiumPoly(L + W + L / 2, H + roofSlant + hHandle * 0.48, hcW, hcH)]
    : [];

  return {
    orientation: 'upright',
    caliperDefault: 0.48,
    checks: [
      {
        violated: L < 45,
        panels: ['handle-back', 'handle-front'],
        minProgress: 0.0,
        message: `Length (${L} mm) is too narrow for Gable handle grip cutout.`
      }
    ],
    root: {
      id: 'back',
      label: 'BACK BODY',
      outline: rectPoly(0, 0, L, H),
      children: [
        {
          id: 'roof-back',
          label: 'BACK GABLE ROOF',
          hinge: [[0, H], [L, H]],
          maxAngleDeg: roofBendDeg,
          stage: [0.55, 0.88],
          allowTouch: ['roof-front', 'side-peak-l', 'side-peak-r'],
          outline: rectPoly(0.5, H, L - 0.5, H + roofSlant),
          children: [
            {
              id: 'handle-back',
              label: 'HANDLE BACK',
              hinge: [[0.5, H + roofSlant], [L - 0.5, H + roofSlant]],
              maxAngleDeg: -roofBendDeg,
              stage: [0.72, 1.0],
              holes: handleHoleB,
              allowTouch: ['handle-front', 'side-peak-l', 'side-peak-r'],
              outline: [
                [1, H + roofSlant],
                [L - 1, H + roofSlant],
                [L - Math.min(18, L * 0.14), H + roofSlant + hHandle],
                [Math.min(18, L * 0.14), H + roofSlant + hHandle]
              ]
            }
          ]
        },
        {
          id: 'bot-back',
          label: 'BOTTOM LOCK B',
          hinge: [[0, 0], [L, 0]],
          maxAngleDeg: 90,
          stage: [0.28, 0.62],
          allowTouch: ['bot-front', 'bot-side-l', 'bot-side-r', 'front'],
          outline: [[1, 0], [L - 1, 0], [L - W * 0.25, -botDepth], [W * 0.25, -botDepth]]
        },
        {
          id: 'side-l',
          label: 'LEFT SIDE',
          hinge: [[0, 0], [0, H]],
          maxAngleDeg: 90,
          stage: [0.0, 0.38],
          outline: rectPoly(-W, 0, 0, H),
          children: [
            {
              id: 'glue',
              label: 'GLUE FLAP',
              hinge: [[-W, 0], [-W, H]],
              maxAngleDeg: 90,
              stage: [0.15, 0.48],
              allowTouch: ['front'],
              outline: [[-W, 1], [-W, H - 1], [-W - G, H - 8], [-W - G, 8]]
            },
            {
              id: 'side-peak-l',
              label: 'GABLE GUSSET L',
              hinge: [[-W, H], [0, H]],
              maxAngleDeg: 22,
              stage: [0.45, 0.85],
              allowTouch: ['roof-back', 'roof-front', 'handle-back', 'handle-front'],
              outline: [[-W + 1, H], [-1, H], [-W * 0.38, H + roofRise], [-W * 0.62, H + roofRise]]
            },
            {
              id: 'bot-side-l',
              label: 'BOTTOM WING L',
              hinge: [[-W, 0], [0, 0]],
              maxAngleDeg: 90,
              stage: [0.44, 0.76],
              allowTouch: ['bot-back', 'bot-front', 'bot-side-r'],
              outline: [[-W + 1, 0], [-1, 0], [-W * 0.45, -sideWingDepth], [-W + 1, -sideWingDepth]]
            }
          ]
        },
        {
          id: 'side-r',
          label: 'RIGHT SIDE',
          hinge: [[L, 0], [L, H]],
          maxAngleDeg: 90,
          stage: [0.0, 0.38],
          outline: rectPoly(L, 0, L + W, H),
          children: [
            {
              id: 'side-peak-r',
              label: 'GABLE GUSSET R',
              hinge: [[L, H], [L + W, H]],
              maxAngleDeg: 22,
              stage: [0.45, 0.85],
              allowTouch: ['roof-back', 'roof-front', 'handle-back', 'handle-front'],
              outline: [[L + 1, H], [L + W - 1, H], [L + W * 0.62, H + roofRise], [L + W * 0.38, H + roofRise]]
            },
            {
              id: 'bot-side-r',
              label: 'BOTTOM WING R',
              hinge: [[L, 0], [L + W, 0]],
              maxAngleDeg: 90,
              stage: [0.44, 0.76],
              allowTouch: ['bot-back', 'bot-front', 'bot-side-l'],
              outline: [[L + 1, 0], [L + W - 1, 0], [L + W - 1, -sideWingDepth], [L + W * 0.45, -sideWingDepth]]
            },
            {
              id: 'front',
              label: 'FRONT BODY',
              hinge: [[L + W, 0], [L + W, H]],
              maxAngleDeg: 90,
              stage: [0.12, 0.48],
              allowTouch: ['glue'],
              outline: rectPoly(L + W, 0, 2 * L + W, H),
              children: [
                {
                  id: 'roof-front',
                  label: 'FRONT GABLE ROOF',
                  hinge: [[L + W, H], [2 * L + W, H]],
                  maxAngleDeg: roofBendDeg,
                  stage: [0.55, 0.88],
                  allowTouch: ['roof-back', 'side-peak-l', 'side-peak-r'],
                  outline: rectPoly(L + W + 0.5, H, 2 * L + W - 0.5, H + roofSlant),
                  children: [
                    {
                      id: 'handle-front',
                      label: 'HANDLE FRONT',
                      hinge: [[L + W + 0.5, H + roofSlant], [2 * L + W - 0.5, H + roofSlant]],
                      maxAngleDeg: -roofBendDeg,
                      stage: [0.72, 1.0],
                      holes: handleHoleF,
                      allowTouch: ['handle-back', 'side-peak-l', 'side-peak-r'],
                      outline: [
                        [L + W + 1, H + roofSlant],
                        [2 * L + W - 1, H + roofSlant],
                        [2 * L + W - Math.min(18, L * 0.14), H + roofSlant + hHandle],
                        [L + W + Math.min(18, L * 0.14), H + roofSlant + hHandle]
                      ]
                    }
                  ]
                },
                {
                  id: 'bot-front',
                  label: 'BOTTOM LOCK F',
                  hinge: [[L + W, 0], [2 * L + W, 0]],
                  maxAngleDeg: 90,
                  stage: [0.60, 0.92],
                  allowTouch: ['bot-back', 'bot-side-l', 'bot-side-r', 'back'],
                  outline: [
                    [L + W + 1, 0],
                    [2 * L + W - 1, 0],
                    [2 * L + W - W * 0.25, -botDepth],
                    [L + W + W * 0.25, -botDepth]
                  ]
                }
              ]
            }
          ]
        }
      ]
    }
  };
}

// 13. PAPER BAG
export function buildPaperBagRig(v) {
  const L = Math.max(20, Number(v.L) || 130);
  const W = Math.max(15, Number(v.W) || 75);
  const H = Math.max(20, Number(v.H) || 175);
  const T = Math.max(0, Number(v.topfold ?? 40));
  const handle = Boolean(v.handle);
  const hw = Math.max(16, Math.min(Number(v.hw) || 80, L - 12));
  const hh = Math.max(8, Math.min(Number(v.hh) || 25, Math.max(10, T - 6)));
  const O = Math.min(W * 0.9, Math.round((W * 2) / 3));
  const gw = Math.min(CONFIG.GLUE_BAG, Math.max(8, W - 2));

  const hasHole = handle && T >= 14 && hw < L - 6;
  const backBodyHoles = hasHole ? [stadiumPoly(L / 2, H - T / 2, hw, hh)] : [];
  const backHemHoles = hasHole ? [stadiumPoly(L / 2, H + T / 2, hw, hh)] : [];
  const frontBodyHoles = hasHole ? [stadiumPoly(L + W + L / 2, H - T / 2, hw, hh)] : [];
  const frontHemHoles = hasHole ? [stadiumPoly(L + W + L / 2, H + T / 2, hw, hh)] : [];

  return {
    orientation: 'upright',
    caliperDefault: 0.35,
    checks: [
      {
        violated: H < W,
        panels: ['bot-back', 'bot-front', 'bot-side-l', 'bot-side-r'],
        minProgress: 0.45,
        message: `Paper Bag Height (${H} mm) must be >= Width (${W} mm) to form block bottom.`
      },
      {
        violated: handle && T > 0 && (Number(v.hw) > L - 8 || Number(v.hh) > T - 4),
        panels: ['back', 'front'],
        minProgress: 0.0,
        message: `Handle cutout (${v.hw} × ${v.hh} mm) exceeds Top Fold (${L} × ${T} mm).`
      }
    ],
    root: {
      id: 'back',
      label: 'BACK FACE',
      holes: backBodyHoles,
      outline: rectPoly(0, 0, L, H),
      children: [
        ...(T > 0 ? [{
          id: 'hem-back',
          label: 'TOP FOLD B',
          hinge: [[0, H], [L, H]],
          maxAngleDeg: 180,
          stage: [0.0, 0.32],
          holes: backHemHoles,
          allowTouch: ['back', 'side-l', 'side-r'],
          outline: rectPoly(0.5, H, L - 0.5, H + T)
        }] : []),
        {
          id: 'bot-back',
          label: 'BOTTOM FLAP B',
          hinge: [[0, 0], [L, 0]],
          maxAngleDeg: 90,
          stage: [0.48, 0.82],
          allowTouch: ['bot-front', 'bot-side-l', 'bot-side-r', 'front'],
          outline: [[1, 0], [L - 1, 0], [L - O * 0.3, -O], [O * 0.3, -O]]
        },
        {
          id: 'side-l',
          label: 'LEFT GUSSET',
          hinge: [[0, 0], [0, H]],
          maxAngleDeg: 90,
          stage: [0.10, 0.48],
          outline: rectPoly(-W, 0, 0, H),
          children: [
            {
              id: 'glue',
              label: 'GLUE SEAM',
              hinge: [[-W, 0], [-W, H]],
              maxAngleDeg: 90,
              stage: [0.22, 0.56],
              allowTouch: ['front'],
              outline: rectPoly(-W - gw, 1, -W, H - 1)
            },
            {
              id: 'bot-side-l',
              label: 'BOTTOM TUCK L',
              hinge: [[-W, 0], [0, 0]],
              maxAngleDeg: 90,
              stage: [0.35, 0.68],
              allowTouch: ['bot-back', 'bot-front', 'bot-side-r'],
              outline: [[-W + 1, 0], [-1, 0], [-W * 0.5, -W * 0.5]]
            }
          ]
        },
        {
          id: 'side-r',
          label: 'RIGHT GUSSET',
          hinge: [[L, 0], [L, H]],
          maxAngleDeg: 90,
          stage: [0.10, 0.48],
          outline: rectPoly(L, 0, L + W, H),
          children: [
            {
              id: 'bot-side-r',
              label: 'BOTTOM TUCK R',
              hinge: [[L, 0], [L + W, 0]],
              maxAngleDeg: 90,
              stage: [0.35, 0.68],
              allowTouch: ['bot-back', 'bot-front', 'bot-side-l'],
              outline: [[L + 1, 0], [L + W - 1, 0], [L + W * 0.5, -W * 0.5]]
            },
            {
              id: 'front',
              label: 'FRONT FACE',
              hinge: [[L + W, 0], [L + W, H]],
              maxAngleDeg: 90,
              stage: [0.18, 0.56],
              holes: frontBodyHoles,
              allowTouch: ['glue'],
              outline: rectPoly(L + W, 0, 2 * L + W, H),
              children: [
                ...(T > 0 ? [{
                  id: 'hem-front',
                  label: 'TOP FOLD F',
                  hinge: [[L + W, H], [2 * L + W, H]],
                  maxAngleDeg: 180,
                  stage: [0.0, 0.32],
                  holes: frontHemHoles,
                  allowTouch: ['front', 'side-l', 'side-r'],
                  outline: rectPoly(L + W + 0.5, H, 2 * L + W - 0.5, H + T)
                }] : []),
                {
                  id: 'bot-front',
                  label: 'BOTTOM FLAP F',
                  hinge: [[L + W, 0], [2 * L + W, 0]],
                  maxAngleDeg: 90,
                  stage: [0.64, 0.96],
                  allowTouch: ['bot-back', 'bot-side-l', 'bot-side-r', 'back'],
                  outline: [
                    [L + W + 1, 0],
                    [2 * L + W - 1, 0],
                    [2 * L + W - O * 0.3, -O],
                    [L + W + O * 0.3, -O]
                  ]
                }
              ]
            }
          ]
        }
      ]
    }
  };
}
