/**
 * MAHAFOLD â€” Precision UX Module
 * 1. Drafting Crosshair (auto-hidden on generator/canvas/dialogs/inputs)
 * 2. Interactive Vertical Scroll-Ruler Scrubber (drag + vernier hover)
 * 3. Experimental Right-Click Radial Gesture Menu & Right-Click Scroll Picker
 * 4. Quick-Jump Command Palette (Ctrl+K)
 */

import { animateDialogIn, prefersReducedMotion } from './motion.js';

const GESTURE_STORAGE_KEY = 'mahafold_gesture_enabled';

function isEditorViewVisible() {
  const ed = document.getElementById('view-editor');
  if (ed && !ed.hidden) return true;
  if (document.body.classList.contains('is-editor-view')) return true;
  const h = window.location.hash || '';
  return /^#\/dieline\/.+/.test(h);
}

function isAnyDialogOpen() {
  return Boolean(document.querySelector('dialog[open]'));
}

function isExcludedTarget(target) {
  if (!target || !(target instanceof Element)) return false;
  return Boolean(
    target.closest('input, textarea, select, iframe, .canvas-area, .canvas-3d-stage, [contenteditable="true"]')
  );
}

/**
 * 1. Full-Viewport Drafting Crosshair
 */
export function initDraftingCrosshair() {
  const root = document.getElementById('maha-crosshair');
  const vLine = document.getElementById('maha-crosshair-v');
  const hLine = document.getElementById('maha-crosshair-h');
  const coord = document.getElementById('maha-crosshair-coord');
  if (!root || !vLine || !hLine || !coord) return { hide: () => {} };

  if (
    prefersReducedMotion() ||
    (window.matchMedia && window.matchMedia('(pointer: coarse)').matches)
  ) {
    root.classList.add('is-hidden');
    return { hide: () => {} };
  }

  let px = -100;
  let py = -100;
  let rafId = 0;
  let visible = false;

  const hide = () => {
    visible = false;
    root.classList.add('is-hidden');
  };

  const render = () => {
    rafId = 0;
    if (!visible) return;
    vLine.style.transform = `translate3d(${px}px, 0, 0)`;
    hLine.style.transform = `translate3d(0, ${py}px, 0)`;
    const cx = px + 10 + 78 > window.innerWidth ? px - 82 : px + 10;
    const cy = py + 10 + 20 > window.innerHeight ? py - 24 : py + 10;
    coord.style.transform = `translate3d(${cx}px, ${cy}px, 0)`;
    coord.textContent = `${String(Math.round(px)).padStart(3, '0')} Ã— ${String(Math.round(py)).padStart(3, '0')}`;
  };

  window.addEventListener('pointermove', e => {
    if (e.pointerType === 'touch') {
      hide();
      return;
    }
    if (isEditorViewVisible() || isAnyDialogOpen() || isExcludedTarget(e.target)) {
      hide();
      return;
    }
    px = e.clientX;
    py = e.clientY;
    if (!visible) {
      visible = true;
      root.classList.remove('is-hidden');
    }
    if (!rafId) {
      rafId = requestAnimationFrame(render);
    }
  }, { passive: true });

  document.addEventListener('mouseleave', hide);
  window.addEventListener('blur', hide);
  window.addEventListener('hashchange', () => {
    if (isEditorViewVisible()) hide();
  });

  return { hide };
}

/**
 * 2. Interactive Vertical Scroll-Ruler Scrubber (Drag + Vernier Hover)
 */
export function bindInteractiveRuler({ trackEl, scrollPaneEl, carriageEl }) {
  if (!trackEl || !scrollPaneEl || !carriageEl) {
    return { syncCarriage: () => {} };
  }

  const syncCarriage = () => {
    const maxScroll = Math.max(0, scrollPaneEl.scrollHeight - scrollPaneEl.clientHeight);
    const ratio = maxScroll > 0 ? Math.min(1, Math.max(0, scrollPaneEl.scrollTop / maxScroll)) : 0;
    const maxY = Math.max(0, trackEl.clientHeight - carriageEl.offsetHeight);
    carriageEl.style.transform = `translateY(${Math.round(ratio * maxY)}px)`;
  };

  scrollPaneEl.addEventListener('scroll', () => {
    requestAnimationFrame(syncCarriage);
  }, { passive: true });

  let pointerActive = false;
  let dragging = false;
  let startY = 0;

  const scrubToClientY = (clientY) => {
    const rect = trackEl.getBoundingClientRect();
    if (rect.height <= 0) return;
    const ratio = Math.min(1, Math.max(0, (clientY - rect.top) / rect.height));
    const maxScroll = Math.max(0, scrollPaneEl.scrollHeight - scrollPaneEl.clientHeight);
    scrollPaneEl.scrollTop = ratio * maxScroll;
    syncCarriage();
  };

  const applyVernierHover = (clientY) => {
    const stops = trackEl.querySelectorAll('.ruler-stop');
    stops.forEach(stop => {
      const tick = stop.querySelector('.ruler-stop-tick');
      if (!tick) return;
      const r = stop.getBoundingClientRect();
      const center = r.top + r.height / 2;
      const dist = Math.abs(clientY - center);
      const isAct = stop.classList.contains('is-active');
      if (dist < 64) {
        const boost = Math.round((1 - dist / 64) * 12);
        tick.style.width = `${(isAct ? 26 : 18) + boost}px`;
      } else {
        tick.style.width = '';
      }
    });
  };

  const clearVernierHover = () => {
    trackEl.querySelectorAll('.ruler-stop-tick').forEach(tick => {
      tick.style.width = '';
    });
  };

  trackEl.addEventListener('pointerdown', e => {
    if (e.button !== 0) return;
    pointerActive = true;
    startY = e.clientY;
    const startedOnStop = Boolean(e.target.closest('.ruler-stop'));
    if (!startedOnStop) {
      dragging = true;
      trackEl.classList.add('is-scrubbing');
      trackEl.setPointerCapture?.(e.pointerId);
      scrubToClientY(e.clientY);
    }
  });

  trackEl.addEventListener('pointermove', e => {
    applyVernierHover(e.clientY);
    if (!pointerActive) return;
    if (!dragging && Math.abs(e.clientY - startY) > 5) {
      dragging = true;
      trackEl.classList.add('is-scrubbing');
      trackEl.setPointerCapture?.(e.pointerId);
    }
    if (dragging) {
      scrubToClientY(e.clientY);
    }
  });

  const endDrag = () => {
    pointerActive = false;
    if (dragging) {
      dragging = false;
      trackEl.classList.remove('is-scrubbing');
    }
  };

  trackEl.addEventListener('pointerup', endDrag);
  trackEl.addEventListener('pointercancel', endDrag);
  trackEl.addEventListener('pointerleave', () => {
    if (!dragging) clearVernierHover();
  });

  trackEl.addEventListener('wheel', e => {
    e.preventDefault();
    scrollPaneEl.scrollTop += e.deltaY;
    syncCarriage();
  }, { passive: false });

  window.addEventListener('resize', syncCarriage, { passive: true });
  requestAnimationFrame(syncCarriage);

  return { syncCarriage };
}

/**
 * 3. Experimental Right-Click 5-Sector SVG Radial Pie Menu & Scroll List Picker
 */
const SVG_NS = 'http://www.w3.org/2000/svg';

function polarToXY(r, deg) {
  const rad = (deg * Math.PI) / 180;
  return { x: r * Math.cos(rad), y: r * Math.sin(rad) };
}

function buildWedgePath(rInner, rOuter, startDeg, endDeg) {
  const p1 = polarToXY(rOuter, startDeg);
  const p2 = polarToXY(rOuter, endDeg);
  const p3 = polarToXY(rInner, endDeg);
  const p4 = polarToXY(rInner, startDeg);
  const largeArc = endDeg - startDeg > 180 ? 1 : 0;
  return [
    `M ${p1.x.toFixed(2)} ${p1.y.toFixed(2)}`,
    `A ${rOuter} ${rOuter} 0 ${largeArc} 1 ${p2.x.toFixed(2)} ${p2.y.toFixed(2)}`,
    `L ${p3.x.toFixed(2)} ${p3.y.toFixed(2)}`,
    `A ${rInner} ${rInner} 0 ${largeArc} 0 ${p4.x.toFixed(2)} ${p4.y.toFixed(2)}`,
    'Z'
  ].join(' ');
}

function buildArcPath(r, startDeg, endDeg) {
  const p1 = polarToXY(r, startDeg);
  const p2 = polarToXY(r, endDeg);
  const largeArc = endDeg - startDeg > 180 ? 1 : 0;
  return `M ${p1.x.toFixed(2)} ${p1.y.toFixed(2)} A ${r} ${r} 0 ${largeArc} 1 ${p2.x.toFixed(2)} ${p2.y.toFixed(2)}`;
}

export function initRightClickGestures({ showStatus, getRadialSectors, getActiveListItems }) {
  const radialEl = document.getElementById('maha-rmb-radial');
  const radialSvg = document.getElementById('maha-rmb-svg');
  const pickerEl = document.getElementById('maha-rmb-picker');
  const pickerListEl = document.getElementById('rmb-picker-list');
  const pickerCountEl = document.getElementById('rmb-picker-count');
  const pickerMeterFill = document.getElementById('rmb-picker-meter-fill');
  const toggleBtns = Array.from(document.querySelectorAll('.js-gesture-toggle'));
  const hintEl = document.getElementById('hub-gesture-hint');

  if (!radialEl || !radialSvg || !pickerEl) return { isEnabled: () => false };

  let enabled = true;
  try {
    const saved = localStorage.getItem(GESTURE_STORAGE_KEY);
    if (saved === 'false') enabled = false;
  } catch {
    enabled = true;
  }

  const syncToggleUI = () => {
    toggleBtns.forEach(btn => {
      btn.setAttribute('aria-pressed', enabled ? 'true' : 'false');
      const span = btn.querySelector('span');
      if (span) span.textContent = enabled ? 'LAB: RMB ON' : 'LAB: RMB OFF';
    });
    if (hintEl) {
      hintEl.classList.toggle('is-hidden', !enabled);
    }
  };

  toggleBtns.forEach(btn => {
    btn.addEventListener('click', () => {
      enabled = !enabled;
      try {
        localStorage.setItem(GESTURE_STORAGE_KEY, String(enabled));
      } catch {
        // ignore storage errors
      }
      syncToggleUI();
      showStatus?.(enabled ? 'Experimental Right-Click Gestures ON' : 'Experimental Right-Click Gestures OFF');
    });
  });
  syncToggleUI();

  let rmbHeld = false;
  let stickyRadialOpen = false;
  let startX = 0;
  let startY = 0;
  let activeSectors = [];
  let armedIdx = -1;
  let pointerAngle = 0;
  let pickerMode = false;
  let pickerItems = [];
  let pickerIdx = 0;

  const rotatePointerTo = (targetDeg, isArmed) => {
    const pointerEl = radialSvg.querySelector('#rmb-knob-pointer');
    if (!pointerEl) return;
    if (targetDeg === null) {
      pointerEl.style.opacity = '0';
      pointerEl.classList.remove('is-armed');
      return;
    }
    const targetRot = targetDeg + 90;
    const delta = (((targetRot - pointerAngle) % 360) + 540) % 360 - 180;
    pointerAngle += delta;
    pointerEl.style.opacity = '1';
    pointerEl.style.transform = `rotate(${pointerAngle.toFixed(1)}deg)`;
    pointerEl.classList.toggle('is-armed', Boolean(isArmed));
  };

  const updateArmedVisual = (nextIdx) => {
    armedIdx = nextIdx;
    const wedges = radialSvg.querySelectorAll('.rmb-wedge');
    let targetDeg = null;
    let currentDeg = null;

    wedges.forEach((g, idx) => {
      const armed = idx === armedIdx;
      g.classList.toggle('is-armed', armed);
      const midDeg = Number(g.dataset.midDeg);
      if (armed && Number.isFinite(midDeg)) targetDeg = midDeg;
      if (g.classList.contains('is-current') && Number.isFinite(midDeg)) currentDeg = midDeg;
    });

    const centerText = radialSvg.querySelector('#rmb-center-readout');
    if (armedIdx >= 0) {
      rotatePointerTo(targetDeg, true);
      if (centerText) centerText.textContent = String(armedIdx + 1).padStart(2, '0');
    } else {
      rotatePointerTo(currentDeg, false);
      if (centerText) centerText.textContent = 'NAV';
    }
  };

  const hideAll = () => {
    rmbHeld = false;
    stickyRadialOpen = false;
    pickerMode = false;
    pickerItems = [];
    updateArmedVisual(-1);
    radialEl.classList.add('is-hidden');
    pickerEl.classList.add('is-hidden');
  };

  const renderRadialSectors = (sectors) => {
    activeSectors = Array.isArray(sectors) ? sectors : [];
    radialSvg.innerHTML = '';
    const count = activeSectors.length || 5;
    const stepDeg = 360 / count;
    const baseStart = -90 - stepDeg / 2;

    // 1. Unified outer dial housing
    const chassis = document.createElementNS(SVG_NS, 'circle');
    chassis.setAttribute('class', 'rmb-dial-chassis');
    chassis.setAttribute('cx', '0');
    chassis.setAttribute('cy', '0');
    chassis.setAttribute('r', '154');
    radialSvg.appendChild(chassis);

    // 2. Precision 60-tick outer scale (Braun T3 / tuning dial cue)
    const tickGroup = document.createElementNS(SVG_NS, 'g');
    for (let i = 0; i < 60; i++) {
      const deg = -90 + i * 6;
      const isMajor = i % 5 === 0;
      const p1 = polarToXY(isMajor ? 142 : 146, deg);
      const p2 = polarToXY(151, deg);
      const tick = document.createElementNS(SVG_NS, 'line');
      tick.setAttribute('class', isMajor ? 'rmb-dial-tick rmb-dial-tick--major' : 'rmb-dial-tick');
      tick.setAttribute('x1', p1.x.toFixed(2));
      tick.setAttribute('y1', p1.y.toFixed(2));
      tick.setAttribute('x2', p2.x.toFixed(2));
      tick.setAttribute('y2', p2.y.toFixed(2));
      tickGroup.appendChild(tick);
    }
    radialSvg.appendChild(tickGroup);

    // 3. Flush geometric sectors
    activeSectors.forEach((sec, idx) => {
      const sDeg = baseStart + idx * stepDeg;
      const eDeg = sDeg + stepDeg;
      const midDeg = (sDeg + eDeg) / 2;

      const g = document.createElementNS(SVG_NS, 'g');
      g.setAttribute('class', `rmb-wedge${sec.isCurrent ? ' is-current' : ''}`);
      g.dataset.sectorIdx = String(idx);
      g.dataset.midDeg = String(midDeg);

      const facePath = document.createElementNS(SVG_NS, 'path');
      facePath.setAttribute('class', 'rmb-wedge-face');
      facePath.setAttribute('d', buildWedgePath(46, 138, sDeg, eDeg));
      g.appendChild(facePath);

      const arcPath = document.createElementNS(SVG_NS, 'path');
      arcPath.setAttribute('class', 'rmb-wedge-arc');
      arcPath.setAttribute('d', buildArcPath(136.2, sDeg + 2.5, eDeg - 2.5));
      g.appendChild(arcPath);

      // Functional status dot for active route
      const pipPos = polarToXY(126, midDeg);
      const pip = document.createElementNS(SVG_NS, 'circle');
      pip.setAttribute('class', 'rmb-wedge-pip');
      pip.setAttribute('cx', pipPos.x.toFixed(1));
      pip.setAttribute('cy', pipPos.y.toFixed(1));
      pip.setAttribute('r', '3');
      g.appendChild(pip);

      // Monospace index number (01 - 05)
      const idxPos = polarToXY(62, midDeg);
      const idxText = document.createElementNS(SVG_NS, 'text');
      idxText.setAttribute('class', 'rmb-wedge-index');
      idxText.setAttribute('x', idxPos.x.toFixed(1));
      idxText.setAttribute('y', idxPos.y.toFixed(1));
      idxText.textContent = String(idx + 1).padStart(2, '0');
      g.appendChild(idxText);

      // Sector label
      const lblPos = polarToXY(97, midDeg);
      const text = document.createElementNS(SVG_NS, 'text');
      text.setAttribute('class', 'rmb-wedge-label');
      text.setAttribute('x', lblPos.x.toFixed(1));
      text.setAttribute('y', lblPos.y.toFixed(1));

      const lines = Array.isArray(sec.lines) ? sec.lines : [sec.label || ''];
      const lineH = 12.5;
      const startDy = -((lines.length - 1) * lineH) / 2 + 3.5;
      lines.forEach((ln, li) => {
        const tspan = document.createElementNS(SVG_NS, 'tspan');
        tspan.setAttribute('x', lblPos.x.toFixed(1));
        tspan.setAttribute('dy', li === 0 ? String(startDy) : String(lineH));
        tspan.textContent = ln;
        text.appendChild(tspan);
      });
      g.appendChild(text);

      g.addEventListener('mouseenter', () => {
        if (stickyRadialOpen) updateArmedVisual(idx);
      });
      g.addEventListener('mouseleave', () => {
        if (stickyRadialOpen && armedIdx === idx) updateArmedVisual(-1);
      });
      g.addEventListener('click', e => {
        e.stopPropagation();
        const chosen = activeSectors[idx];
        hideAll();
        chosen?.onSelect?.();
      });

      radialSvg.appendChild(g);
    });

    // Outer inner-bezel hairline separating sectors from tick ring
    const bezelRing = document.createElementNS(SVG_NS, 'circle');
    bezelRing.setAttribute('class', 'rmb-dial-bezel-ring');
    bezelRing.setAttribute('cx', '0');
    bezelRing.setAttribute('cy', '0');
    bezelRing.setAttribute('r', '138');
    radialSvg.appendChild(bezelRing);

    // 4. Recessed groove & central rotary knob
    const recess = document.createElementNS(SVG_NS, 'circle');
    recess.setAttribute('class', 'rmb-center-recess');
    recess.setAttribute('cx', '0');
    recess.setAttribute('cy', '0');
    recess.setAttribute('r', '46');
    radialSvg.appendChild(recess);

    const centerCircle = document.createElementNS(SVG_NS, 'circle');
    centerCircle.setAttribute('class', 'rmb-center-circle');
    centerCircle.setAttribute('cx', '0');
    centerCircle.setAttribute('cy', '0');
    centerCircle.setAttribute('r', '38');
    centerCircle.addEventListener('click', e => {
      e.stopPropagation();
      hideAll();
    });
    radialSvg.appendChild(centerCircle);

    const centerRing = document.createElementNS(SVG_NS, 'circle');
    centerRing.setAttribute('class', 'rmb-center-ring');
    centerRing.setAttribute('cx', '0');
    centerRing.setAttribute('cy', '0');
    centerRing.setAttribute('r', '32');
    radialSvg.appendChild(centerRing);

    // Rotating pointer bar inside the rotary knob
    const pointerGroup = document.createElementNS(SVG_NS, 'g');
    pointerGroup.setAttribute('id', 'rmb-knob-pointer');
    pointerGroup.setAttribute('class', 'rmb-knob-pointer');

    const needle = document.createElementNS(SVG_NS, 'rect');
    needle.setAttribute('class', 'rmb-knob-needle');
    needle.setAttribute('x', '-1.5');
    needle.setAttribute('y', '-37');
    needle.setAttribute('width', '3');
    needle.setAttribute('height', '11');
    pointerGroup.appendChild(needle);
    radialSvg.appendChild(pointerGroup);

    const centerText = document.createElementNS(SVG_NS, 'text');
    centerText.setAttribute('id', 'rmb-center-readout');
    centerText.setAttribute('class', 'rmb-center-label');
    centerText.setAttribute('x', '0');
    centerText.setAttribute('y', '0');
    centerText.textContent = 'NAV';
    radialSvg.appendChild(centerText);

    // Initialize pointer to active page (if any)
    const curIdx = activeSectors.findIndex(s => s.isCurrent);
    if (curIdx >= 0) {
      const curMid = baseStart + curIdx * stepDeg + stepDeg / 2;
      pointerAngle = curMid + 90;
      pointerGroup.style.transform = `rotate(${pointerAngle.toFixed(1)}deg)`;
      pointerGroup.style.opacity = '1';
    } else {
      pointerAngle = 0;
      pointerGroup.style.opacity = '0';
    }
  };

  const clampPos = (x, y, padX, padY) => ({
    x: Math.min(window.innerWidth - padX, Math.max(padX, x)),
    y: Math.min(window.innerHeight - padY, Math.max(padY, y))
  });

  const renderPicker = () => {
    if (!pickerListEl) return;
    pickerListEl.innerHTML = '';
    const total = pickerItems.length;
    if (pickerCountEl) {
      pickerCountEl.textContent = `${String(pickerIdx + 1).padStart(2, '0')} / ${String(total).padStart(2, '0')}`;
    }
    if (pickerMeterFill) {
      const pct = total > 1 ? Math.round((pickerIdx / (total - 1)) * 100) : 100;
      pickerMeterFill.style.width = `${pct}%`;
    }
    const windowSize = 5;
    const half = Math.floor(windowSize / 2);
    let start = Math.max(0, pickerIdx - half);
    let end = Math.min(total, start + windowSize);
    if (end - start < windowSize) {
      start = Math.max(0, end - windowSize);
    }
    for (let i = start; i < end; i++) {
      const item = pickerItems[i];
      const row = document.createElement('div');
      row.className = `rmb-picker-row ${i === pickerIdx ? 'is-active' : ''}`;

      const idxSpan = document.createElement('span');
      idxSpan.className = 'rmb-picker-row-idx';
      idxSpan.textContent = String(i + 1).padStart(2, '0');

      const lbl = document.createElement('span');
      lbl.className = 'rmb-picker-row-lbl';
      lbl.textContent = item.label;

      const sub = document.createElement('span');
      sub.className = 'rmb-picker-row-sub';
      sub.textContent = item.sub || '';

      row.appendChild(idxSpan);
      row.appendChild(lbl);
      row.appendChild(sub);
      pickerListEl.appendChild(row);
    }
  };

  const canHandleRmb = (e) => {
    if (!enabled) return false;
    if (e.shiftKey) return false;
    if (isEditorViewVisible() || isAnyDialogOpen()) return false;
    if (isExcludedTarget(e.target)) return false;
    return true;
  };

  window.addEventListener('mousedown', e => {
    if (e.button === 0 && stickyRadialOpen && !e.target.closest('#maha-rmb-radial')) {
      hideAll();
      return;
    }
    if (e.button !== 2) return;
    if (!canHandleRmb(e)) return;

    const sectors = typeof getRadialSectors === 'function' ? getRadialSectors() : [];
    if (!sectors.length) return;

    rmbHeld = true;
    stickyRadialOpen = false;
    pickerMode = false;
    startX = e.clientX;
    startY = e.clientY;

    renderRadialSectors(sectors);
    updateArmedVisual(-1);

    const pos = clampPos(startX, startY, 168, 168);
    radialEl.style.left = `${pos.x}px`;
    radialEl.style.top = `${pos.y}px`;
    radialEl.classList.remove('is-hidden');
    pickerEl.classList.add('is-hidden');
  });

  window.addEventListener('mousemove', e => {
    if (!rmbHeld || pickerMode || activeSectors.length === 0) return;
    const dx = e.clientX - startX;
    const dy = e.clientY - startY;
    const dist = Math.hypot(dx, dy);
    if (dist < 28) {
      updateArmedVisual(-1);
      return;
    }
    const count = activeSectors.length;
    const stepDeg = 360 / count;
    const baseStart = -90 - stepDeg / 2;
    const deg = (Math.atan2(dy, dx) * 180) / Math.PI;
    const shifted = (((deg - baseStart) % 360) + 360) % 360;
    const idx = Math.min(count - 1, Math.floor(shifted / stepDeg));
    updateArmedVisual(idx);
  }, { passive: true });

  window.addEventListener('wheel', e => {
    if (!rmbHeld) return;
    const items = typeof getActiveListItems === 'function' ? getActiveListItems() : [];
    if (!items || items.length === 0) return;

    e.preventDefault();
    if (!pickerMode) {
      pickerMode = true;
      pickerItems = items;
      pickerIdx = 0;
      radialEl.classList.add('is-hidden');
      const pos = clampPos(startX, startY, 140, 120);
      pickerEl.style.left = `${Math.max(12, pos.x - 130)}px`;
      pickerEl.style.top = `${Math.max(12, pos.y - 90)}px`;
      pickerEl.classList.remove('is-hidden');
    } else {
      const step = e.deltaY > 0 ? 1 : -1;
      pickerIdx = (pickerIdx + step + pickerItems.length) % pickerItems.length;
    }
    renderPicker();
  }, { passive: false });

  window.addEventListener('mouseup', e => {
    if (e.button !== 2 || !rmbHeld) return;
    rmbHeld = false;

    if (pickerMode && pickerItems[pickerIdx]) {
      const chosen = pickerItems[pickerIdx];
      hideAll();
      chosen.onSelect?.();
      return;
    }

    if (armedIdx >= 0 && activeSectors[armedIdx]) {
      const chosen = activeSectors[armedIdx];
      hideAll();
      chosen.onSelect?.();
      return;
    }

    // Short right-click without drag -> keep radial menu open for click selection
    stickyRadialOpen = true;
  });

  window.addEventListener('contextmenu', e => {
    if (canHandleRmb(e)) {
      e.preventDefault();
    }
  });

  window.addEventListener('keydown', e => {
    if (e.key === 'Escape' && (rmbHeld || stickyRadialOpen || pickerMode)) {
      hideAll();
    }
  });

  window.addEventListener('blur', hideAll);
  window.addEventListener('hashchange', hideAll);

  return { isEnabled: () => enabled };
}

/**
 * 4. Quick-Jump Command Palette (Ctrl+K / Cmd+K)
 */
export function initCommandPalette({ getCommandItems }) {
  const dialog = document.getElementById('cmd-palette-dialog');
  const searchInp = document.getElementById('inp-cmd-search');
  const listEl = document.getElementById('cmd-palette-list');
  const countEl = document.getElementById('cmd-palette-count');
  const closeBtn = document.getElementById('btn-cmd-close');
  if (!dialog || !searchInp || !listEl) return { open: () => {} };

  let filtered = [];
  let activeIdx = 0;

  const render = () => {
    const q = (searchInp.value || '').trim().toLowerCase();
    const all = typeof getCommandItems === 'function' ? getCommandItems() : [];
    filtered = q
      ? all.filter(it => `${it.title} ${it.meta} ${it.keywords || ''}`.toLowerCase().includes(q))
      : all;
    activeIdx = Math.min(activeIdx, Math.max(0, filtered.length - 1));
    if (countEl) countEl.textContent = `${filtered.length} ITEMS`;

    listEl.innerHTML = '';
    if (filtered.length === 0) {
      const empty = document.createElement('div');
      empty.className = 'k-micro k-muted';
      empty.style.padding = '16px';
      empty.textContent = 'No matching modules or templates.';
      listEl.appendChild(empty);
      return;
    }

    filtered.forEach((it, idx) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `cmd-item ${idx === activeIdx ? 'is-active' : ''}`;
      btn.setAttribute('role', 'option');
      btn.setAttribute('aria-selected', idx === activeIdx ? 'true' : 'false');

      const title = document.createElement('span');
      title.className = 'cmd-item-title';
      title.textContent = it.title;

      const meta = document.createElement('span');
      meta.className = 'cmd-item-meta';
      meta.textContent = it.meta || '';

      btn.appendChild(title);
      btn.appendChild(meta);
      btn.addEventListener('click', () => {
        dialog.close();
        it.onSelect?.();
      });
      listEl.appendChild(btn);
    });
  };

  const open = () => {
    searchInp.value = '';
    activeIdx = 0;
    render();
    if (!dialog.open) dialog.showModal();
    animateDialogIn(dialog);
    requestAnimationFrame(() => searchInp.focus());
  };

  closeBtn?.addEventListener('click', () => dialog.close());
  dialog.addEventListener('click', e => {
    if (e.target === dialog) dialog.close();
  });

  document.querySelectorAll('.js-cmd-open').forEach(btn => {
    btn.addEventListener('click', open);
  });

  searchInp.addEventListener('input', () => {
    activeIdx = 0;
    render();
  });

  searchInp.addEventListener('keydown', e => {
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      if (filtered.length) {
        activeIdx = (activeIdx + 1) % filtered.length;
        render();
        listEl.querySelector('.cmd-item.is-active')?.scrollIntoView({ block: 'nearest' });
      }
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      if (filtered.length) {
        activeIdx = (activeIdx - 1 + filtered.length) % filtered.length;
        render();
        listEl.querySelector('.cmd-item.is-active')?.scrollIntoView({ block: 'nearest' });
      }
    } else if (e.key === 'Enter') {
      e.preventDefault();
      const chosen = filtered[activeIdx];
      if (chosen) {
        dialog.close();
        chosen.onSelect?.();
      }
    }
  });

  window.addEventListener('keydown', e => {
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
      e.preventDefault();
      if (dialog.open) {
        dialog.close();
      } else {
        open();
      }
    }
  });

  return { open };
}
