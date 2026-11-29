/**
 * LogiFlow S.A. — Controlador de Vista: Análisis Multimodal (#/analisis)
 * Sincronización bidireccional GUI (70%) ↔ CUI (30%) con limpieza total en destroy().
 */

import {
  getFilteredInventory,
  getSkuStatus,
  getStatusMeta,
  store
} from '../../../core/state/store.js';
import {
  buildProactiveInsight,
  buildRoleKpis,
  getRoleProfile
} from '../../../core/engine/activeInference.js';
import { processCuiCommand } from '../../../core/engine/cuiEngine.js';
import { announce } from '../../../core/engine/a11yManager.js';
import { mountCuiPanel } from '../../components/cuiPanel.js';
import {
  destroyChart,
  readChartThemeTokens,
  renderChart
} from '../../components/chartManager.js';
import { icon } from '../../components/icons.js';

const CHART_ID = 'analisis-main-chart';

let unmountCui = null;
let unsubscribeStore = null;
let cleanupListeners = [];

function escapeHtml(value) {
  return String(value || '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;');
}

function getMetricTitle(metric) {
  if (metric === 'otif') {
    return {
      title: 'Cumplimiento OTIF por Proveedor (%)',
      caption: 'Pulsa una barra para inspeccionar el proveedor en el Asistente IA.'
    };
  }
  if (metric === 'categorias') {
    return {
      title: 'Unidades en Stock por Categoría',
      caption: 'Pulsa una categoría para filtrar la tabla y sincronizar el contexto IA.'
    };
  }
  return {
    title: 'Nivel de Stock vs. Mínimo de Seguridad',
    caption: 'Pulsa cualquier barra para enfocar ese SKU en la tabla y el Asistente IA.'
  };
}

export function init({ container }) {
  cleanupListeners = [];
  if (!container) return;

  const rootEl = container.querySelector('#analisis-root');
  const rolePillEl = container.querySelector('#analisis-role-pill');
  const filterPillsEl = container.querySelector('#analisis-filter-pills');
  const insightEl = container.querySelector('#analisis-insight-banner');
  const kpiGridEl = container.querySelector('#analisis-kpi-grid');
  const chartHeadingEl = container.querySelector('#analisis-chart-heading');
  const chartCaptionEl = container.querySelector('#analisis-chart-caption');
  const chartCanvasEl = container.querySelector(`#${CHART_ID}`);
  const tableCountEl = container.querySelector('#analisis-table-count');
  const tableBodyEl = container.querySelector('#analisis-table-body');
  const cuiMountEl = container.querySelector('#analisis-cui-mount');
  const cuiBackdropEl = container.querySelector('#analisis-cui-backdrop');
  const openCuiBtn = container.querySelector('#analisis-open-cui-btn');
  const closeCuiBtn = container.querySelector('#analisis-close-cui-btn');

  // Íconos estáticos del botón CUI móvil
  const cuiBtnIcon = container.querySelector('#analisis-cui-btn-icon');
  if (cuiBtnIcon) cuiBtnIcon.innerHTML = icon('sparkle', { size: 16 });
  const cuiCloseIcon = container.querySelector('#analisis-cui-close-icon');
  if (cuiCloseIcon) cuiCloseIcon.innerHTML = icon('close', { size: 15 });

  // Control del drawer modal del CUI en Tablet/Mobile
  function setMobileCuiOpen(isOpen) {
    if (!rootEl || !cuiBackdropEl) return;
    rootEl.classList.toggle('is-cui-open', isOpen);
    cuiBackdropEl.hidden = !isOpen;
    openCuiBtn?.setAttribute('aria-expanded', String(isOpen));
    if (isOpen) {
      cuiMountEl?.querySelector('#cui-input')?.focus({ preventScroll: true });
    }
  }

  const onOpenCui = () => setMobileCuiOpen(true);
  const onCloseCui = () => setMobileCuiOpen(false);
  const onKeydown = (event) => {
    if (event.key === 'Escape' && rootEl?.classList.contains('is-cui-open')) {
      setMobileCuiOpen(false);
    }
  };

  openCuiBtn?.addEventListener('click', onOpenCui);
  closeCuiBtn?.addEventListener('click', onCloseCui);
  cuiBackdropEl?.addEventListener('click', onCloseCui);
  window.addEventListener('keydown', onKeydown);
  cleanupListeners.push(() => {
    openCuiBtn?.removeEventListener('click', onOpenCui);
    closeCuiBtn?.removeEventListener('click', onCloseCui);
    cuiBackdropEl?.removeEventListener('click', onCloseCui);
    window.removeEventListener('keydown', onKeydown);
  });

  // Montar panel CUI reutilizable (30%)
  unmountCui = mountCuiPanel(cuiMountEl);

  // Listeners de pestañas de métrica del gráfico
  container.querySelectorAll('[data-chart-metric]').forEach((tabBtn) => {
    const onTabClick = () => {
      const metric = tabBtn.getAttribute('data-chart-metric');
      store.setAnalysisFilters({ chartMetric: metric });
    };
    tabBtn.addEventListener('click', onTabClick);
    cleanupListeners.push(() => tabBtn.removeEventListener('click', onTabClick));
  });

  // Listeners de filtros rápidos de estado en tabla
  container.querySelectorAll('[data-status-filter]').forEach((pillBtn) => {
    const onPillClick = () => {
      const status = pillBtn.getAttribute('data-status-filter');
      store.setAnalysisFilters({ status });
    };
    pillBtn.addEventListener('click', onPillClick);
    cleanupListeners.push(() => pillBtn.removeEventListener('click', onPillClick));
  });

  function renderFilterPills(state) {
    if (!filterPillsEl) return;
    const { status, category, search, chartMetric } = state.analysisFilters;
    const pills = [];

    if (status !== 'todos') {
      pills.push({
        label: `Estado: ${getStatusMeta(status).label}`,
        clear: () => store.setAnalysisFilters({ status: 'todos' })
      });
    }
    if (category !== 'todas') {
      pills.push({
        label: `Categoría: ${category}`,
        clear: () => store.setAnalysisFilters({ category: 'todas' })
      });
    }
    if (search.trim()) {
      pills.push({
        label: `Búsqueda: "${search.trim()}"`,
        clear: () => store.setAnalysisFilters({ search: '' })
      });
    }

    const metricLabels = { stock: 'Stock vs. Mínimo', otif: 'OTIF Proveedores', categorias: 'Categorías' };

    filterPillsEl.innerHTML = `
      <span class="text-xs font-semibold" style="color: var(--ink-muted);">Estado sincronizado:</span>
      <span class="lf-badge lf-badge-info">Gráfico: ${metricLabels[chartMetric] || 'Stock'}</span>
      ${
        pills.length === 0
          ? '<span class="text-xs" style="color: var(--ink-muted);">Sin filtros restrictivos (mostrando catálogo completo)</span>'
          : pills
              .map(
                (p, idx) => `
                  <span class="analisis-active-pill">
                    <span>${escapeHtml(p.label)}</span>
                    <button type="button" data-clear-pill="${idx}" aria-label="Quitar ${escapeHtml(p.label)}">
                      ${icon('close', { size: 12 })}
                    </button>
                  </span>
                `
              )
              .join('') +
            `<button type="button" id="analisis-reset-filters" class="lf-btn lf-btn-ghost text-xs" style="padding: 0.2rem 0.55rem;">
               Limpiar filtros
             </button>`
      }
    `;

    filterPillsEl.querySelectorAll('[data-clear-pill]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const idx = Number(btn.getAttribute('data-clear-pill'));
        pills[idx]?.clear();
      });
    });

    filterPillsEl.querySelector('#analisis-reset-filters')?.addEventListener('click', () => {
      store.resetAnalysisFilters();
    });
  }

  function renderProactiveBanner(state) {
    if (!insightEl) return;
    const insight = buildProactiveInsight(state);
    if (!insight) {
      insightEl.hidden = true;
      insightEl.innerHTML = '';
      return;
    }

    insightEl.hidden = false;
    insightEl.setAttribute('data-tone', insight.tone);
    insightEl.innerHTML = `
      <div class="flex items-start gap-2.5 min-w-0">
        <span class="mt-0.5 shrink-0" style="color: var(--ai-ink);">${icon('sparkle', { size: 17 })}</span>
        <div class="min-w-0">
          <div class="text-xs font-semibold" style="color: var(--ink-primary);">${escapeHtml(insight.badge)}</div>
          <p class="text-xs m-0 mt-0.5" style="color: var(--ink-secondary);">${escapeHtml(insight.text)}</p>
        </div>
      </div>
      <button type="button" id="analisis-insight-cta" class="lf-btn lf-btn-soft text-xs shrink-0">
        ${escapeHtml(insight.ctaLabel)}
      </button>
    `;

    insightEl.querySelector('#analisis-insight-cta')?.addEventListener('click', () => {
      processCuiCommand(insight.command);
    });
  }

  function renderKpis(state) {
    if (!kpiGridEl) return;
    // Mostrar exactamente 3 tarjetas KPI prioritarias para baja carga cognitiva
    const topThree = buildRoleKpis(state).slice(0, 3);
    const activeCtxId = state.uiContext?.type === 'kpi' ? state.uiContext.id : null;

    kpiGridEl.innerHTML = topThree
      .map((kpi) => {
        const badgeClass =
          kpi.tone === 'crit'
            ? 'lf-badge-crit'
            : kpi.tone === 'warn'
              ? 'lf-badge-warn'
              : 'lf-badge-ok';
        const isSelected = activeCtxId === kpi.id;
        return `
          <button type="button" class="analisis-kpi-card ${isSelected ? 'is-selected' : ''}"
                  data-kpi-id="${kpi.id}" aria-pressed="${isSelected}">
            <div class="flex items-center justify-between gap-2 w-full">
              <span class="analisis-kpi-label">${escapeHtml(kpi.label)}</span>
              <span class="lf-badge ${badgeClass}">${kpi.tone === 'crit' ? 'Atención' : kpi.tone === 'warn' ? 'Seguimiento' : 'Estable'}</span>
            </div>
            <div class="analisis-kpi-value">${escapeHtml(kpi.value)}</div>
            <div class="analisis-kpi-hint">${escapeHtml(kpi.hint)}</div>
          </button>
        `;
      })
      .join('');

    kpiGridEl.querySelectorAll('[data-kpi-id]').forEach((cardBtn) => {
      cardBtn.addEventListener('click', () => {
        const id = cardBtn.getAttribute('data-kpi-id');
        const kpi = topThree.find((item) => item.id === id);
        if (!kpi) return;

        // Sincronización GUI → CUI
        store.setUiContext({
          type: 'kpi',
          id: kpi.id,
          label: `${kpi.label}: ${kpi.value}`,
          detail: kpi.contextDetail
        });

        if (kpi.filterAction) {
          store.setAnalysisFilters(kpi.filterAction);
        } else if (kpi.chartMetric) {
          store.setAnalysisFilters({ chartMetric: kpi.chartMetric });
        }

        announce(`KPI sincronizado con el asistente: ${kpi.label} (${kpi.value}).`);
      });
    });
  }

  function renderMainChart(state) {
    const metric = state.analysisFilters.chartMetric || 'stock';
    const meta = getMetricTitle(metric);
    if (chartHeadingEl) chartHeadingEl.textContent = meta.title;
    if (chartCaptionEl) chartCaptionEl.textContent = meta.caption;

    container.querySelectorAll('[data-chart-metric]').forEach((btn) => {
      btn.setAttribute('aria-selected', String(btn.getAttribute('data-chart-metric') === metric));
    });

    if (!chartCanvasEl) return;
    const tokens = readChartThemeTokens();
    const reduceMotion = Boolean(state.preferences.reduceMotion);

    if (metric === 'otif') {
      const suppliers = state.suppliers;
      const barColors = suppliers.map((s) =>
        s.otif < 80 ? tokens.c4 : s.otif < 90 ? tokens.c3 : tokens.c2
      );

      renderChart(
        chartCanvasEl,
        {
          type: 'bar',
          data: {
            labels: suppliers.map((s) => s.name.split(' ').slice(0, 2).join(' ')),
            datasets: [
              {
                label: 'Cumplimiento OTIF (%)',
                data: suppliers.map((s) => s.otif),
                backgroundColor: barColors,
                borderRadius: 8,
                maxBarThickness: 44
              }
            ]
          },
          options: {
            onClick: (_evt, elements) => {
              if (!elements.length) return;
              const sup = suppliers[elements[0].index];
              if (!sup) return;
              store.setUiContext({
                type: 'supplier',
                id: sup.id,
                label: `${sup.name} (OTIF ${sup.otif}%)`,
                detail: `Lead time ${sup.leadTimeDays} días · ${sup.delayedOrders} retrasos`
              });
              announce(`Proveedor enfocado desde el gráfico: ${sup.name}.`);
            },
            scales: {
              y: { beginAtZero: true, max: 100 }
            }
          }
        },
        { reduceMotion }
      );
      return;
    }

    if (metric === 'categorias') {
      const grouped = new Map();
      state.inventory.forEach((sku) => {
        grouped.set(sku.category, (grouped.get(sku.category) || 0) + sku.stock);
      });
      const labels = [...grouped.keys()];
      const values = [...grouped.values()];
      const palette = [tokens.c1, tokens.c2, tokens.c3, tokens.c5, tokens.c4];

      renderChart(
        chartCanvasEl,
        {
          type: 'bar',
          data: {
            labels,
            datasets: [
              {
                label: 'Existencias totales',
                data: values,
                backgroundColor: labels.map((_, idx) => palette[idx % palette.length]),
                borderRadius: 8,
                maxBarThickness: 52
              }
            ]
          },
          options: {
            onClick: (_evt, elements) => {
              if (!elements.length) return;
              const category = labels[elements[0].index];
              if (!category) return;
              store.setAnalysisFilters({ category });
              store.setUiContext({
                type: 'chart',
                id: category,
                label: `Categoría: ${category}`,
                detail: `Stock consolidado: ${grouped.get(category)} unidades`
              });
              announce(`Categoría filtrada desde gráfico: ${category}.`);
            },
            scales: {
              y: { beginAtZero: true }
            }
          }
        },
        { reduceMotion }
      );
      return;
    }

    // Métrica por defecto: Stock actual vs. mínimo de seguridad (con datos filtrados)
    const rows = getFilteredInventory(state);
    const items = rows.length > 0 ? rows : state.inventory;
    const stockColors = items.map((sku) => {
      const st = getSkuStatus(sku);
      if (st === 'critico') return tokens.c4;
      if (st === 'alerta') return tokens.c3;
      return tokens.c2;
    });

    renderChart(
      chartCanvasEl,
      {
        type: 'bar',
        data: {
          labels: items.map((sku) => sku.id),
          datasets: [
            {
              label: 'Stock actual',
              data: items.map((sku) => sku.stock),
              backgroundColor: stockColors,
              borderRadius: 7,
              maxBarThickness: 32
            },
            {
              label: 'Mínimo de seguridad',
              data: items.map((sku) => sku.minStock),
              backgroundColor: tokens.c1,
              borderRadius: 7,
              maxBarThickness: 32
            }
          ]
        },
        options: {
          onClick: (_evt, elements) => {
            if (!elements.length) return;
            const sku = items[elements[0].index];
            if (!sku) return;
            store.setUiContext({
              type: 'sku',
              id: sku.id,
              label: `${sku.id} · ${sku.name}`,
              detail: `${sku.stock}/${sku.minStock} ${sku.unit} en ${sku.zone}`
            });
            announce(`SKU enfocado desde gráfico: ${sku.id}.`);
          },
          scales: {
            y: { beginAtZero: true }
          }
        }
      },
      { reduceMotion }
    );
  }

  function renderTable(state) {
    if (!tableBodyEl) return;

    const currentStatus = state.analysisFilters.status;
    container.querySelectorAll('[data-status-filter]').forEach((btn) => {
      btn.setAttribute('aria-pressed', String(btn.getAttribute('data-status-filter') === currentStatus));
    });

    const filtered = getFilteredInventory(state);
    if (tableCountEl) {
      tableCountEl.textContent = `Mostrando ${filtered.length} de ${state.inventory.length} referencias · Clic en una fila para sincronizar con el Asistente IA`;
    }

    if (filtered.length === 0) {
      tableBodyEl.innerHTML = `
        <tr>
          <td colspan="5" class="text-center py-6" style="color: var(--ink-muted);">
            No hay referencias que coincidan con los filtros actuales.
          </td>
        </tr>
      `;
      return;
    }

    const selectedSkuId = state.uiContext?.type === 'sku' ? state.uiContext.id : null;

    tableBodyEl.innerHTML = filtered
      .map((sku) => {
        const status = getSkuStatus(sku);
        const meta = getStatusMeta(status);
        const isSelected = sku.id === selectedSkuId;
        return `
          <tr class="is-interactive ${isSelected ? 'is-selected' : ''}" data-row-sku="${sku.id}" tabindex="0">
            <td>
              <div class="font-semibold text-xs" style="color: var(--ink-primary);">${escapeHtml(sku.name)}</div>
              <div class="font-mono text-xs" style="color: var(--ink-muted);">${sku.id} · ${escapeHtml(sku.category)}</div>
            </td>
            <td class="text-xs" style="color: var(--ink-secondary);">${escapeHtml(sku.zone)}</td>
            <td class="text-xs font-medium">
              <strong>${sku.stock}</strong> <span style="color: var(--ink-muted);">/ ${sku.minStock} ${escapeHtml(sku.unit)}</span>
            </td>
            <td><span class="lf-badge ${meta.badgeClass}">${meta.label}</span></td>
            <td class="text-right">
              <button type="button" class="lf-btn lf-btn-ghost text-xs" data-open-drawer="${sku.id}"
                      style="padding: 0.3rem 0.65rem;">
                Detalle
              </button>
            </td>
          </tr>
        `;
      })
      .join('');

    tableBodyEl.querySelectorAll('[data-row-sku]').forEach((row) => {
      const skuId = row.getAttribute('data-row-sku');
      const selectRow = () => {
        const sku = filtered.find((item) => item.id === skuId);
        if (!sku) return;
        store.setUiContext({
          type: 'sku',
          id: sku.id,
          label: `${sku.id} · ${sku.name}`,
          detail: `${sku.stock}/${sku.minStock} ${sku.unit} en ${sku.zone}`
        });
        announce(`${sku.id} seleccionado y sincronizado con el Asistente IA.`);
      };

      row.addEventListener('click', selectRow);
      row.addEventListener('keydown', (event) => {
        if (event.key === 'Enter' || event.key === ' ') {
          event.preventDefault();
          selectRow();
        }
      });
    });

    tableBodyEl.querySelectorAll('[data-open-drawer]').forEach((btn) => {
      btn.addEventListener('click', (event) => {
        event.stopPropagation();
        const skuId = btn.getAttribute('data-open-drawer');
        if (skuId) store.openDrawer(skuId);
      });
    });
  }

  function renderAll(state, changeType = 'init') {
    const roleProfile = getRoleProfile(state.role);
    if (rolePillEl) rolePillEl.textContent = roleProfile.label;

    renderFilterPills(state);
    renderProactiveBanner(state);
    renderKpis(state);
    renderTable(state);

    // Re-renderizar el gráfico solo cuando cambian datos, filtros, rol o contraste/motion
    if (['init', 'filters', 'inventory', 'role', 'preferences', 'reset'].includes(changeType)) {
      renderMainChart(state);
    }
  }

  renderAll(store.getState(), 'init');

  unsubscribeStore = store.subscribe((nextState, changeType) => {
    if (['filters', 'inventory', 'incidents', 'role', 'context', 'preferences', 'reset'].includes(changeType)) {
      renderAll(nextState, changeType);
    }
  });
}

export function destroy() {
  if (typeof unmountCui === 'function') {
    unmountCui();
    unmountCui = null;
  }
  if (typeof unsubscribeStore === 'function') {
    unsubscribeStore();
    unsubscribeStore = null;
  }
  destroyChart(CHART_ID);
  cleanupListeners.forEach((fn) => fn());
  cleanupListeners = [];
}
