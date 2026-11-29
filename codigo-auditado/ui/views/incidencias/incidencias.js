/**
 * LogiFlow S.A. — Controlador de Vista: Incidencias de Bodega (Gafas AR) (#/incidencias)
 * Feed no intrusivo de alertas AR, simulación discreta y salto directo al SKU afectado.
 */

import {
  getSkuById,
  getStatusMeta,
  store
} from '../../../core/state/store.js';
import { announce } from '../../../core/engine/a11yManager.js';
import { mountCuiPanel } from '../../components/cuiPanel.js';
import { icon } from '../../components/icons.js';

let activeFilter = 'todas';
let unsubscribeStore = null;
let unmountCui = null;
let cleanupListeners = [];

function escapeHtml(value) {
  return String(value || '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;');
}

function getArChannelLabel(incident) {
  const tag = incident.telemetry?.captureTag || '';
  if (tag.startsWith('THERM')) return 'Overlay térmico + voz AR';
  if (tag.startsWith('STRUCT') || tag.startsWith('PATH')) return 'Visión espacial + mirada AR';
  if (tag.startsWith('SCAN') || tag.startsWith('QR')) return 'Escaneo óptico + voz AR';
  return 'Voz + mirada AR';
}

export function init({ container }) {
  cleanupListeners = [];
  activeFilter = 'todas';
  if (!container) return;

  const feedEl = container.querySelector('#inc-feed-list');
  const liveStatusEl = container.querySelector('#inc-live-status');
  const simulateBtn = container.querySelector('#inc-simulate-btn');
  const openCuiBtn = container.querySelector('#inc-open-cui-btn');
  const closeCuiBtn = container.querySelector('#inc-close-cui-btn');
  const cuiBackdrop = container.querySelector('#inc-cui-backdrop');
  const cuiDrawer = container.querySelector('#inc-cui-drawer');
  const cuiMount = container.querySelector('#inc-cui-mount');

  // Íconos inline
  const arBadgeIcon = container.querySelector('#inc-ar-badge-icon');
  if (arBadgeIcon) arBadgeIcon.innerHTML = icon('ar', { size: 15 });
  const simIcon = container.querySelector('#inc-sim-icon');
  if (simIcon) simIcon.innerHTML = icon('plus', { size: 15 });
  const cuiIcon = container.querySelector('#inc-cui-icon');
  if (cuiIcon) cuiIcon.innerHTML = icon('sparkle', { size: 15 });
  const cuiCloseIcon = container.querySelector('#inc-cui-close-icon');
  if (cuiCloseIcon) cuiCloseIcon.innerHTML = icon('close', { size: 15 });

  // Drawer CUI bajo demanda
  function setCuiOpen(isOpen) {
    if (!cuiDrawer || !cuiBackdrop) return;
    cuiDrawer.hidden = !isOpen;
    cuiBackdrop.hidden = !isOpen;
    openCuiBtn?.setAttribute('aria-expanded', String(isOpen));
    if (isOpen && !unmountCui) {
      unmountCui = mountCuiPanel(cuiMount);
    }
    if (isOpen) {
      cuiMount?.querySelector('#cui-input')?.focus({ preventScroll: true });
    }
  }

  const onOpenCui = () => setCuiOpen(true);
  const onCloseCui = () => setCuiOpen(false);
  const onKeydown = (event) => {
    if (event.key === 'Escape' && cuiDrawer && !cuiDrawer.hidden) {
      setCuiOpen(false);
    }
  };

  openCuiBtn?.addEventListener('click', onOpenCui);
  closeCuiBtn?.addEventListener('click', onCloseCui);
  cuiBackdrop?.addEventListener('click', onCloseCui);
  window.addEventListener('keydown', onKeydown);
  cleanupListeners.push(() => {
    openCuiBtn?.removeEventListener('click', onOpenCui);
    closeCuiBtn?.removeEventListener('click', onCloseCui);
    cuiBackdrop?.removeEventListener('click', onCloseCui);
    window.removeEventListener('keydown', onKeydown);
  });

  // Botón discreto "Simular alerta AR" (sin popups invasivos)
  const onSimulate = () => {
    const created = store.simulateArIncident();
    if (activeFilter === 'resuelta') {
      activeFilter = 'todas';
    }
    if (liveStatusEl) {
      liveStatusEl.textContent = `Nueva lectura recibida: ${created.id} (${created.headsetId})`;
    }
    announce(`Nueva alerta AR recibida: ${created.id}, ${created.title} en ${created.zone}.`);
  };
  simulateBtn?.addEventListener('click', onSimulate);
  cleanupListeners.push(() => simulateBtn?.removeEventListener('click', onSimulate));

  // Filtros de estado
  container.querySelectorAll('[data-inc-filter]').forEach((btn) => {
    const onFilterClick = () => {
      activeFilter = btn.getAttribute('data-inc-filter');
      renderFeed(store.getState());
    };
    btn.addEventListener('click', onFilterClick);
    cleanupListeners.push(() => btn.removeEventListener('click', onFilterClick));
  });

  function updateFilterCounts(state) {
    const counts = { todas: state.incidents.length, pendiente: 0, en_revision: 0, resuelta: 0 };
    state.incidents.forEach((inc) => {
      if (counts[inc.status] !== undefined) counts[inc.status] += 1;
    });

    Object.entries(counts).forEach(([key, val]) => {
      const el = container.querySelector(`[data-inc-count="${key}"]`);
      if (el) el.textContent = String(val);
    });

    container.querySelectorAll('[data-inc-filter]').forEach((btn) => {
      btn.setAttribute('aria-pressed', String(btn.getAttribute('data-inc-filter') === activeFilter));
    });
  }

  function renderFeed(state) {
    updateFilterCounts(state);
    if (!feedEl) return;

    const list = state.incidents.filter((inc) =>
      activeFilter === 'todas' ? true : inc.status === activeFilter
    );

    if (list.length === 0) {
      feedEl.innerHTML = `
        <div class="lf-card" style="grid-column: 1 / -1; text-align: center; color: var(--ink-muted);">
          No hay incidencias AR en este estado.
        </div>
      `;
      return;
    }

    feedEl.innerHTML = list
      .map((inc) => {
        const sevMeta = getStatusMeta(inc.severity);
        const statusMeta = getStatusMeta(inc.status);
        const sku = getSkuById(state, inc.skuId);
        const channel = getArChannelLabel(inc);
        const isResolved = inc.status === 'resuelta';

        return `
          <article class="inc-card ${inc.isNew ? 'is-new-ar' : ''} ${isResolved ? 'is-resolved' : ''}">
            <div class="inc-card-top">
              <div class="flex items-center gap-2 flex-wrap">
                <span class="font-mono text-xs font-semibold" style="color: var(--ink-secondary);">${inc.id}</span>
                <span class="lf-badge ${sevMeta.badgeClass}">Severidad ${sevMeta.label}</span>
                <span class="lf-badge ${statusMeta.badgeClass}">${statusMeta.label}</span>
                ${inc.isNew ? '<span class="lf-badge lf-badge-ai">Recién llegada</span>' : ''}
              </div>
              <span class="text-xs" style="color: var(--ink-muted);">${escapeHtml(inc.timestamp)}</span>
            </div>

            <div>
              <h2 class="inc-card-title">${escapeHtml(inc.title)}</h2>
              <p class="inc-card-desc">${escapeHtml(inc.description)}</p>
            </div>

            <div class="inc-meta-grid">
              <div>
                <div class="inc-meta-label">Ubicación en bodega</div>
                <div class="inc-meta-value">${escapeHtml(inc.zone)}</div>
              </div>
              <div>
                <div class="inc-meta-label">Operario y dispositivo</div>
                <div class="inc-meta-value">${escapeHtml(inc.operator)} · ${escapeHtml(inc.headsetId)}</div>
              </div>
              <div>
                <div class="inc-meta-label">Canal de origen</div>
                <div class="inc-meta-value">${escapeHtml(channel)}</div>
              </div>
              <div>
                <div class="inc-meta-label">Telemetría AR</div>
                <div class="inc-meta-value">Confianza ${escapeHtml(inc.telemetry?.confidence || '95%')} · ${escapeHtml(inc.telemetry?.captureTag || 'AR')}</div>
              </div>
            </div>

            <div class="inc-card-actions">
              <button type="button" class="lf-btn lf-btn-soft text-xs" data-inc-sku="${inc.skuId}">
                ${icon('stock', { size: 14 })}
                <span>${sku ? `Inspeccionar ${sku.id}` : `Ver ${inc.skuId}`}</span>
              </button>

              <div class="flex items-center gap-2 flex-wrap">
                ${
                  inc.status === 'pendiente'
                    ? `<button type="button" class="lf-btn lf-btn-ghost text-xs" data-inc-status="${inc.id}:en_revision">
                         En revisión
                       </button>`
                    : ''
                }
                ${
                  !isResolved
                    ? `<button type="button" class="lf-btn lf-btn-primary text-xs" data-inc-status="${inc.id}:resuelta">
                         ${icon('check', { size: 14 })}
                         <span>Marcar resuelta</span>
                       </button>`
                    : `<button type="button" class="lf-btn lf-btn-ghost text-xs" data-inc-status="${inc.id}:pendiente">
                         Reabrir
                       </button>`
                }
              </div>
            </div>
          </article>
        `;
      })
      .join('');

    feedEl.querySelectorAll('[data-inc-sku]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const skuId = btn.getAttribute('data-inc-sku');
        const sku = getSkuById(store.getState(), skuId);
        if (sku) {
          store.setUiContext({
            type: 'sku',
            id: sku.id,
            label: `${sku.id} · ${sku.name}`,
            detail: `Vinculado a incidencia AR en ${sku.zone}`
          });
          store.openDrawer(sku.id);
        }
      });
    });

    feedEl.querySelectorAll('[data-inc-status]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const [incId, nextStatus] = btn.getAttribute('data-inc-status').split(':');
        store.updateIncidentStatus(incId, nextStatus);
        const meta = getStatusMeta(nextStatus);
        if (liveStatusEl) {
          liveStatusEl.textContent = `${incId} actualizada a "${meta.label}".`;
        }
        announce(`Incidencia ${incId} marcada como ${meta.label}.`);
      });
    });
  }

  renderFeed(store.getState());

  unsubscribeStore = store.subscribe((nextState, changeType) => {
    if (['incidents', 'inventory', 'reset'].includes(changeType)) {
      renderFeed(nextState);
    }
  });
}

export function destroy() {
  if (typeof unsubscribeStore === 'function') {
    unsubscribeStore();
    unsubscribeStore = null;
  }
  if (typeof unmountCui === 'function') {
    unmountCui();
    unmountCui = null;
  }
  cleanupListeners.forEach((fn) => fn());
  cleanupListeners = [];
}
