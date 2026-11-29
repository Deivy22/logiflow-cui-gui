/**
 * LogiFlow S.A. — Controlador de Vista: Desempeño de Proveedores (#/proveedores)
 * Selector de periodo, 3 KPIs, gráfico horizontal pastel y enlaces directos a SKUs.
 */

import {
  getStatusMeta,
  getSupplierStatus,
  store
} from '../../../core/state/store.js';
import { announce } from '../../../core/engine/a11yManager.js';
import { mountCuiPanel } from '../../components/cuiPanel.js';
import {
  destroyChart,
  readChartThemeTokens,
  renderChart
} from '../../components/chartManager.js';
import { icon } from '../../components/icons.js';

const CHART_ID = 'prov-delay-chart';

const PERIOD_MODIFIERS = {
  '30d': { label: 'Últimos 30 días', otifDelta: 0, delayFactor: 1.0 },
  '90d': { label: 'Trimestre (90d)', otifDelta: -1, delayFactor: 1.08 },
  anual: { label: 'Acumulado anual', otifDelta: 2, delayFactor: 0.92 }
};

let activePeriod = '30d';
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

function getAdjustedSuppliers(state, periodKey) {
  const mod = PERIOD_MODIFIERS[periodKey] || PERIOD_MODIFIERS['30d'];
  return state.suppliers.map((sup) => {
    const otif = Math.max(60, Math.min(100, sup.otif + mod.otifDelta));
    const avgDelayDays = Number((sup.leadTimeDays * mod.delayFactor).toFixed(1));
    return {
      ...sup,
      otif,
      avgDelayDays
    };
  });
}

export function init({ container, navigate }) {
  cleanupListeners = [];
  activePeriod = '30d';
  if (!container) return;

  const periodSelect = container.querySelector('#prov-period-select');
  const periodBadge = container.querySelector('#prov-period-badge');
  const kpiGridEl = container.querySelector('#prov-kpi-grid');
  const chartCanvasEl = container.querySelector(`#${CHART_ID}`);
  const cardsListEl = container.querySelector('#prov-cards-list');
  const listCountEl = container.querySelector('#prov-list-count');
  const openCuiBtn = container.querySelector('#prov-open-cui-btn');
  const closeCuiBtn = container.querySelector('#prov-close-cui-btn');
  const cuiBackdrop = container.querySelector('#prov-cui-backdrop');
  const cuiDrawer = container.querySelector('#prov-cui-drawer');
  const cuiMount = container.querySelector('#prov-cui-mount');

  const cuiIconSlot = container.querySelector('#prov-cui-icon');
  if (cuiIconSlot) cuiIconSlot.innerHTML = icon('sparkle', { size: 15 });
  const cuiCloseSlot = container.querySelector('#prov-cui-close-icon');
  if (cuiCloseSlot) cuiCloseSlot.innerHTML = icon('close', { size: 15 });

  // Drawer discreto de Asistente IA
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

  // Selector de periodo
  const onPeriodChange = (event) => {
    activePeriod = event.target.value;
    renderView(store.getState(), true);
    const label = PERIOD_MODIFIERS[activePeriod]?.label || activePeriod;
    announce(`Periodo de evaluación actualizado a ${label}.`);
  };
  periodSelect?.addEventListener('change', onPeriodChange);
  cleanupListeners.push(() => periodSelect?.removeEventListener('change', onPeriodChange));

  function renderKpis(suppliers) {
    if (!kpiGridEl) return;

    const avgOtif = Math.round(suppliers.reduce((sum, s) => sum + s.otif, 0) / suppliers.length);
    const avgDelay = (
      suppliers.reduce((sum, s) => sum + s.avgDelayDays, 0) / suppliers.length
    ).toFixed(1);
    const criticalSuppliers = suppliers.filter((s) => getSupplierStatus(s) === 'critico');
    const alertSuppliers = suppliers.filter((s) => getSupplierStatus(s) === 'alerta');

    const kpis = [
      {
        label: 'Cumplimiento Global OTIF',
        value: `${avgOtif}%`,
        hint: 'Meta operativa de LogiFlow: 90%',
        badge: avgOtif >= 90 ? { cls: 'lf-badge-ok', text: 'En meta' } : { cls: 'lf-badge-warn', text: 'Bajo meta' }
      },
      {
        label: 'Retraso / Entrega Promedio',
        value: `${avgDelay} días`,
        hint: `${suppliers.reduce((sum, s) => sum + s.delayedOrders, 0)} entregas fuera de ventana`,
        badge: Number(avgDelay) <= 3 ? { cls: 'lf-badge-ok', text: 'Ágil' } : { cls: 'lf-badge-warn', text: 'Mejorable' }
      },
      {
        label: 'Proveedores Críticos',
        value: String(criticalSuppliers.length),
        hint: `${alertSuppliers.length} adicional(es) en seguimiento preventivo`,
        badge: criticalSuppliers.length > 0 ? { cls: 'lf-badge-crit', text: 'Requiere acción' } : { cls: 'lf-badge-ok', text: 'Controlado' }
      }
    ];

    kpiGridEl.innerHTML = kpis
      .map(
        (kpi) => `
          <article class="prov-kpi-card">
            <div class="flex items-center justify-between gap-2">
              <span class="prov-kpi-label">${escapeHtml(kpi.label)}</span>
              <span class="lf-badge ${kpi.badge.cls}">${kpi.badge.text}</span>
            </div>
            <div class="prov-kpi-value">${escapeHtml(kpi.value)}</div>
            <div class="prov-kpi-hint">${escapeHtml(kpi.hint)}</div>
          </article>
        `
      )
      .join('');
  }

  function renderHorizontalChart(state, suppliers) {
    if (!chartCanvasEl) return;
    const tokens = readChartThemeTokens();
    const sorted = [...suppliers].sort((a, b) => b.avgDelayDays - a.avgDelayDays);
    const barColors = sorted.map((s) =>
      s.avgDelayDays >= 4.5 ? tokens.c4 : s.avgDelayDays >= 3.1 ? tokens.c3 : tokens.c2
    );

    renderChart(
      chartCanvasEl,
      {
        type: 'bar',
        data: {
          labels: sorted.map((s) => s.name),
          datasets: [
            {
              label: 'Días promedio de entrega',
              data: sorted.map((s) => s.avgDelayDays),
              backgroundColor: barColors,
              borderRadius: 7,
              barThickness: 24
            }
          ]
        },
        options: {
          indexAxis: 'y',
          onClick: (_evt, elements) => {
            if (!elements.length) return;
            const target = sorted[elements[0].index];
            if (!target) return;
            store.setUiContext({
              type: 'supplier',
              id: target.id,
              label: `${target.name} (OTIF ${target.otif}%)`,
              detail: `${target.avgDelayDays} días promedio · ${target.delayedOrders} retrasos`
            });
            announce(`Proveedor enfocado desde gráfico: ${target.name}.`);
          },
          scales: {
            x: {
              beginAtZero: true,
              title: { display: true, text: 'Días', color: tokens.inkSecondary }
            }
          }
        }
      },
      { reduceMotion: Boolean(state.preferences.reduceMotion) }
    );
  }

  function renderSupplierCards(state, suppliers) {
    if (!cardsListEl) return;
    if (listCountEl) listCountEl.textContent = `${suppliers.length} proveedores activos`;

    const focusedId = state.uiContext?.type === 'supplier' ? state.uiContext.id : null;
    const sorted = [...suppliers].sort((a, b) => a.otif - b.otif);

    cardsListEl.innerHTML = sorted
      .map((sup) => {
        const riskStatus = getSupplierStatus(sup);
        const riskMeta = getStatusMeta(riskStatus);
        const riskLabel =
          riskStatus === 'critico'
            ? 'Riesgo alto'
            : riskStatus === 'alerta'
              ? 'Riesgo medio'
              : 'Confiable';
        const linkedSkus = state.inventory.filter((sku) => sku.supplierId === sup.id);

        return `
          <article class="prov-item-card ${focusedId === sup.id ? 'is-focused' : ''}" data-supplier-card="${sup.id}">
            <div class="flex items-start justify-between gap-2">
              <div class="min-w-0">
                <div class="flex items-center gap-2 flex-wrap">
                  <h3 class="text-sm font-bold m-0" style="color: var(--ink-primary);">${escapeHtml(sup.name)}</h3>
                  <span class="lf-badge ${riskMeta.badgeClass}">${riskLabel}</span>
                </div>
                <p class="text-xs m-0 mt-0.5" style="color: var(--ink-muted);">
                  ${escapeHtml(sup.category)} · ${escapeHtml(sup.city)} · ${sup.monthlyDeliveries} entregas/mes
                </p>
              </div>
              <button type="button" class="lf-btn lf-btn-ghost text-xs shrink-0" data-focus-sup="${sup.id}"
                      style="padding: 0.25rem 0.55rem;">
                Analizar IA
              </button>
            </div>

            <div class="prov-metrics-row">
              <div class="prov-metric-pill">
                <div class="prov-metric-k">OTIF</div>
                <div class="prov-metric-v">${sup.otif}%</div>
              </div>
              <div class="prov-metric-pill">
                <div class="prov-metric-k">Entrega prom.</div>
                <div class="prov-metric-v">${sup.avgDelayDays} d</div>
              </div>
              <div class="prov-metric-pill">
                <div class="prov-metric-k">Defectos</div>
                <div class="prov-metric-v">${sup.defectRate}%</div>
              </div>
            </div>

            <div class="prov-sku-links">
              <span class="text-xs font-medium" style="color: var(--ink-muted);">SKUs suministrados:</span>
              ${
                linkedSkus.length > 0
                  ? linkedSkus
                      .map(
                        (sku) => `
                          <button type="button" class="prov-sku-chip" data-open-sku="${sku.id}"
                                  title="Abrir detalle de ${escapeHtml(sku.name)}">
                            ${sku.id}
                          </button>
                        `
                      )
                      .join('')
                  : '<span class="text-xs" style="color: var(--ink-muted);">Sin SKUs asignados</span>'
              }
              <button type="button" class="lf-btn lf-btn-ghost text-xs ml-auto" data-go-stock="true"
                      style="padding: 0.2rem 0.5rem;">
                <span>Ir a Stock</span>
                ${icon('arrowRight', { size: 12 })}
              </button>
            </div>
          </article>
        `;
      })
      .join('');

    cardsListEl.querySelectorAll('[data-open-sku]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const skuId = btn.getAttribute('data-open-sku');
        if (skuId) store.openDrawer(skuId);
      });
    });

    cardsListEl.querySelectorAll('[data-focus-sup]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const supId = btn.getAttribute('data-focus-sup');
        const sup = suppliers.find((s) => s.id === supId);
        if (!sup) return;
        store.setUiContext({
          type: 'supplier',
          id: sup.id,
          label: `${sup.name} (OTIF ${sup.otif}%)`,
          detail: `${sup.avgDelayDays} días promedio · ${sup.defectRate}% defectos`
        });
        setCuiOpen(true);
      });
    });

    cardsListEl.querySelectorAll('[data-go-stock]').forEach((btn) => {
      btn.addEventListener('click', () => navigate('#/stock'));
    });
  }

  function renderView(state, rebuildChart = false) {
    const mod = PERIOD_MODIFIERS[activePeriod] || PERIOD_MODIFIERS['30d'];
    if (periodBadge) periodBadge.textContent = mod.label;

    const adjusted = getAdjustedSuppliers(state, activePeriod);
    renderKpis(adjusted);
    renderSupplierCards(state, adjusted);
    if (rebuildChart) {
      renderHorizontalChart(state, adjusted);
    }
  }

  renderView(store.getState(), true);

  unsubscribeStore = store.subscribe((nextState, changeType) => {
    if (['context', 'inventory', 'preferences', 'reset'].includes(changeType)) {
      const shouldRedrawChart = ['preferences', 'reset'].includes(changeType);
      renderView(nextState, shouldRedrawChart);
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
  destroyChart(CHART_ID);
  cleanupListeners.forEach((fn) => fn());
  cleanupListeners = [];
}
