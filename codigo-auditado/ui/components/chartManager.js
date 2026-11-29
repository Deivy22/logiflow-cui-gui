/**
 * LogiFlow S.A. — Gestor de Gráficas con Chart.js
 * Lee los tokens CSS activos para adaptarse automáticamente a los modos
 * Pastel, Alto Contraste y Daltonismo, y previene fugas de memoria al cambiar de vista.
 */

const activeCharts = new Map();

export function readChartThemeTokens() {
  const styles = window.getComputedStyle(document.documentElement);
  const read = (varName, fallback) => styles.getPropertyValue(varName).trim() || fallback;

  return {
    c1: read('--chart-1', '#7B9ED9'),
    c2: read('--chart-2', '#86C5A9'),
    c3: read('--chart-3', '#E6B96E'),
    c4: read('--chart-4', '#E08989'),
    c5: read('--chart-5', '#A592D6'),
    grid: read('--chart-grid', 'rgba(148, 163, 184, 0.24)'),
    inkPrimary: read('--ink-primary', '#1E293B'),
    inkSecondary: read('--ink-secondary', '#475569'),
    surface: read('--bg-surface', '#FFFFFF'),
    okSolid: read('--ok-solid', '#2C7E5E'),
    warnSolid: read('--warn-solid', '#A87018'),
    critSolid: read('--crit-solid', '#BD4646')
  };
}

export function destroyChart(canvasId) {
  const existing = activeCharts.get(canvasId);
  if (existing) {
    existing.destroy();
    activeCharts.delete(canvasId);
  }
}

export function destroyAllCharts() {
  activeCharts.forEach((chart) => chart.destroy());
  activeCharts.clear();
}

export function renderChart(canvasEl, config, { reduceMotion = false } = {}) {
  if (!canvasEl || typeof window.Chart === 'undefined') {
    return null;
  }

  const key = canvasEl.id || 'default-chart';
  destroyChart(key);

  const tokens = readChartThemeTokens();
  const mergedConfig = {
    ...config,
    options: {
      responsive: true,
      maintainAspectRatio: false,
      animation: reduceMotion ? false : { duration: 280 },
      ...config.options,
      plugins: {
        legend: {
          labels: {
            color: tokens.inkSecondary,
            usePointStyle: true,
            boxWidth: 8,
            font: { family: 'Inter, system-ui, sans-serif', size: 12 }
          }
        },
        ...(config.options?.plugins || {})
      },
      scales: config.options?.scales
        ? Object.fromEntries(
            Object.entries(config.options.scales).map(([axis, opts]) => [
              axis,
              {
                ...opts,
                ticks: {
                  color: tokens.inkSecondary,
                  font: { family: 'Inter, system-ui, sans-serif', size: 11 },
                  ...(opts.ticks || {})
                },
                grid: {
                  color: tokens.grid,
                  ...(opts.grid || {})
                }
              }
            ])
          )
        : undefined
    }
  };

  const instance = new window.Chart(canvasEl.getContext('2d'), mergedConfig);
  activeCharts.set(key, instance);
  return instance;
}
