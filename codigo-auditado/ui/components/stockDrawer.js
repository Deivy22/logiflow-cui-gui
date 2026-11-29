/**
 * LogiFlow S.A. — Panel Lateral Deslizable de Detalle SKU (Drawer Accesible)
 * Conserva el contexto espacial de la tabla y permite ajustes/reposiciones con persistencia.
 */

import {
  getSkuById,
  getSkuStatus,
  getStatusMeta,
  getSupplierById,
  store
} from '../../core/state/store.js';
import { navigate } from '../../core/router.js';
import { announce } from '../../core/engine/a11yManager.js';
import { icon } from './icons.js';

let drawerRoot = null;
let lastFocusedEl = null;

function renderDrawer(state) {
  if (!drawerRoot) return;

  const skuId = state.drawerSkuId;
  if (!skuId) {
    drawerRoot.innerHTML = '';
    if (lastFocusedEl && typeof lastFocusedEl.focus === 'function') {
      lastFocusedEl.focus({ preventScroll: true });
      lastFocusedEl = null;
    }
    return;
  }

  const sku = getSkuById(state, skuId);
  if (!sku) {
    drawerRoot.innerHTML = '';
    return;
  }

  if (!lastFocusedEl && document.activeElement instanceof HTMLElement) {
    lastFocusedEl = document.activeElement;
  }

  const status = getSkuStatus(sku);
  const statusMeta = getStatusMeta(status);
  const supplier = getSupplierById(state, sku.supplierId);
  const linkedIncidents = state.incidents.filter((inc) => inc.skuId === sku.id && inc.status !== 'resuelta');
  const coveragePct = Math.min(100, Math.round((sku.stock / Math.max(sku.maxStock, 1)) * 100));
  const daysCoverage = sku.dailyDemand > 0 ? Math.floor(sku.stock / sku.dailyDemand) : 0;
  const recommendedOrder = Math.max(sku.minStock - sku.stock + 20, 25);

  const barColor = status === 'critico'
    ? 'var(--crit-solid)'
    : status === 'alerta'
      ? 'var(--warn-solid)'
      : 'var(--ok-solid)';

  drawerRoot.innerHTML = `
    <div class="lf-drawer-overlay" id="sku-drawer-overlay">
      <aside class="lf-drawer-panel" role="dialog" aria-modal="true" aria-labelledby="drawer-sku-title">
        <header class="lf-drawer-header">
          <div class="min-w-0">
            <div class="flex items-center gap-2 flex-wrap">
              <span class="font-mono text-xs font-semibold px-2 py-0.5 rounded"
                    style="background: var(--bg-surface); border: 1px solid var(--border-subtle); color: var(--ink-secondary);">
                ${sku.id}
              </span>
              <span class="lf-badge ${statusMeta.badgeClass}">${statusMeta.label}</span>
            </div>
            <h2 id="drawer-sku-title" class="text-base font-semibold mt-2 mb-0.5" style="color: var(--ink-primary);">
              ${sku.name}
            </h2>
            <p class="text-xs m-0" style="color: var(--ink-muted);">
              ${sku.category} · ${sku.zone}
            </p>
          </div>
          <button type="button" id="drawer-close-btn" class="lf-btn lf-btn-ghost"
                  style="padding: 0.4rem;" aria-label="Cerrar panel de detalle">
            ${icon('close', { size: 18 })}
          </button>
        </header>

        <div class="lf-drawer-body">
          <!-- Indicador de stock y cobertura -->
          <section class="lf-card-subtle" aria-label="Nivel de inventario">
            <div class="flex items-baseline justify-between gap-2">
              <span class="text-xs font-semibold uppercase tracking-wide" style="color: var(--ink-muted);">Stock actual</span>
              <span class="text-xs" style="color: var(--ink-muted);">Actualizado: ${sku.lastUpdated}</span>
            </div>
            <div class="flex items-baseline gap-2 mt-1">
              <span class="text-2xl font-bold" style="color: var(--ink-primary);">${sku.stock}</span>
              <span class="text-sm" style="color: var(--ink-secondary);">${sku.unit}</span>
              <span class="text-xs ml-auto" style="color: var(--ink-muted);">Mínimo: ${sku.minStock} · Máx: ${sku.maxStock}</span>
            </div>
            <div class="w-full h-2.5 rounded-full mt-2.5 overflow-hidden" style="background: var(--border-subtle);">
              <div class="h-full rounded-full" style="width: ${coveragePct}%; background: ${barColor};"></div>
            </div>
            <div class="grid grid-cols-2 gap-2 mt-3 text-xs">
              <div class="p-2 rounded-lg" style="background: var(--bg-surface); border: 1px solid var(--border-subtle);">
                <div style="color: var(--ink-muted);">Cobertura estimada</div>
                <div class="font-semibold mt-0.5" style="color: var(--ink-primary);">${daysCoverage} días (${sku.dailyDemand}/día)</div>
              </div>
              <div class="p-2 rounded-lg" style="background: var(--bg-surface); border: 1px solid var(--border-subtle);">
                <div style="color: var(--ink-muted);">Costo unitario</div>
                <div class="font-semibold mt-0.5" style="color: var(--ink-primary);">$${sku.unitCost} USD</div>
              </div>
            </div>
          </section>

          <!-- Ajuste rápido de bodega -->
          <section class="lf-card" style="padding: 0.95rem;" aria-label="Ajuste rápido de existencias">
            <h3 class="text-xs font-semibold uppercase tracking-wide m-0 mb-2.5" style="color: var(--ink-muted);">
              Ajuste rápido en inventario
            </h3>
            <div class="flex items-center gap-2 flex-wrap">
              <button type="button" class="lf-btn lf-btn-ghost text-xs" data-adjust="-5">
                ${icon('minus', { size: 14 })} 5 ${sku.unit}
              </button>
              <button type="button" class="lf-btn lf-btn-soft text-xs" data-adjust="10">
                ${icon('plus', { size: 14 })} 10 ${sku.unit}
              </button>
              <button type="button" class="lf-btn lf-btn-soft text-xs" data-adjust="25">
                ${icon('plus', { size: 14 })} 25 ${sku.unit}
              </button>
            </div>
          </section>

          <!-- Proveedor asociado -->
          ${supplier ? `
            <section class="lf-card" style="padding: 0.95rem;" aria-label="Proveedor asociado">
              <div class="flex items-center justify-between gap-2">
                <div>
                  <div class="text-xs font-semibold uppercase tracking-wide" style="color: var(--ink-muted);">Proveedor</div>
                  <div class="text-sm font-semibold mt-0.5" style="color: var(--ink-primary);">${supplier.name}</div>
                  <div class="text-xs mt-0.5" style="color: var(--ink-secondary);">
                    OTIF ${supplier.otif}% · Lead time ${supplier.leadTimeDays} días · ${supplier.city}
                  </div>
                </div>
                <button type="button" id="drawer-go-supplier" class="lf-btn lf-btn-ghost text-xs">
                  <span>Ver</span>
                  ${icon('arrowRight', { size: 13 })}
                </button>
              </div>
            </section>
          ` : ''}

          <!-- Incidencias AR vinculadas -->
          ${linkedIncidents.length > 0 ? `
            <section class="p-3 rounded-xl" style="background: var(--warn-bg); border: 1px solid var(--warn-border);" aria-label="Alertas AR vinculadas">
              <div class="flex items-center justify-between gap-2">
                <div class="flex items-center gap-1.5 text-xs font-semibold" style="color: var(--warn-ink);">
                  ${icon('ar', { size: 15 })}
                  <span>${linkedIncidents.length} incidencia(s) AR activa(s) en este SKU</span>
                </div>
                <button type="button" id="drawer-go-ar" class="lf-btn lf-btn-ghost text-xs" style="padding: 0.2rem 0.5rem;">
                  Revisar
                </button>
              </div>
              <p class="text-xs mt-1.5 mb-0" style="color: var(--warn-ink);">
                ${linkedIncidents[0].id}: ${linkedIncidents[0].title}
              </p>
            </section>
          ` : ''}

          <!-- Trazabilidad reciente -->
          <section aria-label="Últimos movimientos">
            <h3 class="text-xs font-semibold uppercase tracking-wide m-0 mb-2" style="color: var(--ink-muted);">
              Movimientos recientes
            </h3>
            <ul class="list-none m-0 p-0 flex flex-col gap-2">
              ${sku.movements.map((mov) => `
                <li class="flex items-center justify-between gap-2 text-xs p-2.5 rounded-lg"
                    style="background: var(--bg-subtle); border: 1px solid var(--border-subtle);">
                  <div class="min-w-0">
                    <div class="font-medium truncate" style="color: var(--ink-primary);">${mov.note}</div>
                    <div style="color: var(--ink-muted);">${mov.date} · ${mov.type}</div>
                  </div>
                  <span class="font-mono font-semibold shrink-0"
                        style="color: ${mov.qty >= 0 ? 'var(--ok-ink)' : 'var(--crit-ink)'};">
                    ${mov.qty >= 0 ? `+${mov.qty}` : mov.qty}
                  </span>
                </li>
              `).join('')}
            </ul>
          </section>
        </div>

        <footer class="lf-drawer-footer">
          <button type="button" id="drawer-cancel-btn" class="lf-btn lf-btn-ghost text-xs">
            Cerrar
          </button>
          <button type="button" id="drawer-replenish-btn" class="lf-btn lf-btn-primary text-xs">
            ${icon('check', { size: 15 })}
            <span>Solicitar reposición (+${recommendedOrder})</span>
          </button>
        </footer>
      </aside>
    </div>
  `;

  // Listeners del drawer
  const overlay = drawerRoot.querySelector('#sku-drawer-overlay');
  const closeBtn = drawerRoot.querySelector('#drawer-close-btn');
  const cancelBtn = drawerRoot.querySelector('#drawer-cancel-btn');
  const replenishBtn = drawerRoot.querySelector('#drawer-replenish-btn');

  overlay?.addEventListener('click', (event) => {
    if (event.target === overlay) store.closeDrawer();
  });

  closeBtn?.addEventListener('click', () => store.closeDrawer());
  cancelBtn?.addEventListener('click', () => store.closeDrawer());

  drawerRoot.querySelectorAll('[data-adjust]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const delta = Number(btn.getAttribute('data-adjust'));
      store.adjustSkuStock(sku.id, delta, `Ajuste rápido desde detalle (${delta > 0 ? '+' : ''}${delta})`);
      announce(`Stock de ${sku.id} ajustado en ${delta} ${sku.unit}.`);
    });
  });

  replenishBtn?.addEventListener('click', () => {
    const result = store.requestReplenishment(sku.id, recommendedOrder);
    if (result) {
      announce(`Reposición de ${result.quantity} ${sku.unit} aplicada a ${sku.id}.`);
    }
  });

  drawerRoot.querySelector('#drawer-go-supplier')?.addEventListener('click', () => {
    store.closeDrawer();
    navigate('#/proveedores');
  });

  drawerRoot.querySelector('#drawer-go-ar')?.addEventListener('click', () => {
    store.closeDrawer();
    navigate('#/incidencias');
  });

  closeBtn?.focus({ preventScroll: true });
}

export function initStockDrawer() {
  drawerRoot = document.getElementById('drawer-root');

  const handleKeydown = (event) => {
    if (event.key === 'Escape' && store.getState().drawerSkuId) {
      store.closeDrawer();
    }
  };
  window.addEventListener('keydown', handleKeydown);

  const unsubscribe = store.subscribe((nextState, changeType) => {
    if (['drawer', 'inventory', 'incidents', 'reset'].includes(changeType)) {
      renderDrawer(nextState);
    }
  });

  return () => {
    window.removeEventListener('keydown', handleKeydown);
    unsubscribe();
  };
}
