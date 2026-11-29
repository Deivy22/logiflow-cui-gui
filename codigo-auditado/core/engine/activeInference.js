/**
 * LogiFlow S.A. — Motor de Inferencia Activa (Modelo de Usuario Adaptativo)
 * Adapta KPIs prioritarios, insights proactivos y sugerencias rápidas del CUI
 * según el rol activo (Gerente vs. Supervisor), el nivel de proactividad y el contexto GUI.
 */

import { ROLES } from '../../data/seedData.js';
import { getOperationalSummary, getSkuById, getSkuStatus, getSupplierById } from '../state/store.js';

export function getRoleProfile(roleId) {
  return ROLES[roleId] || ROLES.gerente;
}

/**
 * Construye los 4 KPIs prioritarios adaptados al Modelo de Usuario del rol actual.
 */
export function buildRoleKpis(state) {
  const summary = getOperationalSummary(state);
  const role = state.role || 'gerente';

  if (role === 'supervisor') {
    return [
      {
        id: 'kpi-crit-stock',
        label: 'SKUs en Stock Crítico',
        value: String(summary.criticalSkus.length),
        hint: `${summary.alertSkus.length} adicionales en alerta`,
        tone: summary.criticalSkus.length > 0 ? 'crit' : 'ok',
        filterAction: { status: 'critico' },
        contextDetail: `Hay ${summary.criticalSkus.length} referencias en nivel crítico que requieren reposición en bodega.`
      },
      {
        id: 'kpi-ar-pending',
        label: 'Incidencias AR Activas',
        value: String(summary.pendingIncidents.length),
        hint: `${summary.criticalIncidents.length} de severidad crítica`,
        tone: summary.criticalIncidents.length > 0 ? 'crit' : 'warn',
        routeTarget: '#/incidencias',
        contextDetail: `Existen ${summary.pendingIncidents.length} reportes desde gafas AR pendientes o en revisión.`
      },
      {
        id: 'kpi-alert-stock',
        label: 'Bajo Punto de Reorden',
        value: String(summary.alertSkus.length),
        hint: 'Monitoreo preventivo de pasillos',
        tone: summary.alertSkus.length > 0 ? 'warn' : 'ok',
        filterAction: { status: 'alerta' },
        contextDetail: `${summary.alertSkus.length} productos están por debajo del mínimo de seguridad.`
      },
      {
        id: 'kpi-optimal',
        label: 'Referencias Óptimas',
        value: `${summary.optimalSkus.length}/${summary.totalSkus}`,
        hint: 'Disponibilidad operativa estable',
        tone: 'ok',
        filterAction: { status: 'optimo' },
        contextDetail: `${summary.optimalSkus.length} de ${summary.totalSkus} SKUs operan con cobertura saludable.`
      }
    ];
  }

  // Perfil por defecto: Gerente de Operaciones
  return [
    {
      id: 'kpi-otif',
      label: 'Cumplimiento OTIF Global',
      value: `${summary.avgOtif}%`,
      hint: `Lead time promedio: ${summary.avgLeadTime} días`,
      tone: summary.avgOtif >= 90 ? 'ok' : summary.avgOtif >= 84 ? 'warn' : 'crit',
      chartMetric: 'otif',
      contextDetail: `El OTIF promedio es ${summary.avgOtif}%. El proveedor más rezagado es ${summary.worstSupplier?.name || 'N/A'} (${summary.worstSupplier?.otif || 0}%).`
    },
    {
      id: 'kpi-risk-value',
      label: 'Capital en Riesgo de Quiebre',
      value: `$${summary.riskValue.toLocaleString('es-CO')}`,
      hint: `${summary.criticalSkus.length + summary.alertSkus.length} SKUs bajo mínimo`,
      tone: summary.riskValue > 3500 ? 'crit' : summary.riskValue > 1200 ? 'warn' : 'ok',
      filterAction: { status: 'critico' },
      contextDetail: `El déficit actual frente al stock de seguridad representa $${summary.riskValue.toLocaleString('es-CO')} USD.`
    },
    {
      id: 'kpi-worst-supplier',
      label: 'Proveedor con Mayor Desvío',
      value: summary.worstSupplier ? `${summary.worstSupplier.otif}%` : '—',
      hint: summary.worstSupplier ? summary.worstSupplier.name : 'Sin desvíos',
      tone: summary.worstSupplier && summary.worstSupplier.otif < 80 ? 'crit' : 'warn',
      routeTarget: '#/proveedores',
      contextDetail: summary.worstSupplier
        ? `${summary.worstSupplier.name} registra ${summary.worstSupplier.delayedOrders} entregas tardías y ${summary.worstSupplier.defectRate}% de defectos.`
        : 'Todos los proveedores operan en rango objetivo.'
    },
    {
      id: 'kpi-ar-overview',
      label: 'Alertas AR sin Cerrar',
      value: String(summary.pendingIncidents.length),
      hint: `${summary.criticalIncidents.length} críticas en planta`,
      tone: summary.criticalIncidents.length > 0 ? 'warn' : 'ok',
      routeTarget: '#/incidencias',
      contextDetail: `El equipo de piso reporta ${summary.pendingIncidents.length} incidencias activas desde gafas AR.`
    }
  ];
}

/**
 * Genera el banner discreto de Inferencia Activa según proactividad + rol.
 * En modo 'pasivo' devuelve null para minimizar estímulos visuales.
 */
export function buildProactiveInsight(state) {
  const proactivity = state.preferences?.aiProactivity || 'proactivo';
  if (proactivity === 'pasivo') return null;

  const summary = getOperationalSummary(state);
  const role = state.role || 'gerente';

  if (role === 'supervisor') {
    const topCritical = summary.criticalSkus[0];
    if (topCritical) {
      return {
        tone: 'warn',
        badge: proactivity === 'proactivo' ? 'Inferencia Activa · Acción sugerida' : 'Sugerencia contextual',
        text: `${topCritical.id} (${topCritical.name}) tiene solo ${topCritical.stock} ${topCritical.unit} en ${topCritical.zone}.`,
        ctaLabel: proactivity === 'proactivo' ? `Inspeccionar ${topCritical.id}` : 'Filtrar críticos',
        command: proactivity === 'proactivo' ? `abrir ${topCritical.id}` : 'filtra stock critico'
      };
    }
    return {
      tone: 'ok',
      badge: 'Inferencia Activa · Bodega estable',
      text: 'No hay quiebres críticos activos. Puedes revisar las incidencias AR en revisión.',
      ctaLabel: 'Ver incidencias AR',
      command: 'ir a incidencias'
    };
  }

  // Gerente de Operaciones
  if (summary.worstSupplier && summary.worstSupplier.otif < 85) {
    return {
      tone: 'ai',
      badge: proactivity === 'proactivo' ? 'Inferencia Activa · Riesgo OTIF' : 'Observación estratégica',
      text: `${summary.worstSupplier.name} descendió a ${summary.worstSupplier.otif}% OTIF e impacta ${summary.criticalSkus.length} SKUs críticos.`,
      ctaLabel: 'Analizar proveedor',
      command: 'proveedor con mas retrasos'
    };
  }

  return {
    tone: 'ok',
    badge: 'Inferencia Activa · Operación equilibrada',
    text: `OTIF global en ${summary.avgOtif}% con riesgo controlado en inventario.`,
    ctaLabel: 'Ver comparativa OTIF',
    command: 'grafico otif'
  };
}

/**
 * Genera chips de acciones rápidas para el panel CUI (30%) según el contexto GUI seleccionado,
 * el rol activo y el nivel de proactividad.
 */
export function buildQuickChips(state) {
  const proactivity = state.preferences?.aiProactivity || 'proactivo';
  const role = state.role || 'gerente';
  const ctx = state.uiContext;

  // Si el usuario seleccionó un SKU en la GUI, priorizar acciones contextuales directas
  if (ctx && ctx.type === 'sku') {
    const sku = getSkuById(state, ctx.id);
    if (sku) {
      const status = getSkuStatus(sku);
      const supplier = getSupplierById(state, sku.supplierId);
      const chips = [
        { label: `Abrir detalle ${sku.id}`, command: `abrir ${sku.id}` },
        { label: `Reponer ${sku.id}`, command: `reponer ${sku.id}` }
      ];
      if (supplier) {
        chips.push({ label: `Ver ${supplier.name.split(' ')[0]}`, command: `proveedor ${supplier.name}` });
      }
      if (status === 'optimo') {
        chips.splice(1, 1, { label: 'Ver todos los críticos', command: 'filtra stock critico' });
      }
      return chips;
    }
  }

  if (proactivity === 'pasivo') {
    return [
      { label: 'Resumen operativo', command: 'resumen' },
      { label: 'Limpiar filtros', command: 'limpiar filtros' }
    ];
  }

  if (role === 'supervisor') {
    return [
      { label: 'Filtrar stock crítico', command: 'filtra stock critico' },
      { label: 'Incidencias AR pendientes', command: 'incidencias pendientes' },
      { label: 'Reponer SKU-101', command: 'reponer SKU-101' },
      { label: 'Limpiar filtros', command: 'limpiar filtros' }
    ];
  }

  return [
    { label: 'Proveedor más rezagado', command: 'proveedor con mas retrasos' },
    { label: 'Filtrar críticos', command: 'filtra stock critico' },
    { label: 'Gráfico OTIF', command: 'grafico otif' },
    { label: 'Resumen ejecutivo', command: 'resumen' }
  ];
}
