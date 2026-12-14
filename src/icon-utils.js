/**
 * SVG Icon Sanitizer & Theme Color Normalizer
 * Ensures any user-uploaded or pasted SVG icon:
 *  1. Is sanitized against XSS (strips scripts, event handlers, foreignObject, javascript: URIs).
 *  2. Has a clean viewBox and responsive class="bt-icon" (strips fixed width/height).
 *  3. Replaces hardcoded fill/stroke colors (including Illustrator <style> classes) with
 *     `currentColor` while preserving `none` / `transparent`, so the icon always follows
 *     the website's Light/Dark/Accent theme automatically.
 */

const PAINT_NONE_RE = /^(none|transparent)$/i;
const SHAPE_TAGS = new Set([
  'path', 'rect', 'circle', 'ellipse', 'line', 'polyline', 'polygon', 'use'
]);

function parseInlineStyle(styleStr) {
  const map = {};
  if (!styleStr) return map;
  String(styleStr).split(';').forEach(decl => {
    const idx = decl.indexOf(':');
    if (idx === -1) return;
    const prop = decl.slice(0, idx).trim().toLowerCase();
    const val = decl.slice(idx + 1).trim();
    if (prop && val) map[prop] = val;
  });
  return map;
}

function parseStyleBlocks(svgEl) {
  const rules = [];
  svgEl.querySelectorAll('style').forEach(styleEl => {
    const css = styleEl.textContent || '';
    const blockRe = /([^{}]+)\{([^{}]+)\}/g;
    let m;
    while ((m = blockRe.exec(css)) !== null) {
      const selectors = m[1].split(',').map(s => s.trim()).filter(Boolean);
      const decls = parseInlineStyle(m[2]);
      selectors.forEach(sel => rules.push({ sel, decls }));
    }
    styleEl.remove();
  });
  return rules;
}

function applyCssRules(svgEl, rules) {
  for (const { sel, decls } of rules) {
    // Only apply simple safe selectors (.cls, #id, tagname)
    if (!/^[a-zA-Z0-9_.#\-\s]+$/.test(sel)) continue;
    let matched = [];
    try {
      matched = Array.from(svgEl.querySelectorAll(sel));
    } catch {
      continue;
    }
    for (const el of matched) {
      if (decls.fill && !el.hasAttribute('fill')) el.setAttribute('fill', decls.fill);
      if (decls.stroke && !el.hasAttribute('stroke')) el.setAttribute('stroke', decls.stroke);
      if (decls['stroke-width'] && !el.hasAttribute('stroke-width')) el.setAttribute('stroke-width', decls['stroke-width'].replace(/px$/i, ''));
      if (decls['stroke-linecap'] && !el.hasAttribute('stroke-linecap')) el.setAttribute('stroke-linecap', decls['stroke-linecap']);
      if (decls['stroke-linejoin'] && !el.hasAttribute('stroke-linejoin')) el.setAttribute('stroke-linejoin', decls['stroke-linejoin']);
      if (decls['stroke-dasharray'] && !el.hasAttribute('stroke-dasharray')) el.setAttribute('stroke-dasharray', decls['stroke-dasharray']);
      if (decls['fill-rule'] && !el.hasAttribute('fill-rule')) el.setAttribute('fill-rule', decls['fill-rule']);
    }
  }
}

function normalizePaintValue(val) {
  if (!val) return null;
  const trimmed = String(val).trim();
  if (!trimmed) return null;
  if (PAINT_NONE_RE.test(trimmed)) return 'none';
  if (/^inherit$/i.test(trimmed)) return 'inherit';
  // Replace any hex, rgb(), hsl(), named color, or url(#gradient) with currentColor
  return 'currentColor';
}

/**
 * Sanitize and normalize an SVG string into a theme-adaptive icon.
 * @param {string} rawSvg
 * @returns {{ ok: boolean, svg?: string, error?: string }}
 */
export function normalizeThemeIconSvg(rawSvg) {
  if (!rawSvg || typeof rawSvg !== 'string' || !rawSvg.trim()) {
    return { ok: false, error: 'SVG markup cannot be empty.' };
  }

  try {
    const parser = new DOMParser();
    const doc = parser.parseFromString(rawSvg.trim(), 'image/svg+xml');
    const svgEl = doc.querySelector('svg');
    if (!svgEl || doc.querySelector('parsererror')) {
      return { ok: false, error: 'Invalid SVG format. Make sure the file or markup starts with <svg>.' };
    }

    // Remove unsafe or unnecessary metadata elements
    svgEl.querySelectorAll('script, foreignObject, iframe, object, embed, title, desc, metadata').forEach(el => el.remove());

    // Inline Illustrator/Figma <style> paint & stroke rules before stripping <style>
    const cssRules = parseStyleBlocks(svgEl);
    applyCssRules(svgEl, cssRules);

    // Strip gradients/filters that hardcode colors
    svgEl.querySelectorAll('linearGradient, radialGradient, filter').forEach(el => el.remove());

    // Ensure viewBox exists
    if (!svgEl.getAttribute('viewBox')) {
      const w = parseFloat(svgEl.getAttribute('width') || '');
      const h = parseFloat(svgEl.getAttribute('height') || '');
      if (Number.isFinite(w) && Number.isFinite(h) && w > 0 && h > 0) {
        svgEl.setAttribute('viewBox', `0 0 ${w} ${h}`);
      } else {
        svgEl.setAttribute('viewBox', '0 0 24 24');
      }
    }

    // Clean root sizing & apply standard catalog icon class
    svgEl.removeAttribute('width');
    svgEl.removeAttribute('height');
    svgEl.removeAttribute('x');
    svgEl.removeAttribute('y');
    svgEl.setAttribute('class', 'bt-icon');
    svgEl.setAttribute('aria-hidden', 'true');

    let hasAnyVisiblePaint = false;

    const allNodes = [svgEl, ...svgEl.querySelectorAll('*')];
    for (const el of allNodes) {
      // Strip event handlers, javascript: links, and class attrs on children
      Array.from(el.attributes).forEach(attr => {
        const name = attr.name.toLowerCase();
        const val = attr.value.toLowerCase();
        if (name.startsWith('on') || val.includes('javascript:')) {
          el.removeAttribute(attr.name);
        }
      });

      // Extract paint & stroke props from inline style attribute, then remove style
      const styleMap = parseInlineStyle(el.getAttribute('style'));
      if (el.hasAttribute('style')) {
        if (styleMap.fill && !el.hasAttribute('fill')) el.setAttribute('fill', styleMap.fill);
        if (styleMap.stroke && !el.hasAttribute('stroke')) el.setAttribute('stroke', styleMap.stroke);
        if (styleMap['stroke-width'] && !el.hasAttribute('stroke-width')) el.setAttribute('stroke-width', styleMap['stroke-width'].replace(/px$/i, ''));
        if (styleMap['stroke-linecap'] && !el.hasAttribute('stroke-linecap')) el.setAttribute('stroke-linecap', styleMap['stroke-linecap']);
        if (styleMap['stroke-linejoin'] && !el.hasAttribute('stroke-linejoin')) el.setAttribute('stroke-linejoin', styleMap['stroke-linejoin']);
        if (styleMap['stroke-dasharray'] && !el.hasAttribute('stroke-dasharray')) el.setAttribute('stroke-dasharray', styleMap['stroke-dasharray']);
        if (styleMap.opacity && !el.hasAttribute('opacity')) el.setAttribute('opacity', styleMap.opacity);
        el.removeAttribute('style');
      }

      if (el !== svgEl) {
        el.removeAttribute('class');
      }

      // Normalize fill & stroke to currentColor (preserving none)
      if (el.hasAttribute('fill')) {
        const normFill = normalizePaintValue(el.getAttribute('fill'));
        if (normFill) el.setAttribute('fill', normFill);
        if (normFill === 'currentColor') hasAnyVisiblePaint = true;
      }
      if (el.hasAttribute('stroke')) {
        const normStroke = normalizePaintValue(el.getAttribute('stroke'));
        if (normStroke) el.setAttribute('stroke', normStroke);
        if (normStroke === 'currentColor') hasAnyVisiblePaint = true;
      }

      // Strip hardcoded color attr so CSS color cascades from website theme
      if (el.hasAttribute('color')) {
        el.removeAttribute('color');
      }
    }

    // Verify at least one drawable graphic element exists
    const shapes = Array.from(svgEl.querySelectorAll('*')).filter(el => SHAPE_TAGS.has(el.tagName.toLowerCase()));
    if (shapes.length === 0) {
      return { ok: false, error: 'SVG contains no vector graphic elements (path, rect, circle, line, etc.).' };
    }

    // If root has no explicit fill, default to currentColor (instead of browser default #000)
    // unless every shape is explicitly stroked with fill="none"
    if (!svgEl.hasAttribute('fill')) {
      const allStrokedOnly = shapes.every(el => el.getAttribute('fill') === 'none' && el.getAttribute('stroke') === 'currentColor');
      svgEl.setAttribute('fill', allStrokedOnly ? 'none' : 'currentColor');
      if (!allStrokedOnly) hasAnyVisiblePaint = true;
    }

    // Safety fallback: if nothing had visible paint (e.g., all fill="none" with no stroke attr), add stroke
    if (!hasAnyVisiblePaint) {
      svgEl.setAttribute('stroke', 'currentColor');
      if (!svgEl.hasAttribute('stroke-width')) svgEl.setAttribute('stroke-width', '1.5');
    }

    // Remove empty <defs> left after stripping gradients
    svgEl.querySelectorAll('defs').forEach(d => {
      if (d.children.length === 0) d.remove();
    });

    return { ok: true, svg: svgEl.outerHTML };
  } catch (err) {
    return { ok: false, error: 'Failed to process SVG: ' + (err?.message || String(err)) };
  }
}
