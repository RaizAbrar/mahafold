/**
 * Hold-to-Confirm Controller (Pure Logic + DOM Binder)
 * No top-level DOM dependencies so it is 100% unit-testable with a fake clock.
 */

export const DEFAULT_HOLD_MS = 1500;
const SHORT_PRESS_MS = 350;

/**
 * Pure state-machine controller for hold-to-confirm.
 * Can be driven manually in tests with a fake clock and manual tick() calls.
 *
 * @param {Object} opts
 * @param {number} [opts.duration=1500] Hold duration in ms
 * @param {Function} [opts.now] Clock function () => ms
 * @param {Function} [opts.onConfirm] Called at most once when hold reaches duration
 * @param {Function} [opts.onProgress] Called with (ratio 0..1, remainingSec)
 * @param {Function} [opts.onCancel] Called when released early
 * @param {Function} [opts.onShortPress] Called when released very quickly (<350ms)
 * @param {Function} [opts.onStart] Called when hold begins
 */
export function createHoldController(opts = {}) {
  const duration = opts.duration ?? DEFAULT_HOLD_MS;
  const nowFn = opts.now || (() => (typeof performance !== 'undefined' ? performance.now() : Date.now()));

  let holding = false;
  let completed = false;
  let startTime = 0;

  function getTime(t) {
    return typeof t === 'number' ? t : nowFn();
  }

  function start(t) {
    if (holding || completed) return false;
    holding = true;
    startTime = getTime(t);
    opts.onStart?.();
    opts.onProgress?.(0, Number((duration / 1000).toFixed(1)));
    return true;
  }

  function tick(t) {
    if (!holding || completed) return false;
    const elapsed = Math.max(0, getTime(t) - startTime);
    const ratio = Math.min(1, elapsed / duration);
    const remainingSec = Number((Math.max(0, duration - elapsed) / 1000).toFixed(1));

    opts.onProgress?.(ratio, remainingSec);

    if (elapsed >= duration) {
      holding = false;
      completed = true;
      opts.onConfirm?.();
      return false; // stop loop
    }
    return true; // continue loop
  }

  function cancel(t) {
    if (!holding) return false;
    const elapsed = Math.max(0, getTime(t) - startTime);
    holding = false;
    startTime = 0;
    opts.onProgress?.(0, Number((duration / 1000).toFixed(1)));
    opts.onCancel?.();
    if (elapsed < SHORT_PRESS_MS) {
      opts.onShortPress?.();
    }
    return true;
  }

  function reset() {
    holding = false;
    completed = false;
    startTime = 0;
    opts.onProgress?.(0, Number((duration / 1000).toFixed(1)));
  }

  return {
    start,
    tick,
    cancel,
    reset,
    isHolding: () => holding,
    isCompleted: () => completed
  };
}

/**
 * Bind hold-to-confirm behavior to a DOM button element.
 * Handles pointer events, touch callouts, keyboard Space/Enter (ignoring e.repeat),
 * window blur, visibilitychange, and prefers-reduced-motion.
 */
export function bindHoldConfirm(button, opts = {}) {
  if (!button) return { destroy() {}, reset() {} };

  const duration = opts.duration ?? DEFAULT_HOLD_MS;
  const raf = opts.requestFrame || (typeof requestAnimationFrame !== 'undefined' ? requestAnimationFrame : (cb => setTimeout(cb, 16)));
  const caf = opts.cancelFrame || (typeof cancelAnimationFrame !== 'undefined' ? cancelAnimationFrame : clearTimeout);

  let rafId = null;

  const ctrl = createHoldController({
    duration,
    now: opts.now,
    onStart: () => {
      button.classList.add('is-holding');
      opts.onStart?.();
    },
    onProgress: (ratio, remainingSec) => {
      opts.onProgress?.(ratio, remainingSec);
    },
    onConfirm: () => {
      stopLoop();
      button.classList.remove('is-holding');
      button.classList.add('is-confirmed');
      opts.onConfirm?.();
    },
    onCancel: () => {
      stopLoop();
      button.classList.remove('is-holding');
      opts.onCancel?.();
    },
    onShortPress: () => {
      opts.onShortPress?.();
    }
  });

  function loop() {
    if (ctrl.tick()) {
      rafId = raf(loop);
    } else {
      rafId = null;
    }
  }

  function stopLoop() {
    if (rafId !== null) {
      caf(rafId);
      rafId = null;
    }
  }

  function handlePointerDown(e) {
    if (button.disabled) return;
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    e.preventDefault();
    if (ctrl.start()) {
      stopLoop();
      rafId = raf(loop);
    }
  }

  function handleCancel() {
    ctrl.cancel();
  }

  function handleKeyDown(e) {
    if (button.disabled) return;
    if (e.key === ' ' || e.key === 'Enter') {
      e.preventDefault();
      if (e.repeat) return; // Ignore auto-repeat
      if (ctrl.start()) {
        stopLoop();
        rafId = raf(loop);
      }
    }
  }

  function handleKeyUp(e) {
    if (e.key === ' ' || e.key === 'Enter') {
      e.preventDefault();
      ctrl.cancel();
    }
  }

  function handleContextMenu(e) {
    e.preventDefault();
  }

  function handleVisibilityChange() {
    if (typeof document !== 'undefined' && document.hidden) {
      ctrl.cancel();
    }
  }

  button.addEventListener('pointerdown', handlePointerDown);
  button.addEventListener('pointerup', handleCancel);
  button.addEventListener('pointerleave', handleCancel);
  button.addEventListener('pointercancel', handleCancel);
  button.addEventListener('keydown', handleKeyDown);
  button.addEventListener('keyup', handleKeyUp);
  button.addEventListener('contextmenu', handleContextMenu);

  if (typeof window !== 'undefined') {
    window.addEventListener('blur', handleCancel);
  }
  if (typeof document !== 'undefined') {
    document.addEventListener('visibilitychange', handleVisibilityChange);
  }

  function reset() {
    stopLoop();
    button.classList.remove('is-holding', 'is-confirmed');
    ctrl.reset();
  }

  function destroy() {
    stopLoop();
    button.removeEventListener('pointerdown', handlePointerDown);
    button.removeEventListener('pointerup', handleCancel);
    button.removeEventListener('pointerleave', handleCancel);
    button.removeEventListener('pointercancel', handleCancel);
    button.removeEventListener('keydown', handleKeyDown);
    button.removeEventListener('keyup', handleKeyUp);
    button.removeEventListener('contextmenu', handleContextMenu);
    if (typeof window !== 'undefined') {
      window.removeEventListener('blur', handleCancel);
    }
    if (typeof document !== 'undefined') {
      document.removeEventListener('visibilitychange', handleVisibilityChange);
    }
  }

  return {
    reset,
    destroy,
    controller: ctrl
  };
}
