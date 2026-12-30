/**
 * Phase 1 Parametric 3D Fold Rigs (7 Core Cartons & Trays):
 *  1. sleeve          — Sleeve
 *  2. snack           — Snack Box (with circular vent holes)
 *  3. rtebox          — RTE Box (ECMA A20 Reverse Tuck End)
 *  4. mailerbox       — Mailer Box (FEFCO 0427 Roll End Front Tuck)
 *  5. boxsoft         — Box Soft (Roll End Tray w/ Spine Ledges)
 *  6. traydoublewall  — Tray Double Wall (Simplex Webbed Corner)
 *  7. trayhollowwall  — Tray Hollow Wall (Glue-less Rim Frame Tray)
 *
 * All coordinates are authored in a flat unfolded 2D sheet frame (mm).
 */

import { CONFIG } from '../state.js';

export function rectPoly(x0, y0, x1, y1) {
  const minX = Math.min(x0, x1);
  const maxX = Math.max(x0, x1);
  const minY = Math.min(y0, y1);
  const maxY = Math.max(y0, y1);
  return [
    [minX, minY],
    [maxX, minY],
    [maxX, maxY],
    [minX, maxY]
  ];
}

export function circlePoly(cx, cy, r, segs = 20) {
  const pts = [];
  for (let i = 0; i < segs; i++) {
    const a = (i / segs) * Math.PI * 2;
    pts.push([cx + r * Math.cos(a), cy + r * Math.sin(a)]);
  }
  return pts;
}

export function stadiumPoly(cx, cy, w, h, segsHalf = 8) {
  const r = Math.min(w, h) / 2;
  const halfFlat = Math.max(0, w / 2 - r);
  const pts = [];
  for (let i = 0; i <= segsHalf; i++) {
    const a = -Math.PI / 2 + (i / segsHalf) * Math.PI;
    pts.push([cx + halfFlat + r * Math.cos(a), cy + r * Math.sin(a)]);
  }
  for (let i = 0; i <= segsHalf; i++) {
    const a = Math.PI / 2 + (i / segsHalf) * Math.PI;
    pts.push([cx - halfFlat + r * Math.cos(a), cy + r * Math.sin(a)]);
  }
  return pts;
}

export function roundedTopFlapPoly(x0, x1, yBase, height, rCorner, dir = 1) {
  const w = Math.abs(x1 - x0);
  const r = Math.max(0.5, Math.min(rCorner, w / 2 - 0.5, Math.abs(height) - 0.5));
  const yTip = yBase + dir * height;
  const yCenter = yTip - dir * r;
  const pts = [[x0, yBase]];

  const segs = 6;
  for (let i = 0; i <= segs; i++) {
    const t = i / segs;
    const a = dir > 0
      ? Math.PI - t * (Math.PI / 2)
      : -Math.PI + t * (Math.PI / 2);
    pts.push([x0 + r + r * Math.cos(a), yCenter + r * Math.sin(a)]);
  }
  for (let i = 0; i <= segs; i++) {
    const t = i / segs;
    const a = dir > 0
      ? Math.PI / 2 - t * (Math.PI / 2)
      : -Math.PI / 2 + t * (Math.PI / 2);
    pts.push([x1 - r + r * Math.cos(a), yCenter + r * Math.sin(a)]);
  }
  pts.push([x1, yBase]);
  return dir > 0 ? pts.reverse() : pts;
}

// 1. SLEEVE
export function buildSleeveRig(v, caliper = 0.45) {
  const L = Math.max(10, Number(v.L) || 125);
  const W = Math.max(10, Number(v.W) || 125);
  const gw = Math.min(CONFIG.GLUE_SLEEVE, Math.max(6, W - 2));
  const cutIn = Math.min(CONFIG.SLEEVE_FLAP_CUT, L * 0.2);
  const pocketGap = Math.max(caliper * 2.5, 2.5);

  return {
    caliperDefault: 0.45,
    checks: [
      {
        violated: CONFIG.GLUE_SLEEVE > W - 2,
        panels: ['glue'],
        minProgress: 0.5,
        message: `Glue flap (${CONFIG.GLUE_SLEEVE} mm) exceeds Sleeve Width (${W} mm).`
      }
    ],
    root: {
      id: 'back',
      label: 'BACK',
      outline: rectPoly(0, 0, L, W),
      children: [
        {
          id: 'spine-fold',
          label: 'SPINE',
          hinge: [[0, 0], [0, W]],
          maxAngleDeg: 90,
          stage: [0.0, 0.45],
          skipClash: true,
          outline: rectPoly(-pocketGap, 0, 0, W),
          children: [
            {
              id: 'front',
              label: 'FRONT',
              hinge: [[-pocketGap, 0], [-pocketGap, W]],
              maxAngleDeg: 90,
              stage: [0.35, 0.85],
              allowTouch: ['glue', 'back'],
              outline: rectPoly(-pocketGap - L, 0, -pocketGap, W)
            }
          ]
        },
        {
          id: 'glue-spine',
          label: 'GLUE SPINE',
          hinge: [[0, 0], [L, 0]],
          maxAngleDeg: 90,
          stage: [0.25, 0.65],
          skipClash: true,
          outline: rectPoly(cutIn * 0.5, -pocketGap, L - cutIn * 0.5, 0),
          children: [
            {
              id: 'glue',
              label: 'GLUE FLAP',
              hinge: [[cutIn * 0.5, -pocketGap], [L - cutIn * 0.5, -pocketGap]],
              maxAngleDeg: 90,
              stage: [0.60, 1.0],
              allowTouch: ['front', 'back'],
              outline: [
                [0, -pocketGap],
                [L, -pocketGap],
                [L - cutIn, -pocketGap - gw],
                [cutIn, -pocketGap - gw]
              ]
            }
          ]
        }
      ]
    }
  };
}

// 2. SNACK BOX
export function buildSnackRig(v) {
  const L = Math.max(10, Number(v.L) || 120);
  const W = Math.max(10, Number(v.W) || 150);
  const H = Math.max(10, Number(v.H) || 60);
  const vent = Math.max(0, Number(v.vent ?? 15));

  const F_main = H;
  const F_dust = Math.min(L * 0.48, L / 2);
  const gw = Math.min(CONFIG.GLUE_SNACK, Math.max(8, H - 2));
  const trap = L * 0.18;

  const backHoles = [];
  const cr = vent / 2;
  if (cr > 0.5 && cr < Math.min(H, W / 2) * 0.48) {
    backHoles.push(circlePoly(L + H / 2, W * 0.33, cr, 20));
    backHoles.push(circlePoly(L + H / 2, W * 0.67, cr, 20));
  }

  const ventOverflows = vent > 0 && (vent >= H - 2 || vent * 2 >= W - 4);

  return {
    caliperDefault: 0.45,
    checks: [
      {
        violated: ventOverflows,
        panels: ['back'],
        minProgress: 0.0,
        message: `Vent hole diameter (${vent} mm) exceeds Back wall clearance (${H} × ${W} mm).`
      },
      {
        violated: CONFIG.GLUE_SNACK > H,
        panels: ['glue', 'front'],
        minProgress: 0.65,
        message: `Glue flap (${CONFIG.GLUE_SNACK} mm) exceeds Height (${H} mm).`
      }
    ],
    root: {
      id: 'bottom',
      label: 'BOTTOM',
      outline: rectPoly(0, 0, L, W),
      children: [
        {
          id: 'bot-flap-south',
          label: 'BOTTOM FLAP S',
          hinge: [[0, 0], [L, 0]],
          maxAngleDeg: 90,
          stage: [0.35, 0.72],
          allowTouch: ['front-dust-s', 'back-dust-s', 'top-flap-s'],
          outline: rectPoly(0.5, -F_main, L - 0.5, 0)
        },
        {
          id: 'bot-flap-north',
          label: 'BOTTOM FLAP N',
          hinge: [[0, W], [L, W]],
          maxAngleDeg: 90,
          stage: [0.35, 0.72],
          allowTouch: ['front-dust-n', 'back-dust-n', 'top-flap-n'],
          outline: rectPoly(0.5, W, L - 0.5, W + F_main)
        },
        {
          id: 'front',
          label: 'FRONT',
          hinge: [[0, 0], [0, W]],
          maxAngleDeg: 90,
          stage: [0.0, 0.40],
          allowTouch: ['glue', 'top'],
          outline: rectPoly(-H, 0, 0, W),
          children: [
            {
              id: 'front-dust-s',
              label: 'FRONT DUST S',
              hinge: [[-H, 0], [0, 0]],
              maxAngleDeg: 90,
              stage: [0.22, 0.58],
              allowTouch: ['bot-flap-south', 'back-dust-s', 'top-flap-s'],
              outline: [
                [-H, 0],
                [-0.5, 0],
                [-H * 0.35, -F_dust],
                [-H, -F_dust]
              ]
            },
            {
              id: 'front-dust-n',
              label: 'FRONT DUST N',
              hinge: [[-H, W], [0, W]],
              maxAngleDeg: 90,
              stage: [0.22, 0.58],
              allowTouch: ['bot-flap-north', 'back-dust-n', 'top-flap-n'],
              outline: [
                [-H, W],
                [-0.5, W],
                [-H * 0.35, W + F_dust],
                [-H, W + F_dust]
              ]
            }
          ]
        },
        {
          id: 'back',
          label: 'BACK',
          hinge: [[L, 0], [L, W]],
          maxAngleDeg: 90,
          stage: [0.0, 0.40],
          holes: backHoles,
          outline: rectPoly(L, 0, L + H, W),
          children: [
            {
              id: 'back-dust-s',
              label: 'BACK DUST S',
              hinge: [[L, 0], [L + H, 0]],
              maxAngleDeg: 90,
              stage: [0.22, 0.58],
              allowTouch: ['bot-flap-south', 'front-dust-s', 'top-flap-s'],
              outline: [
                [L + 0.5, 0],
                [L + H, 0],
                [L + H, -F_dust],
                [L + H * 0.35, -F_dust]
              ]
            },
            {
              id: 'back-dust-n',
              label: 'BACK DUST N',
              hinge: [[L, W], [L + H, W]],
              maxAngleDeg: 90,
              stage: [0.22, 0.58],
              allowTouch: ['bot-flap-north', 'front-dust-n', 'top-flap-n'],
              outline: [
                [L + 0.5, W],
                [L + H, W],
                [L + H, W + F_dust],
                [L + H * 0.35, W + F_dust]
              ]
            },
            {
              id: 'top',
              label: 'TOP LID',
              hinge: [[L + H, 0], [L + H, W]],
              maxAngleDeg: 90,
              stage: [0.52, 0.90],
              allowTouch: ['front', 'bot-flap-south', 'bot-flap-north'],
              outline: rectPoly(L + H, 0, 2 * L + H, W),
              children: [
                {
                  id: 'top-flap-s',
                  label: 'TOP TUCK S',
                  hinge: [[L + H, 0], [2 * L + H, 0]],
                  maxAngleDeg: 90,
                  stage: [0.72, 1.0],
                  allowTouch: ['bot-flap-south', 'front-dust-s', 'back-dust-s', 'bottom'],
                  outline: [
                    [L + H + 0.5, 0],
                    [2 * L + H - 0.5, 0],
                    [2 * L + H - trap, -F_main * 0.96],
                    [L + H + trap, -F_main * 0.96]
                  ]
                },
                {
                  id: 'top-flap-n',
                  label: 'TOP TUCK N',
                  hinge: [[L + H, W], [2 * L + H, W]],
                  maxAngleDeg: 90,
                  stage: [0.72, 1.0],
                  allowTouch: ['bot-flap-north', 'front-dust-n', 'back-dust-n', 'bottom'],
                  outline: [
                    [L + H + 0.5, W],
                    [2 * L + H - 0.5, W],
                    [2 * L + H - trap, W + F_main * 0.96],
                    [L + H + trap, W + F_main * 0.96]
                  ]
                },
                {
                  id: 'glue',
                  label: 'GLUE FLAP',
                  hinge: [[2 * L + H, 0], [2 * L + H, W]],
                  maxAngleDeg: 90,
                  stage: [0.65, 0.98],
                  allowTouch: ['front', 'bottom'],
                  outline: [
                    [2 * L + H, 0.5],
                    [2 * L + H + gw, 5],
                    [2 * L + H + gw, Math.max(6, W - 5)],
                    [2 * L + H, W - 0.5]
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

// 3. RTE BOX (Reverse Tuck End — ECMA A20)
export function buildRteRig(v) {
  const L = Math.max(30, Number(v.L) || 120);
  const W = Math.max(20, Number(v.W) || 40);
  const H = Math.max(25, Number(v.H) || 130);

  const rawG = Math.max(12, Math.min(45, Math.round(0.16 * (L - 20))));
  const G = Math.min(rawG, Math.max(10, W - 2));
  const T = Math.max(15, Math.min(25, Math.round(L / 10)));
  const rTuck = Math.min(Math.round(T / 2), L / 2 - 2, T - 1);
  const dH = Math.min(0.48 * L, Math.round(0.5 * W + 7.5));
  const glueTap = Math.min(H * 0.22, G * 0.28);

  return {
    orientation: 'upright',
    caliperDefault: 0.42,
    checks: [
      {
        violated: W < 0.16 * L + 2,
        panels: ['glue', 'side-left'],
        minProgress: 0.5,
        message: `Side Width (${W} mm) is narrow relative to Glue Flap (${G} mm).`
      },
      {
        violated: dH * 2 > L + 0.5,
        panels: ['dust-lt', 'dust-rt'],
        minProgress: 0.55,
        message: `Top dust flaps (${dH} mm each) overlap across Length (${L} mm).`
      }
    ],
    root: {
      id: 'back-panel',
      label: 'BACK PANEL',
      outline: rectPoly(0, 0, L, H),
      children: [
        {
          id: 'top-lid',
          label: 'TOP CLOSURE',
          hinge: [[0, H], [L, H]],
          maxAngleDeg: 90,
          stage: [0.58, 0.88],
          allowTouch: ['dust-lt', 'dust-rt', 'front-panel', 'side-left', 'side-right'],
          outline: rectPoly(0.5, H, L - 0.5, H + W),
          children: [
            {
              id: 'top-tuck',
              label: 'TOP TUCK TONGUE',
              hinge: [[0.5, H + W], [L - 0.5, H + W]],
              maxAngleDeg: 90,
              stage: [0.78, 1.0],
              allowTouch: ['front-panel', 'dust-lt', 'dust-rt', 'glue'],
              outline: roundedTopFlapPoly(1, L - 1, H + W, T, rTuck, +1)
            }
          ]
        },
        {
          id: 'side-left',
          label: 'LEFT SIDE',
          hinge: [[0, 0], [0, H]],
          maxAngleDeg: 90,
          stage: [0.0, 0.42],
          outline: rectPoly(-W, 0, 0, H),
          children: [
            {
              id: 'glue',
              label: 'GLUE FLAP',
              hinge: [[-W, 0], [-W, H]],
              maxAngleDeg: 90,
              stage: [0.18, 0.55],
              allowTouch: ['front-panel', 'bot-lid'],
              outline: [
                [-W, 0.5],
                [-W, H - 0.5],
                [-W - G, H - glueTap],
                [-W - G, glueTap]
              ]
            },
            {
              id: 'dust-lt',
              label: 'DUST FLAP TL',
              hinge: [[-W, H], [0, H]],
              maxAngleDeg: 90,
              stage: [0.32, 0.66],
              allowTouch: ['top-lid', 'top-tuck', 'dust-rt'],
              outline: [
                [-W + 1, H],
                [-1, H],
                [-3, H + dH],
                [-W + 4, H + dH]
              ]
            },
            {
              id: 'dust-lb',
              label: 'DUST FLAP BL',
              hinge: [[-W, 0], [0, 0]],
              maxAngleDeg: 90,
              stage: [0.32, 0.66],
              allowTouch: ['bot-lid', 'bot-tuck', 'dust-rb'],
              outline: [
                [-W + 1, 0],
                [-1, 0],
                [-3, -dH],
                [-W + 4, -dH]
              ]
            }
          ]
        },
        {
          id: 'side-right',
          label: 'RIGHT SIDE',
          hinge: [[L, 0], [L, H]],
          maxAngleDeg: 90,
          stage: [0.0, 0.42],
          outline: rectPoly(L, 0, L + W, H),
          children: [
            {
              id: 'dust-rt',
              label: 'DUST FLAP TR',
              hinge: [[L, H], [L + W, H]],
              maxAngleDeg: 90,
              stage: [0.32, 0.66],
              allowTouch: ['top-lid', 'top-tuck', 'dust-lt'],
              outline: [
                [L + 1, H],
                [L + W - 1, H],
                [L + W - 4, H + dH],
                [L + 3, H + dH]
              ]
            },
            {
              id: 'dust-rb',
              label: 'DUST FLAP BR',
              hinge: [[L, 0], [L + W, 0]],
              maxAngleDeg: 90,
              stage: [0.32, 0.66],
              allowTouch: ['bot-lid', 'bot-tuck', 'dust-lb'],
              outline: [
                [L + 1, 0],
                [L + W - 1, 0],
                [L + W - 4, -dH],
                [L + 3, -dH]
              ]
            },
            {
              id: 'front-panel',
              label: 'FRONT PANEL',
              hinge: [[L + W, 0], [L + W, H]],
              maxAngleDeg: 90,
              stage: [0.15, 0.55],
              allowTouch: ['glue', 'side-left', 'top-tuck'],
              outline: rectPoly(L + W, 0, 2 * L + W, H),
              children: [
                {
                  id: 'bot-lid',
                  label: 'BOTTOM CLOSURE',
                  hinge: [[L + W, 0], [2 * L + W, 0]],
                  maxAngleDeg: 90,
                  stage: [0.58, 0.88],
                  allowTouch: ['dust-lb', 'dust-rb', 'back-panel', 'glue'],
                  outline: rectPoly(L + W + 0.5, -W, 2 * L + W - 0.5, 0),
                  children: [
                    {
                      id: 'bot-tuck',
                      label: 'BOTTOM TUCK TONGUE',
                      hinge: [[L + W + 0.5, -W], [2 * L + W - 0.5, -W]],
                      maxAngleDeg: 90,
                      stage: [0.78, 1.0],
                      allowTouch: ['back-panel', 'dust-lb', 'dust-rb'],
                      outline: roundedTopFlapPoly(L + W + 1, 2 * L + W - 1, -W, T, rTuck, -1)
                    }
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

// 4. MAILER BOX (FEFCO 0427 Roll End Front Tuck)
export function buildMailerRig(v, caliper = 1.5) {
  const L = Math.max(20, Number(v.L) || 150);
  const W = Math.max(20, Number(v.W) || 220);
  const H = Math.max(10, Number(v.H) || 40);

  const rollGap = Math.max(2.5, caliper * 2.2);
  const hInner = Math.max(6, H - Math.max(1, caliper * 0.8));
  const dustLen = Math.min(W * 0.42, H * 0.92);
  const earW = Math.max(8, H - Math.max(1.5, caliper));

  return {
    caliperDefault: 1.5,
    checks: [
      {
        violated: W < 0.75 * H + 24,
        panels: ['lid-ear-l', 'lid-ear-r', 'front-dust-l', 'front-dust-r'],
        minProgress: 0.65,
        message: `Width (${W} mm) is below 0.75×H + 24 mm; lid side ears interfere with wall flaps.`
      }
    ],
    root: {
      id: 'base',
      label: 'BASE',
      outline: rectPoly(0, 0, L, W),
      children: [
        {
          id: 'front-wall',
          label: 'FRONT WALL',
          hinge: [[0, 0], [L, 0]],
          maxAngleDeg: 90,
          stage: [0.0, 0.32],
          allowTouch: ['lid-tuck', 'left-inner', 'right-inner'],
          outline: rectPoly(0.5, -H, L - 0.5, 0),
          children: [
            {
              id: 'front-dust-l',
              label: 'FRONT DUST L',
              hinge: [[0.5, -H], [0.5, 0]],
              maxAngleDeg: 90,
              stage: [0.20, 0.48],
              allowTouch: ['left-outer', 'left-inner', 'back-dust-l'],
              outline: rectPoly(0.5 - dustLen, -H + 1, 0.5, -1)
            },
            {
              id: 'front-dust-r',
              label: 'FRONT DUST R',
              hinge: [[L - 0.5, -H], [L - 0.5, 0]],
              maxAngleDeg: 90,
              stage: [0.20, 0.48],
              allowTouch: ['right-outer', 'right-inner', 'back-dust-r'],
              outline: rectPoly(L - 0.5, -H + 1, L - 0.5 + dustLen, -1)
            }
          ]
        },
        {
          id: 'back-wall',
          label: 'BACK WALL',
          hinge: [[0, W], [L, W]],
          maxAngleDeg: 90,
          stage: [0.0, 0.32],
          allowTouch: ['left-inner', 'right-inner'],
          outline: rectPoly(0.5, W, L - 0.5, W + H),
          children: [
            {
              id: 'back-dust-l',
              label: 'BACK DUST L',
              hinge: [[0.5, W], [0.5, W + H]],
              maxAngleDeg: 90,
              stage: [0.20, 0.48],
              allowTouch: ['left-outer', 'left-inner', 'front-dust-l'],
              outline: rectPoly(0.5 - dustLen, W + 1, 0.5, W + H - 1)
            },
            {
              id: 'back-dust-r',
              label: 'BACK DUST R',
              hinge: [[L - 0.5, W], [L - 0.5, W + H]],
              maxAngleDeg: 90,
              stage: [0.20, 0.48],
              allowTouch: ['right-outer', 'right-inner', 'front-dust-r'],
              outline: rectPoly(L - 0.5, W + 1, L - 0.5 + dustLen, W + H - 1)
            },
            {
              id: 'top-lid',
              label: 'TOP LID',
              hinge: [[0.5, W + H], [L - 0.5, W + H]],
              maxAngleDeg: 90,
              stage: [0.62, 0.90],
              allowTouch: ['left-roll', 'right-roll', 'front-wall'],
              outline: rectPoly(1, W + H, L - 1, 2 * W + H),
              children: [
                {
                  id: 'lid-ear-l',
                  label: 'LID EAR L',
                  hinge: [[1.5, W + H + 4], [1.5, 2 * W + H - 4]],
                  maxAngleDeg: 90,
                  stage: [0.70, 0.96],
                  allowTouch: ['left-inner', 'left-roll', 'base', 'front-dust-l', 'back-dust-l'],
                  outline: [
                    [1.5, W + H + 6],
                    [1.5, 2 * W + H - 3],
                    [1.5 - earW, 2 * W + H - 12],
                    [1.5 - earW, W + H + 14]
                  ]
                },
                {
                  id: 'lid-ear-r',
                  label: 'LID EAR R',
                  hinge: [[L - 1.5, W + H + 4], [L - 1.5, 2 * W + H - 4]],
                  maxAngleDeg: 90,
                  stage: [0.70, 0.96],
                  allowTouch: ['right-inner', 'right-roll', 'base', 'front-dust-r', 'back-dust-r'],
                  outline: [
                    [L - 1.5, W + H + 6],
                    [L - 1.5, 2 * W + H - 3],
                    [L - 1.5 + earW, 2 * W + H - 12],
                    [L - 1.5 + earW, W + H + 14]
                  ]
                },
                {
                  id: 'lid-tuck',
                  label: 'FRONT TUCK FLAP',
                  hinge: [[1, 2 * W + H], [L - 1, 2 * W + H]],
                  maxAngleDeg: 90,
                  stage: [0.78, 1.0],
                  allowTouch: ['front-wall', 'left-inner', 'right-inner', 'base'],
                  outline: rectPoly(2, 2 * W + H, L - 2, 2 * W + 2 * H - 1.5)
                }
              ]
            }
          ]
        },
        {
          id: 'left-outer',
          label: 'LEFT OUTER WALL',
          hinge: [[0, 0], [0, W]],
          maxAngleDeg: 90,
          stage: [0.12, 0.42],
          outline: rectPoly(-H, 0, 0, W),
          children: [
            {
              id: 'left-roll',
              label: 'LEFT ROLL LEDGE',
              hinge: [[-H, 0], [-H, W]],
              maxAngleDeg: 90,
              stage: [0.40, 0.66],
              allowTouch: ['top-lid', 'front-dust-l', 'back-dust-l'],
              outline: rectPoly(-H - rollGap, 0.5, -H, W - 0.5),
              children: [
                {
                  id: 'left-inner',
                  label: 'LEFT INNER WALL',
                  hinge: [[-H - rollGap, 0.5], [-H - rollGap, W - 0.5]],
                  maxAngleDeg: 90,
                  stage: [0.50, 0.78],
                  allowTouch: ['base', 'front-dust-l', 'back-dust-l', 'lid-ear-l'],
                  outline: rectPoly(-H - rollGap - hInner, 1, -H - rollGap, W - 1)
                }
              ]
            }
          ]
        },
        {
          id: 'right-outer',
          label: 'RIGHT OUTER WALL',
          hinge: [[L, 0], [L, W]],
          maxAngleDeg: 90,
          stage: [0.12, 0.42],
          outline: rectPoly(L, 0, L + H, W),
          children: [
            {
              id: 'right-roll',
              label: 'RIGHT ROLL LEDGE',
              hinge: [[L + H, 0], [L + H, W]],
              maxAngleDeg: 90,
              stage: [0.40, 0.66],
              allowTouch: ['top-lid', 'front-dust-r', 'back-dust-r'],
              outline: rectPoly(L + H, 0.5, L + H + rollGap, W - 0.5),
              children: [
                {
                  id: 'right-inner',
                  label: 'RIGHT INNER WALL',
                  hinge: [[L + H + rollGap, 0.5], [L + H + rollGap, W - 0.5]],
                  maxAngleDeg: 90,
                  stage: [0.50, 0.78],
                  allowTouch: ['base', 'front-dust-r', 'back-dust-r', 'lid-ear-r'],
                  outline: rectPoly(L + H + rollGap, 1, L + H + rollGap + hInner, W - 1)
                }
              ]
            }
          ]
        }
      ]
    }
  };
}

// 5. BOX SOFT (Roll End Tray with 10 mm Spine Ledges)
export function buildBoxSoftRig(v) {
  const L = Math.max(20, Number(v.L) || 120);
  const W = Math.max(20, Number(v.W) || 150);
  const H = Math.max(15, Number(v.H) || 60);

  const S = 10;
  const hRoll = Math.max(8, H - 2);
  const tab = 10;
  const inset = Math.min(S + 2, L * 0.2, W * 0.2);

  return {
    caliperDefault: 0.5,
    checks: [
      {
        violated: W < 1.5 * H || L < 2 * S + 8,
        panels: ['left-inner', 'right-inner', 'front-inner', 'back-inner'],
        minProgress: 0.65,
        message: `Roll-over walls interfere when W (${W} mm) < 1.5×H (${1.5 * H} mm) or L is too narrow.`
      }
    ],
    root: {
      id: 'base',
      label: 'BASE',
      outline: rectPoly(0, 0, L, W),
      children: [
        buildRollWallNode('front', 'FRONT', [[0, 0], [L, 0]], [0, L], 0, -1, H, S, hRoll, tab, inset),
        buildRollWallNode('back', 'BACK', [[0, W], [L, W]], [0, L], W, +1, H, S, hRoll, tab, inset),
        buildRollSideNode('left', 'LEFT', [[0, 0], [0, W]], [0, W], 0, -1, H, S, hRoll, tab, inset),
        buildRollSideNode('right', 'RIGHT', [[L, 0], [L, W]], [0, W], L, +1, H, S, hRoll, tab, inset)
      ]
    }
  };
}

function buildRollWallNode(prefix, label, hinge, [x0, x1], y0, dir, H, S, hRoll, tab, inset) {
  const y1 = y0 + dir * H;
  const y2 = y1 + dir * S;
  const y3 = y2 + dir * hRoll;
  const y4 = y3 + dir * tab;
  return {
    id: `${prefix}-outer`,
    label: `${label} OUTER`,
    hinge,
    maxAngleDeg: 90,
    stage: [0.0, 0.36],
    outline: rectPoly(x0, y0, x1, y1),
    children: [
      {
        id: `${prefix}-spine`,
        label: `${label} LEDGE`,
        hinge: [[x0, y1], [x1, y1]],
        maxAngleDeg: 90,
        stage: [0.34, 0.68],
        skipClash: true,
        outline: rectPoly(x0 + inset * 0.5, y1, x1 - inset * 0.5, y2),
        children: [
          {
            id: `${prefix}-inner`,
            label: `${label} INNER`,
            hinge: [[x0 + inset * 0.5, y2], [x1 - inset * 0.5, y2]],
            maxAngleDeg: 90,
            stage: [0.60, 0.92],
            allowTouch: ['base', 'left-inner', 'right-inner'],
            outline: rectPoly(x0 + inset, y2, x1 - inset, y3),
            children: [
              {
                id: `${prefix}-tab`,
                label: `${label} TAB`,
                hinge: [[x0 + inset + 6, y3], [x1 - inset - 6, y3]],
                maxAngleDeg: -90,
                stage: [0.82, 1.0],
                allowTouch: ['base'],
                skipClash: true,
                outline: rectPoly(x0 + inset + 8, y3, x1 - inset - 8, y4)
              }
            ]
          }
        ]
      }
    ]
  };
}

function buildRollSideNode(prefix, label, hinge, [y0, y1], x0, dir, H, S, hRoll, tab, inset) {
  const x1 = x0 + dir * H;
  const x2 = x1 + dir * S;
  const x3 = x2 + dir * hRoll;
  const x4 = x3 + dir * tab;
  return {
    id: `${prefix}-outer`,
    label: `${label} OUTER`,
    hinge,
    maxAngleDeg: 90,
    stage: [0.0, 0.36],
    outline: rectPoly(x0, y0, x1, y1),
    children: [
      {
        id: `${prefix}-spine`,
        label: `${label} LEDGE`,
        hinge: [[x1, y0], [x1, y1]],
        maxAngleDeg: 90,
        stage: [0.34, 0.68],
        skipClash: true,
        outline: rectPoly(x1, y0 + inset * 0.5, x2, y1 - inset * 0.5),
        children: [
          {
            id: `${prefix}-inner`,
            label: `${label} INNER`,
            hinge: [[x2, y0 + inset * 0.5], [x2, y1 - inset * 0.5]],
            maxAngleDeg: 90,
            stage: [0.60, 0.92],
            allowTouch: ['base', 'front-inner', 'back-inner'],
            outline: rectPoly(x2, y0 + inset, x3, y1 - inset),
            children: [
              {
                id: `${prefix}-tab`,
                label: `${label} TAB`,
                hinge: [[x3, y0 + inset + 6], [x3, y1 - inset - 6]],
                maxAngleDeg: -90,
                stage: [0.82, 1.0],
                allowTouch: ['base'],
                skipClash: true,
                outline: rectPoly(x3, y0 + inset + 8, x4, y1 - inset - 8)
              }
            ]
          }
        ]
      }
    ]
  };
}

// 6. TRAY DOUBLE WALL (Simplex Webbed Corner)
export function buildTrayDoubleWallRig(v) {
  const L = Math.max(30, Number(v.L) || 270);
  const W = Math.max(30, Number(v.W) || 255);
  const H = Math.max(12, Number(v.H) || 37);

  const hIn = Math.max(8, H - 0.8);
  const lip = Math.min(15, L * 0.25, W * 0.25);
  const webLen = Math.min(H * 0.85, L * 0.48, W * 0.48);

  return {
    caliperDefault: 0.5,
    checks: [
      {
        violated: L < 1.5 * H || W < 1.5 * H,
        panels: ['web-fl', 'web-fr', 'web-bl', 'web-br'],
        minProgress: 0.5,
        message: `Corner webs overlap when L (${L}) or W (${W}) is below 1.5×H (${(1.5 * H).toFixed(1)} mm).`
      }
    ],
    root: {
      id: 'base',
      label: 'BASE',
      outline: rectPoly(0, 0, L, W),
      children: [
        {
          id: 'front-outer',
          label: 'FRONT OUTER',
          hinge: [[0, 0], [L, 0]],
          maxAngleDeg: 90,
          stage: [0.0, 0.40],
          outline: rectPoly(0, -H, L, 0),
          children: [
            {
              id: 'web-fl',
              label: 'CORNER WEB FL',
              hinge: [[0, -H], [0, 0]],
              maxAngleDeg: 90,
              stage: [0.18, 0.55],
              allowTouch: ['left-outer', 'left-inner'],
              outline: [[0, 0], [0, -H], [-webLen, -H * 0.85], [-webLen * 0.5, 0]]
            },
            {
              id: 'web-fr',
              label: 'CORNER WEB FR',
              hinge: [[L, -H], [L, 0]],
              maxAngleDeg: 90,
              stage: [0.18, 0.55],
              allowTouch: ['right-outer', 'right-inner'],
              outline: [[L, 0], [L, -H], [L + webLen, -H * 0.85], [L + webLen * 0.5, 0]]
            },
            {
              id: 'front-inner',
              label: 'FRONT INNER',
              hinge: [[1.5, -H], [L - 1.5, -H]],
              maxAngleDeg: 180,
              stage: [0.50, 0.90],
              allowTouch: ['base', 'front-outer', 'left-inner', 'right-inner'],
              outline: rectPoly(1.5, -H - hIn, L - 1.5, -H),
              children: [
                {
                  id: 'front-lip',
                  label: 'FRONT FLOOR LIP',
                  hinge: [[2, -H - hIn], [L - 2, -H - hIn]],
                  maxAngleDeg: -90,
                  stage: [0.78, 1.0],
                  skipClash: true,
                  outline: rectPoly(3, -H - hIn - lip, L - 3, -H - hIn)
                }
              ]
            }
          ]
        },
        {
          id: 'back-outer',
          label: 'BACK OUTER',
          hinge: [[0, W], [L, W]],
          maxAngleDeg: 90,
          stage: [0.0, 0.40],
          outline: rectPoly(0, W, L, W + H),
          children: [
            {
              id: 'web-bl',
              label: 'CORNER WEB BL',
              hinge: [[0, W], [0, W + H]],
              maxAngleDeg: 90,
              stage: [0.18, 0.55],
              allowTouch: ['left-outer', 'left-inner'],
              outline: [[0, W], [0, W + H], [-webLen, W + H * 0.85], [-webLen * 0.5, W]]
            },
            {
              id: 'web-br',
              label: 'CORNER WEB BR',
              hinge: [[L, W], [L, W + H]],
              maxAngleDeg: 90,
              stage: [0.18, 0.55],
              allowTouch: ['right-outer', 'right-inner'],
              outline: [[L, W], [L, W + H], [L + webLen, W + H * 0.85], [L + webLen * 0.5, W]]
            },
            {
              id: 'back-inner',
              label: 'BACK INNER',
              hinge: [[1.5, W + H], [L - 1.5, W + H]],
              maxAngleDeg: 180,
              stage: [0.50, 0.90],
              allowTouch: ['base', 'back-outer', 'left-inner', 'right-inner'],
              outline: rectPoly(1.5, W + H, L - 1.5, W + H + hIn),
              children: [
                {
                  id: 'back-lip',
                  label: 'BACK FLOOR LIP',
                  hinge: [[2, W + H + hIn], [L - 2, W + H + hIn]],
                  maxAngleDeg: -90,
                  stage: [0.78, 1.0],
                  skipClash: true,
                  outline: rectPoly(3, W + H + hIn, L - 3, W + H + hIn + lip)
                }
              ]
            }
          ]
        },
        {
          id: 'left-outer',
          label: 'LEFT OUTER',
          hinge: [[0, 0], [0, W]],
          maxAngleDeg: 90,
          stage: [0.05, 0.42],
          outline: rectPoly(-H, 0, 0, W),
          children: [
            {
              id: 'left-inner',
              label: 'LEFT INNER',
              hinge: [[-H, 2], [-H, W - 2]],
              maxAngleDeg: 180,
              stage: [0.55, 0.94],
              allowTouch: ['base', 'left-outer', 'web-fl', 'web-bl', 'front-inner', 'back-inner'],
              outline: rectPoly(-H - hIn, 2, -H, W - 2),
              children: [
                {
                  id: 'left-lip',
                  label: 'LEFT FLOOR LIP',
                  hinge: [[-H - hIn, 3], [-H - hIn, W - 3]],
                  maxAngleDeg: -90,
                  stage: [0.80, 1.0],
                  skipClash: true,
                  outline: rectPoly(-H - hIn - lip, 4, -H - hIn, W - 4)
                }
              ]
            }
          ]
        },
        {
          id: 'right-outer',
          label: 'RIGHT OUTER',
          hinge: [[L, 0], [L, W]],
          maxAngleDeg: 90,
          stage: [0.05, 0.42],
          outline: rectPoly(L, 0, L + H, W),
          children: [
            {
              id: 'right-inner',
              label: 'RIGHT INNER',
              hinge: [[L + H, 2], [L + H, W - 2]],
              maxAngleDeg: 180,
              stage: [0.55, 0.94],
              allowTouch: ['base', 'right-outer', 'web-fr', 'web-br', 'front-inner', 'back-inner'],
              outline: rectPoly(L + H, 2, L + H + hIn, W - 2),
              children: [
                {
                  id: 'right-lip',
                  label: 'RIGHT FLOOR LIP',
                  hinge: [[L + H + hIn, 3], [L + H + hIn, W - 3]],
                  maxAngleDeg: -90,
                  stage: [0.80, 1.0],
                  skipClash: true,
                  outline: rectPoly(L + H + hIn, 4, L + H + hIn + lip, W - 4)
                }
              ]
            }
          ]
        }
      ]
    }
  };
}

// 7. TRAY HOLLOW WALL (Glue-less Roll-Over Rim Frame Box)
export function buildTrayHollowWallRig(v) {
  const L = Math.max(40, Number(v.L) || 250);
  const W = Math.max(30, Number(v.W) || 130);
  const H = Math.max(15, Number(v.H) || 40);
  const T = Math.max(4, Number(v.rim) || 7);

  const baseL = L + 2 * T;
  const baseW = W + 2 * T;
  const foot = Math.min(12, L * 0.18, W * 0.18);

  return {
    caliperDefault: 0.45,
    checks: [
      {
        violated: 2 * T >= W - 6 || 2 * T >= L - 6,
        panels: ['front-rim', 'back-rim', 'left-rim', 'right-rim'],
        minProgress: 0.5,
        message: `Rim Width (${T} mm × 2) closes off inner tray cavity (${W} × ${L} mm).`
      },
      {
        violated: L < 1.5 * H || W < 1.5 * H,
        panels: ['front-inner', 'back-inner', 'left-inner', 'right-inner'],
        minProgress: 0.65,
        message: `Hollow wall corner gussets interfere when L (${L}) or W (${W}) < 1.5×H (${(1.5 * H).toFixed(1)} mm).`
      }
    ],
    root: {
      id: 'base',
      label: 'OUTER BASE',
      outline: rectPoly(0, 0, baseL, baseW),
      children: [
        buildRollWallNode('front', 'FRONT', [[0, 0], [baseL, 0]], [0, baseL], 0, -1, H, T, H - 1, foot, T),
        buildRollWallNode('back', 'BACK', [[0, baseW], [baseL, baseW]], [0, baseL], baseW, +1, H, T, H - 1, foot, T),
        buildRollSideNode('left', 'LEFT', [[0, 0], [0, baseW]], [0, baseW], 0, -1, H - 1, T, H - 2, foot, T),
        buildRollSideNode('right', 'RIGHT', [[baseL, 0], [baseL, baseW]], [0, baseW], baseL, +1, H - 1, T, H - 2, foot, T)
      ]
    }
  };
}
