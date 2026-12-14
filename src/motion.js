/**
 * MAHAFOLD â€” Anime.js v4 Motion Choreography
 * Non-blocking 3-step geometric M mark assembly (Page 1 spec),
 * dieline plot reveal, and tactile micro-interactions.
 * Respects prefers-reduced-motion.
 */

import {
  animate,
  createTimeline,
  stagger,
  svg,
  spring,
  utils
} from './vendor/anime.esm.min.js';

export function prefersReducedMotion() {
  return Boolean(
    typeof window !== 'undefined' &&
    window.matchMedia &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches
  );
}

function clearInlineProps(targets, props = ['transform', 'opacity']) {
  const list = Array.isArray(targets)
    ? targets
    : (targets instanceof NodeList ? Array.from(targets) : (targets ? [targets] : []));
  for (const el of list) {
    if (!el || !el.style) continue;
    for (const p of props) {
      el.style[p] = '';
    }
  }
}

function clearDrawableAttrs(els) {
  for (const el of els) {
    if (!el) continue;
    el.style.strokeDasharray = '';
    el.style.strokeDashoffset = '';
    el.removeAttribute('stroke-dasharray');
    el.removeAttribute('stroke-dashoffset');
    el.removeAttribute('pathLength');
  }
}

/**
 * Legacy non-blocking passthrough so any external caller never stalls.
 */
export async function bootWithLoader({ readyPromise = Promise.resolve(), onReveal = null } = {}) {
  const loader = typeof document !== 'undefined' ? document.getElementById('k-boot-loader') : null;
  if (loader) {
    loader.hidden = true;
    loader.remove();
  }
  if (typeof onReveal === 'function') onReveal();
  try {
    await readyPromise;
  } catch {
    // non-fatal hydration error
  }
}

/**
 * Page 1 Spec â€” 3-Step Interlocking Geometric "M" Monogram Animation:
 * Step 1: 3 chamfered bars appear separated as crisp wireframes (left up, middle top-right, right down).
 * Step 2: Bars slide & interlock into the unified M wireframe.
 * Step 3: Wireframe fills solid with currentColor.
 */
export function animateMahaMark(svgEl) {
  if (!svgEl) return;
  const p1 = svgEl.querySelector('.maha-p1');
  const p2 = svgEl.querySelector('.maha-p2');
  const p3 = svgEl.querySelector('.maha-p3');
  const parts = [p1, p2, p3].filter(Boolean);
  if (parts.length !== 3) return;

  utils.remove(parts);

  if (prefersReducedMotion()) {
    parts.forEach(p => {
      p.style.transform = '';
      p.style.fillOpacity = '1';
      p.style.strokeWidth = '0';
      p.style.opacity = '1';
    });
    return;
  }

  // Step 1 initial offsets matching Page 1 arrows (p1 moves down, p2 moves down-left, p3 moves up)
  utils.set(p1, { translateX: 0, translateY: -18, fillOpacity: 0, strokeWidth: 2, opacity: 0 });
  utils.set(p2, { translateX: 14, translateY: -14, fillOpacity: 0, strokeWidth: 2, opacity: 0 });
  utils.set(p3, { translateX: 0, translateY: 18, fillOpacity: 0, strokeWidth: 2, opacity: 0 });

  const tl = createTimeline({ defaults: { ease: 'outQuart' } });

  // Step 1 -> Step 2: Reveal wireframes & slide into interlocked M geometry
  tl.add(parts, {
    opacity: [0, 1],
    duration: 130,
    delay: stagger(35)
  }, 0);

  tl.add(parts, {
    translateX: 0,
    translateY: 0,
    duration: 300,
    delay: stagger(35),
    ease: 'outCubic'
  }, 55);

  // Step 2 -> Step 3: Solidify fill & release temporary construction stroke
  tl.add(parts, {
    fillOpacity: [0, 1],
    strokeWidth: [2, 0],
    duration: 200,
    ease: 'outQuad',
    onComplete: () => {
      parts.forEach(p => {
        p.style.transform = '';
        p.style.fillOpacity = '';
        p.style.strokeWidth = '';
        p.style.opacity = '';
      });
    }
  }, 330);
}

/**
 * Mechanical precision wordmark reveal for "MAHA" + "tools"
 */
export function animateMahaWordmark(titleEl, subtitleEl) {
  if (!titleEl || prefersReducedMotion()) return;
  const letters = Array.from(titleEl.querySelectorAll('.maha-letter'));
  if (letters.length === 0) return;

  utils.remove(letters);
  if (subtitleEl) utils.remove(subtitleEl);

  animate(letters, {
    opacity: [0, 1],
    y: [14, 0],
    duration: 320,
    delay: stagger(45, { start: 110 }),
    ease: 'outQuart',
    onComplete: () => clearInlineProps(letters)
  });

  if (subtitleEl) {
    animate(subtitleEl, {
      opacity: [0, 1],
      x: [-8, 0],
      duration: 280,
      delay: 280,
      ease: 'outCubic',
      onComplete: () => clearInlineProps(subtitleEl)
    });
  }
}

/**
 * Subtle hover micro-decode + pulse on MAHA brand lockup
 */
export function pulseMahaBrand(brandEl) {
  if (!brandEl || prefersReducedMotion()) return;
  const mark = brandEl.querySelector('#hub-maha-mark');
  const letters = Array.from(brandEl.querySelectorAll('.maha-letter'));
  if (mark) animateMahaMark(mark);
  if (letters.length > 0) {
    utils.remove(letters);
    animate(letters, {
      y: [0, -4, 0],
      duration: 260,
      delay: stagger(32),
      ease: 'outQuad',
      onComplete: () => clearInlineProps(letters)
    });
  }
}

/**
 * Staggers Hub launcher cards on initial reveal.
 */
export function animateHubEntrance() {
  if (prefersReducedMotion()) return;
  const mark = document.getElementById('hub-maha-mark');
  if (mark) animateMahaMark(mark);

  const title = document.getElementById('hub-maha-title');
  const subtitle = document.getElementById('hub-maha-subtitle');
  if (title) animateMahaWordmark(title, subtitle);

  const cards = Array.from(document.querySelectorAll('#view-hub .hub-card'));
  if (cards.length > 0) {
    utils.remove(cards);
    animate(cards, {
      opacity: [0, 1],
      y: [10, 0],
      duration: 260,
      delay: stagger(45, { start: 80 }),
      ease: 'outQuart',
      onComplete: () => clearInlineProps(cards)
    });
  }
}

export function animateCatalogWorkspaceIn() {
  if (prefersReducedMotion()) return;
  const cards = Array.from(document.querySelectorAll('#catalog-grid .cat-card:not(.is-hidden)')).slice(0, 16);
  if (cards.length === 0) return;
  utils.remove(cards);
  animate(cards, {
    opacity: [0, 1],
    y: [8, 0],
    duration: 220,
    delay: stagger(18),
    ease: 'outQuart',
    onComplete: () => clearInlineProps(cards)
  });
}

/**
 * Traces dieline `.cut` geometry using svg.createDrawable() while preserving
 * dashed `.fold` patterns (which are faded via opacity only).
 * Never mutates `#svg-canvas.style.transform`.
 */
export function animateDielinePlot(svgEl) {
  if (!svgEl || prefersReducedMotion()) return;

  const cutPaths = Array.from(svgEl.querySelectorAll('.cut'));
  const secondaryEls = Array.from(
    svgEl.querySelectorAll('.panel, .fold, .bleed-zone, .lbl, .dimline, .dimlbl, #KepalaGambar')
  );

  utils.remove([...cutPaths, ...secondaryEls]);

  if (cutPaths.length > 0 && cutPaths.length <= 60) {
    const drawables = svg.createDrawable(cutPaths);
    animate(drawables, {
      draw: ['0 0', '0 1'],
      duration: 380,
      delay: stagger(8, { from: 'first' }),
      ease: 'outCubic',
      onComplete: () => clearDrawableAttrs(cutPaths)
    });
  } else if (cutPaths.length > 60) {
    animate(cutPaths, {
      opacity: [0, 1],
      duration: 220,
      ease: 'outQuad',
      onComplete: () => clearInlineProps(cutPaths, ['opacity'])
    });
  }

  if (secondaryEls.length > 0) {
    animate(secondaryEls, {
      opacity: [0, 1],
      duration: 240,
      delay: 45,
      ease: 'outQuad',
      onComplete: () => clearInlineProps(secondaryEls, ['opacity'])
    });
  }
}

export function animateRecordSwitch(activeEl) {
  if (prefersReducedMotion()) return;
  const icon = activeEl?.querySelector('.bt-icon, svg');
  if (icon) {
    utils.remove(icon);
    animate(icon, {
      scale: [0.88, 1],
      duration: 280,
      ease: spring({ bounce: 0.3, duration: 280 }),
      onComplete: () => clearInlineProps(icon, ['transform'])
    });
  }
}

export function animateNumberReadout(el, targetNum) {
  if (!el || !Number.isFinite(targetNum)) return;
  if (prefersReducedMotion()) {
    el.textContent = String(Math.round(targetNum));
    return;
  }
  const prev = Number(el.dataset.lastAnimNum);
  const start = Number.isFinite(prev) ? prev : Math.max(0, Math.round(targetNum * 0.75));
  el.dataset.lastAnimNum = String(targetNum);
  if (Math.abs(start - targetNum) < 0.5) {
    el.textContent = String(Math.round(targetNum));
    return;
  }
  const obj = { val: start };
  utils.remove(obj);
  animate(obj, {
    val: targetNum,
    duration: 260,
    ease: 'outCubic',
    onUpdate: () => {
      el.textContent = String(Math.round(obj.val));
    },
    onComplete: () => {
      el.textContent = String(Math.round(targetNum));
    }
  });
}

export function animateTabPanelIn(panelEl) {
  if (!panelEl || prefersReducedMotion()) return;
  const sections = Array.from(panelEl.querySelectorAll('.section, .field-row')).slice(0, 10);
  if (sections.length === 0) return;
  utils.remove(sections);
  animate(sections, {
    y: [6, 0],
    opacity: [0, 1],
    duration: 200,
    delay: stagger(22),
    ease: 'outQuart',
    onComplete: () => clearInlineProps(sections)
  });
}

export function animateViewModeSwitch(mode) {
  if (prefersReducedMotion()) return;
  if (mode === '3d') {
    const hud = document.getElementById('fold-hud');
    if (hud && !hud.classList.contains('is-hidden')) {
      utils.remove(hud);
      animate(hud, {
        y: [8, 0],
        opacity: [0, 1],
        duration: 220,
        ease: 'outCubic',
        onComplete: () => clearInlineProps(hud)
      });
    }
  } else {
    animateDielinePlot(document.getElementById('svg-canvas'));
  }
}

export function animateDialogIn(dialogEl) {
  if (!dialogEl || prefersReducedMotion()) return;
  const inner = dialogEl.querySelector('.dieline-dialog-inner, .export-modal-inner, .dialog-body') || dialogEl;
  utils.remove(inner);
  animate(inner, {
    y: [8, 0],
    opacity: [0, 1],
    duration: 180,
    ease: 'outQuart',
    onComplete: () => clearInlineProps(inner)
  });
}

let filterAnimDebounce = null;
export function animateCatalogFilter() {
  if (prefersReducedMotion()) return;
  if (filterAnimDebounce) clearTimeout(filterAnimDebounce);
  filterAnimDebounce = setTimeout(() => {
    const visible = Array.from(document.querySelectorAll('#catalog-grid .cat-card:not(.is-hidden)')).slice(0, 16);
    if (visible.length === 0) return;
    utils.remove(visible);
    animate(visible, {
      opacity: [0.6, 1],
      y: [4, 0],
      duration: 160,
      delay: stagger(14),
      ease: 'outQuad',
      onComplete: () => clearInlineProps(visible)
    });
  }, 45);
}

/* ---------- Studio Motion Exports ---------- */
export function animateStudioWorkspaceIn() {
  if (prefersReducedMotion()) return;
  const header = document.querySelectorAll('.st-topbar');
  const railBtns = Array.from(document.querySelectorAll('#left-icon-rail .st-rail-btn'));
  const drawer = document.querySelectorAll('#st-left-drawer');
  const pills = document.querySelectorAll('.floating-pill');
  const inspectorItems = Array.from(document.querySelectorAll('#inspector-body > *')).slice(0, 8);

  const all = [...header, ...railBtns, ...drawer, ...pills, ...inspectorItems];
  if (all.length === 0) return;
  utils.remove(all);

  const tl = createTimeline({ defaults: { ease: 'outQuart' } });
  if (header.length > 0) {
    tl.add(header, { opacity: [0, 1], y: [-6, 0], duration: 200, onComplete: () => clearInlineProps(header) }, 0);
  }
  if (railBtns.length > 0) {
    tl.add(railBtns, { opacity: [0, 1], x: [-6, 0], duration: 200, delay: stagger(24), onComplete: () => clearInlineProps(railBtns) }, 20);
  }
  if (drawer.length > 0) {
    tl.add(drawer, { opacity: [0, 1], x: [-6, 0], duration: 220, onComplete: () => clearInlineProps(drawer) }, 35);
  }
  if (pills.length > 0) {
    tl.add(pills, { opacity: [0, 1], duration: 220, delay: stagger(32), onComplete: () => clearInlineProps(pills, ['opacity']) }, 55);
  }
  if (inspectorItems.length > 0) {
    tl.add(inspectorItems, { opacity: [0, 1], y: [6, 0], duration: 220, delay: stagger(28), onComplete: () => clearInlineProps(inspectorItems) }, 45);
  }
}

export function animateStudioPlot() {
  if (prefersReducedMotion()) return;
  const root = document.getElementById('studio-svg');
  if (!root) return;

  const cutPaths = Array.from(root.querySelectorAll('.st-cut'));
  const secondaryEls = Array.from(
    root.querySelectorAll('.st-panel, .st-fold, .st-bleed, .st-lbl, .st-dim, .st-dimt')
  ).slice(0, 120);

  utils.remove([...cutPaths, ...secondaryEls]);

  if (cutPaths.length > 0 && cutPaths.length <= 50) {
    animate(svg.createDrawable(cutPaths), {
      draw: ['0 0', '0 1'],
      duration: 380,
      delay: stagger(12),
      ease: 'outCubic',
      onComplete: () => clearDrawableAttrs(cutPaths)
    });
  } else if (cutPaths.length > 50) {
    animate(cutPaths, {
      opacity: [0, 1],
      duration: 220,
      ease: 'outQuad',
      onComplete: () => clearInlineProps(cutPaths, ['opacity'])
    });
  }
  if (secondaryEls.length > 0) {
    animate(secondaryEls, {
      opacity: [0, 1],
      duration: 240,
      delay: 35,
      ease: 'outQuad',
      onComplete: () => clearInlineProps(secondaryEls, ['opacity'])
    });
  }
}

export function animateStudioTabChange(panelId) {
  if (prefersReducedMotion() || !panelId) return;
  if (panelId === 'view-panel-stress') {
    const cards = Array.from(document.querySelectorAll('#stress-grid-container .stress-card'));
    if (cards.length > 0) {
      utils.remove(cards);
      animate(cards, {
        opacity: [0, 1],
        y: [8, 0],
        duration: 240,
        delay: stagger(30, { grid: [3, 2], from: 'first' }),
        ease: 'outQuart',
        onComplete: () => clearInlineProps(cards)
      });
    }
  } else if (panelId === 'view-panel-code') {
    const pre = document.getElementById('code-preview-el');
    if (pre) {
      utils.remove(pre);
      animate(pre, {
        opacity: [0, 1],
        y: [6, 0],
        duration: 200,
        ease: 'outQuad',
        onComplete: () => clearInlineProps(pre)
      });
    }
  } else if (panelId === 'view-panel-canvas') {
    animateStudioPlot();
  }
}

export function animateStudioDrawerChange() {
  if (prefersReducedMotion()) return;
  const items = Array.from(document.querySelectorAll('#left-drawer-body > *')).slice(0, 12);
  if (items.length === 0) return;
  utils.remove(items);
  animate(items, {
    opacity: [0, 1],
    x: [-6, 0],
    duration: 180,
    delay: stagger(18),
    ease: 'outQuad',
    onComplete: () => clearInlineProps(items)
  });
}
