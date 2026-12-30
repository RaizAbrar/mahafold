/**
 * MOD-06 / 3D MANAGER (#/studio/3d)
 * Manage 3D fold rigs across all built-in and custom packaging templates.
 */

import { allBoxes, getBox } from '../registry.js';
import { get3DRigInfo } from '../viewer3d/rigs-index.js';
import { buildBlueprintRig } from '../viewer3d/blueprint-rig.js';
import { getEditableParamDefs } from './blueprint.js';
import {
  setRigModePreference,
  deleteFold3DConfig
} from '../viewer3d/fold3d-store.js';
import { t, getLocalizedBoxLabel } from '../i18n.js';

function escHtml(val) {
  return String(val ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function getDefaultDims(bp) {
  const vals = {};
  for (const d of getEditableParamDefs(bp)) {
    vals[d.key] = Number.isFinite(Number(d.def)) ? Number(d.def) : 100;
  }
  return vals;
}

export function initManager3D({ showStatus = () => {} } = {}) {
  const viewEl = document.getElementById('view-studio-3d');
  const listEl = document.getElementById('mgr3d-list');
  const searchInp = document.getElementById('inp-mgr3d-search');
  const filterBtns = Array.from(document.querySelectorAll('#mgr3d-filters [data-m3d-filter]'));

  let activeFilter = 'all';
  let selectedId = 'rtebox';

  const getCatalogItems = () => allBoxes();

  const getRigMetaForItem = (item) => get3DRigInfo(item.id);

  const openMobileDetail = () => {
    viewEl?.classList.add('is-mobile-detail-open');
    const pane = document.getElementById('mgr3d-detail-pane');
    if (pane) pane.scrollTop = 0;
  };
  const closeMobileDetail = () => {
    viewEl?.classList.remove('is-mobile-detail-open');
  };

  document.getElementById('btn-mgr3d-mobile-back')?.addEventListener('click', closeMobileDetail);

  const renderDetail = () => {
    const items = getCatalogItems();
    const item = items.find(it => it.id === selectedId) || items[0];
    if (!item) return;
    selectedId = item.id;

    const info = getRigMetaForItem(item);
    const titleEl = document.getElementById('mgr3d-detail-title');
    const codeEl = document.getElementById('mgr3d-detail-code');
    const badgeEl = document.getElementById('mgr3d-detail-source');
    const openStudioBtn = document.getElementById('btn-mgr3d-open-studio');
    const openGenBtn = document.getElementById('btn-mgr3d-open-gen');
    const modeCard = document.getElementById('mgr3d-mode-card');
    const btnModeLegacy = document.getElementById('btn-mgr3d-mode-legacy');
    const btnModeAuto = document.getElementById('btn-mgr3d-mode-auto');
    const diagCard = document.getElementById('mgr3d-diag-card');
    const diagBody = document.getElementById('mgr3d-diag-body');
    const resetBtn = document.getElementById('btn-mgr3d-reset-override');

    if (titleEl) titleEl.textContent = getLocalizedBoxLabel(item);
    if (codeEl) codeEl.textContent = item.code || item.id;
    if (badgeEl) {
      if (!info.supported) badgeEl.textContent = t('mgr3d.badgeNone');
      else if (info.source === 'legacy') badgeEl.textContent = t('mgr3d.badgeLegacy');
      else badgeEl.textContent = info.hasAnyOverrides ? t('mgr3d.badgeAutoCustom') : t('mgr3d.badgeAuto');
    }

    if (openStudioBtn) {
      openStudioBtn.href = `tools/studio3d.html?box=${encodeURIComponent(item.id)}`;
      openStudioBtn.classList.toggle('is-hidden', !info.hasBlueprint);
    }
    if (openGenBtn) {
      openGenBtn.href = `#/dieline/${encodeURIComponent(item.id)}`;
      openGenBtn.classList.remove('is-hidden');
    }

    if (modeCard) {
      modeCard.classList.toggle('is-hidden', !(info.hasLegacy && info.hasBlueprint));
      btnModeLegacy?.classList.toggle('k-btn--solid', info.source === 'legacy');
      btnModeAuto?.classList.toggle('k-btn--solid', info.source === 'auto');
    }

    if (resetBtn) {
      resetBtn.classList.toggle('is-hidden', !info.hasAnyOverrides && !info.effectiveCfg?.rigMode);
    }

    if (diagCard && diagBody) {
      const bp = item.blueprint || getBox(item.id)?.blueprint;
      if (!bp) {
        diagBody.innerHTML = `<p class="k-muted" style="margin:0;font-size:12.5px;">${escHtml(t('mgr3d.noBlueprintMsg'))}</p>`;
      } else {
        try {
          const rig = buildBlueprintRig(bp, getDefaultDims(bp), 0.5, { fold3d: info.effectiveCfg || undefined });
          const d = rig.diagnostics;
          const ovCount = info.effectiveCfg?.overrides ? Object.keys(info.effectiveCfg.overrides).length : 0;
          diagBody.innerHTML = `
            <div class="mgr3d-diag-grid">
              <div class="mgr3d-diag-box"><span class="k-micro k-muted">${escHtml(t('mgr3d.topo'))}</span><strong>${escHtml(String(d.topology || '').toUpperCase())}</strong></div>
              <div class="mgr3d-diag-box"><span class="k-micro k-muted">${escHtml(t('mgr3d.root'))}</span><strong>${escHtml(d.rootId || '—')}</strong></div>
              <div class="mgr3d-diag-box"><span class="k-micro k-muted">${escHtml(t('mgr3d.panels'))}</span><strong>${Number(d.panelCount) || 0}</strong></div>
              <div class="mgr3d-diag-box"><span class="k-micro k-muted">${escHtml(t('mgr3d.flaps'))}</span><strong>${Number(d.flapCount) || 0}</strong></div>
              <div class="mgr3d-diag-box"><span class="k-micro k-muted">${escHtml(t('mgr3d.slits'))}</span><strong>${Number(d.slitsCount) || 0}</strong></div>
              <div class="mgr3d-diag-box"><span class="k-micro k-muted">${escHtml(t('mgr3d.overrides'))}</span><strong>${Number(ovCount) || 0}</strong></div>
            </div>
            ${d.warningCount > 0
              ? `<p class="k-micro" style="margin:8px 0 0;color:var(--danger);">${escHtml((d.warnings || []).join(' · '))}</p>`
              : `<p class="k-micro" style="margin:8px 0 0;color:var(--accent-text);">${escHtml(t('mgr3d.diagOk'))}</p>`}
          `;
        } catch (err) {
          diagBody.innerHTML = `<p class="k-micro" style="margin:0;color:var(--danger);">AUTO-RIG ERROR: ${escHtml(err?.message || 'Unknown error')}</p>`;
        }
      }
    }
  };

  const renderList = () => {
    if (!listEl) return;
    const q = (searchInp?.value || '').trim().toLowerCase();
    const items = getCatalogItems().filter(item => {
      const info = getRigMetaForItem(item);
      if (activeFilter === 'legacy' && info.source !== 'legacy') return false;
      if (activeFilter === 'auto' && info.source !== 'auto') return false;
      if (activeFilter === 'none' && info.supported) return false;
      if (q) {
        const hay = `${item.id} ${item.code || ''} ${item.label || ''} ${item.labelId || ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    listEl.innerHTML = '';
    for (const item of items) {
      const info = getRigMetaForItem(item);
      const row = document.createElement('button');
      row.type = 'button';
      row.className = 'mgr-item';
      row.dataset.id = item.id;
      if (item.id === selectedId) row.classList.add('is-active');

      const state = !info.supported ? 'draft' : (info.source === 'legacy' ? 'approved' : 'review');
      const tag = !info.supported
        ? 'NO 3D'
        : (info.source === 'legacy' ? 'LEGACY RIG' : (info.hasAnyOverrides ? 'AUTO + CUSTOM' : 'AUTO-RIG'));

      row.innerHTML = `
        <span class="k-status" data-state="${state}" aria-hidden="true" style="margin-top:4px;flex:none;"></span>
        <span class="mgr-item-body">
          <span class="mgr-item-title">${escHtml(getLocalizedBoxLabel(item))}</span>
          <span class="mgr-item-sub">${escHtml(item.code || item.id)} · ${escHtml(tag)}</span>
        </span>
      `;
      row.addEventListener('click', () => {
        selectedId = item.id;
        renderList();
        renderDetail();
        if (window.matchMedia('(max-width: 900px)').matches) {
          openMobileDetail();
        }
      });
      listEl.appendChild(row);
    }

    if (items.length === 0) {
      listEl.innerHTML = `<div class="k-micro k-muted" style="padding:14px;">${escHtml(t('mgr3d.empty'))}</div>`;
    } else {
      renderDetail();
    }
  };

  searchInp?.addEventListener('input', renderList);
  filterBtns.forEach(btn => {
    btn.addEventListener('click', () => {
      activeFilter = btn.dataset.m3dFilter || 'all';
      filterBtns.forEach(b => b.classList.toggle('is-active', b === btn));
      renderList();
    });
  });

  const applyRigMode = (mode) => {
    if (!selectedId) return;
    setRigModePreference(selectedId, mode);
    renderList();
    showStatus(t('mgr3d.modeSaved'));
  };

  document.getElementById('btn-mgr3d-mode-legacy')?.addEventListener('click', () => applyRigMode('legacy'));
  document.getElementById('btn-mgr3d-mode-auto')?.addEventListener('click', () => applyRigMode('auto'));

  document.getElementById('btn-mgr3d-reset-override')?.addEventListener('click', () => {
    if (!selectedId) return;
    deleteFold3DConfig(selectedId);
    renderList();
    showStatus(t('mgr3d.resetDone'));
  });

  window.addEventListener('maha:fold3d-changed', renderList);
  window.addEventListener('dieline:registry-changed', renderList);

  return {
    refresh: renderList
  };
}
