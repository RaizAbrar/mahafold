/**
 * MAHAFOLD — Lightweight Hash SPA Router for index.html
 * Routes:
 *   #/               -> { view: 'hub', boxId: null }
 *   #/dieline        -> { view: 'catalog', boxId: null }
 *   #/dieline/:id    -> { view: 'editor', boxId: '<id>' }
 *   #/manager        -> { view: 'manager', boxId: null } (alias: #/studio/catalog)
 *   #/3d-manager     -> { view: 'manager3d', boxId: null } (alias: #/studio/3d)
 *   #/import?pkg=URL -> { view: 'import', boxId: null, pkgUrl: '<url>' }
 */

const listeners = new Set();

export function upgradeLegacyQueryRoute() {
  if (typeof window === 'undefined') return;
  try {
    const url = new URL(window.location.href);
    const legacyBox = url.searchParams.get('box');
    if (legacyBox && (!window.location.hash || window.location.hash === '#' || window.location.hash === '#/')) {
      url.searchParams.delete('box');
      url.hash = `#/dieline/${encodeURIComponent(legacyBox.trim())}`;
      window.history.replaceState(null, '', url.toString());
    }
  } catch {
    // ignore malformed URLs
  }
}

export function parseRoute(rawHash = typeof window !== 'undefined' ? window.location.hash : '') {
  const cleaned = String(rawHash || '').replace(/^#+/, '').trim();
  if (!cleaned || cleaned === '/') {
    return { view: 'hub', boxId: null, raw: '#/' };
  }

  const [pathPart, queryPart = ''] = cleaned.split('?');
  const normalized = pathPart.startsWith('/') ? pathPart : `/${pathPart}`;
  const parts = normalized.split('/').filter(Boolean);

  if (parts[0] === 'import') {
    const params = new URLSearchParams(queryPart);
    const pkgUrl = (params.get('pkg') || '').trim();
    return { view: 'import', boxId: null, pkgUrl, raw: `#/import${queryPart ? `?${queryPart}` : ''}` };
  }

  if (parts[0] === 'dieline') {
    if (parts.length >= 2) {
      let boxId = parts.slice(1).join('/');
      try {
        boxId = decodeURIComponent(boxId);
      } catch {
        // keep raw segment
      }
      return { view: 'editor', boxId, raw: `#/dieline/${encodeURIComponent(boxId)}` };
    }
    return { view: 'catalog', boxId: null, raw: '#/dieline' };
  }

  if (parts[0] === '3d-manager' || (parts[0] === 'studio' && parts[1] === '3d')) {
    return { view: 'manager3d', boxId: null, raw: '#/3d-manager' };
  }

  if (parts[0] === 'manager' || (parts[0] === 'studio' && parts[1] === 'catalog')) {
    return { view: 'manager', boxId: null, raw: '#/manager' };
  }

  return { view: 'hub', boxId: null, raw: '#/' };
}

export function navigate(targetHash, { replace = false } = {}) {
  if (typeof window === 'undefined') return;
  const hash = targetHash.startsWith('#') ? targetHash : `#${targetHash.startsWith('/') ? targetHash : '/' + targetHash}`;
  if (window.location.hash === hash) {
    notifyListeners();
    return;
  }
  if (replace) {
    const url = new URL(window.location.href);
    url.hash = hash;
    window.history.replaceState(null, '', url.toString());
    notifyListeners();
  } else {
    window.location.hash = hash;
  }
}

function notifyListeners() {
  const route = parseRoute();
  listeners.forEach(fn => {
    try {
      fn(route);
    } catch (err) {
      console.error('Router listener error:', err);
    }
  });
}

let routerBound = false;
export function onRouteChange(fn) {
  if (typeof fn === 'function') {
    listeners.add(fn);
  }
  if (!routerBound && typeof window !== 'undefined') {
    routerBound = true;
    window.addEventListener('hashchange', notifyListeners);
  }
  return () => listeners.delete(fn);
}