/**
 * LogiFlow S.A. — Controlador de Vista: Control de Stock e Inventario (#/stock)
 * Buscador reactivo, píldoras rápidas, apertura de stockDrawer y Asistente IA discreto.
 */

import {
  getFilteredInventory,
  getSkuStatus,
  getStatusMeta,
  getSupplierById,
  store
} from '../../../core/state/store.js';
import { announce } from '../../../core/engine/a11yManager.js';
import { mountCuiPanel } from '../../components/cuiPanel.js';
import { icon } from '../../components/icons.js';

let localFilters = {
  status: 'todos',
  search: ''
};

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

export function init({ container, params }) {
  cleanupListeners = [];
  localFilters = {
    status: params?.get('status') || 'todos',
    search: ''
  };
  if (!container) return;

  const searchInput = container.querySelector('#stock-search-input');
  const tableBodyEl = container.querySelector('#stock-table-body');
  const summaryEl = container.querySelector('#stock-result-summary');
  const openCuiBtn = container.querySelector('#stock-open-cui-btn');
  const closeCuiBtn = container.querySelector('#stock-close-cui-btn');
  const cuiBackdrop = container.querySelector('#stock-cui-backdrop');
  const cuiDrawer = container.querySelector('#stock-cui-drawer');
  const cuiMount = container.querySelector('#stock-cui-mount');

  // Íconos SVG inline
  const searchIconSlot = container.querySelector('#stock-search-icon');
  if (searchIconSlot) searchIconSlot.innerHTML = icon('search', { size: 16 });
  const cuiIconSlot = container.querySelector('#stock-cui-icon');
  if (cuiIconSlot) cuiIconSlot.innerHTML = icon('sparkle', { size: 15 });
  const cuiCloseSlot = container.querySelector('#stock-cui-close-icon');
  if (cuiCloseSlot) cuiCloseSlot.innerHTML = icon('close', { size: 15 });

  // Control del drawer discreto de Asistente IA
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

  // Buscador en vivo
  const onSearchInput = (event) => {
    localFilters.search = event.target.value;
    renderStockTable(store.getState());
  };
  searchInput?.addEventListener('input', onSearchInput);
  cleanupListeners.push(() => searchInput?.removeEventListener('input', onSearchInput));

  // Píldoras de filtro rápido
  container.querySelectorAll('[data-stock-filter]').forEach((pillBtn) => {
    const onPillClick = () => {
      localFilters.status = pillBtn.getAttribute('data-stock-filter');
      renderStockTable(store.getState());
      announce(`Filtro de inventario actualizado: ${pillBtn.textContent.trim()}.`);
    };
    pillBtn.addEventListener('click', onPillClick);
    cleanupListeners.push(() => pillBtn.removeEventListener('click', onPillClick));
  });

  function updatePillCounts(state) {
    const counts = { todos: state.inventory.length, critico: 0, alerta: 0, optimo: 0 };
    state.inventory.forEach((sku) => {
      const st = getSkuStatus(sku);
      if (counts[st] !== undefined) counts[st] += 1;
    });

    Object.entries(counts).forEach(([key, value]) => {
      const countEl = container.querySelector(`[data-count-for="${key}"]`);
      if (countEl) countEl.textContent = String(value);
    });

    container.querySelectorAll('[data-stock-filter]').forEach((btn) => {
      const isSelected = btn.getAttribute('data-stock-filter') === localFilters.status;
      btn.setAttribute('aria-pressed', String(isSelected));
    });
  }

  function renderStockTable(state) {
    updatePillCounts(state);
    if (!tableBodyEl) return;

    const rows = getFilteredInventory(state, {
      status: localFilters.status,
      category: 'todas',
      search: localFilters.search
    });

    if (summaryEl) {
      summaryEl.textContent = `${rows.length} de ${state.inventory.length} SKUs mostrados`;
    }

    if (rows.length === 0) {
      tableBodyEl.innerHTML = `
        <tr>
          <td colspan="6" class="text-center py-8" style="color: var(--ink-muted);">
            No se encontraron productos con el criterio ingresado.
          </td>
        </tr>
      `;
      return;
    }

    const activeDrawerId = state.drawerSkuId;

    tableBodyEl.innerHTML = rows
      .map((sku) => {
        const status = getSkuStatus(sku);
        const meta = getStatusMeta(status);
        const supplier = getSupplierById(state, sku.supplierId);
        const pct = Math.min(100, Math.round((sku.stock / Math.max(sku.maxStock, 1)) * 100));
        const fillColor =
          status === 'critico'
            ? 'var(--crit-solid)'
            : status === 'alerta'
              ? 'var(--warn-solid)'
              : 'var(--ok-solid)';
        const statusLabel =
          status === 'critico'
            ? 'Quiebre de stock'
            : status === 'alerta'
              ? 'Bajo stock'
              : meta.label;

        return `
          <tr class="is-interactive ${activeDrawerId === sku.id ? 'is-selected' : ''}"
              data-sku-row="${sku.id}" tabindex="0">
            <td>
              <div class="font-semibold text-xs" style="color: var(--ink-primary);">${escapeHtml(sku.name)}</div>
              <div class="font-mono text-xs" style="color: var(--ink-muted);">${sku.id} · ${escapeHtml(sku.category)}</div>
            </td>
            <td class="text-xs" style="color: var(--ink-secondary);">${escapeHtml(sku.zone)}</td>
            <td class="stock-level-cell">
              <div class="flex items-baseline justify-between gap-2 text-xs">
                <strong>${sku.stock} ${escapeHtml(sku.unit)}</strong>
                <span style="color: var(--ink-muted);">mín. ${sku.minStock}</span>
              </div>
              <div class="stock-mini-bar" aria-hidden="true">
                <div class="stock-mini-fill" style="width: ${pct}%; background: ${fillColor};"></div>
              </div>
            </td>
            <td class="text-xs" style="color: var(--ink-secondary);">
              ${supplier ? escapeHtml(supplier.name) : '—'}
            </td>
            <td>
              <span class="lf-badge ${meta.badgeClass}">${statusLabel}</span>
            </td>
            <td class="text-right">
              <button type="button" class="lf-btn lf-btn-soft text-xs" data-sku-inspect="${sku.id}"
                      style="padding: 0.3rem 0.65rem;">
                Inspeccionar
              </button>
            </td>
          </tr>
        `;
      })
      .join('');

    function openSkuDetail(skuId) {
      const sku = rows.find((item) => item.id === skuId);
      if (!sku) return;
      store.setUiContext({
        type: 'sku',
        id: sku.id,
        label: `${sku.id} · ${sku.name}`,
        detail: `${sku.stock}/${sku.minStock} ${sku.unit} en ${sku.zone}`
      });
      store.openDrawer(sku.id);
    }

    tableBodyEl.querySelectorAll('[data-sku-row]').forEach((row) => {
      const skuId = row.getAttribute('data-sku-row');
      row.addEventListener('click', () => openSkuDetail(skuId));
      row.addEventListener('keydown', (event) => {
        if (event.key === 'Enter' || event.key === ' ') {
          event.preventDefault();
          openSkuDetail(skuId);
        }
      });
    });

    tableBodyEl.querySelectorAll('[data-sku-inspect]').forEach((btn) => {
      btn.addEventListener('click', (event) => {
        event.stopPropagation();
        openSkuDetail(btn.getAttribute('data-sku-inspect'));
      });
    });
  }

  renderStockTable(store.getState());

  unsubscribeStore = store.subscribe((nextState, changeType) => {
    if (['inventory', 'drawer', 'reset'].includes(changeType)) {
      renderStockTable(nextState);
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
