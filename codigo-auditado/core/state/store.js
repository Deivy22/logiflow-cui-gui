/**
 * LogiFlow S.A. — Store Reactivo Centralizado (Pub/Sub + Persistencia)
 * Fuente única de verdad para GUI, CUI, Drawer, Incidencias AR y Accesibilidad.
 */

import {
  createInitialState,
  DEFAULT_ANALYSIS_FILTERS,
  INITIAL_CHAT_HISTORY,
  ROLES
} from '../../data/seedData.js';
import { AR_ALERT_TEMPLATES } from '../../data/arTemplates.js';
import {
  clearPersistedState,
  loadPersistedState,
  savePersistedState
} from './storage.js';

function formatTimeNow() {
  const now = new Date();
  const hh = String(now.getHours()).padStart(2, '0');
  const mm = String(now.getMinutes()).padStart(2, '0');
  return `Hoy · ${hh}:${mm}`;
}

function hydrateState() {
  const base = createInitialState();
  const persisted = loadPersistedState();
  if (!persisted) return base;

  return {
    ...base,
    ...persisted,
    analysisFilters: {
      ...base.analysisFilters,
      ...(persisted.analysisFilters || {})
    },
    preferences: {
      ...base.preferences,
      ...(persisted.preferences || {})
    },
    uiContext: null,
    drawerSkuId: null
  };
}

let state = hydrateState();
const listeners = new Set();

function notify(changeType = 'state') {
  savePersistedState(state);
  listeners.forEach((listener) => {
    try {
      listener(state, changeType);
    } catch (error) {
      console.error('[LogiFlow Store] Error en suscriptor:', error);
    }
  });
}

/* ==========================================================================
   Selectores puros y helpers de dominio
   ========================================================================== */

export function getSkuStatus(sku) {
  if (!sku) return 'optimo';
  if (sku.stock <= Math.round(sku.minStock * 0.6)) return 'critico';
  if (sku.stock < sku.minStock) return 'alerta';
  return 'optimo';
}

export function getSupplierStatus(supplier) {
  if (!supplier) return 'optimo';
  if (supplier.otif < 80) return 'critico';
  if (supplier.otif < 90) return 'alerta';
  return 'optimo';
}

export function getStatusMeta(status) {
  const map = {
    critico: { label: 'Crítico', badgeClass: 'lf-badge-crit' },
    critica: { label: 'Crítica', badgeClass: 'lf-badge-crit' },
    alerta: { label: 'Alerta', badgeClass: 'lf-badge-warn' },
    media: { label: 'Media', badgeClass: 'lf-badge-warn' },
    optimo: { label: 'Óptimo', badgeClass: 'lf-badge-ok' },
    baja: { label: 'Baja', badgeClass: 'lf-badge-ok' },
    pendiente: { label: 'Pendiente', badgeClass: 'lf-badge-crit' },
    en_revision: { label: 'En revisión', badgeClass: 'lf-badge-warn' },
    resuelta: { label: 'Resuelta', badgeClass: 'lf-badge-ok' }
  };
  return map[status] || { label: status, badgeClass: 'lf-badge-info' };
}

export function getSupplierById(currentState, supplierId) {
  return currentState.suppliers.find((s) => s.id === supplierId) || null;
}

export function getSkuById(currentState, skuId) {
  return currentState.inventory.find((item) => item.id === skuId) || null;
}

export function getCategories(currentState) {
  return [...new Set(currentState.inventory.map((item) => item.category))];
}

export function getFilteredInventory(currentState, customFilters = null) {
  const filters = customFilters || currentState.analysisFilters;
  const query = (filters.search || '').trim().toLowerCase();

  return currentState.inventory.filter((item) => {
    const status = getSkuStatus(item);
    if (filters.status && filters.status !== 'todos' && status !== filters.status) {
      return false;
    }
    if (filters.category && filters.category !== 'todas' && item.category !== filters.category) {
      return false;
    }
    if (query) {
      const supplier = getSupplierById(currentState, item.supplierId);
      const haystack = `${item.id} ${item.name} ${item.category} ${item.zone} ${supplier ? supplier.name : ''}`.toLowerCase();
      if (!haystack.includes(query)) return false;
    }
    return true;
  });
}

export function getOperationalSummary(currentState) {
  const inventory = currentState.inventory;
  const suppliers = currentState.suppliers;
  const incidents = currentState.incidents;

  const criticalSkus = inventory.filter((sku) => getSkuStatus(sku) === 'critico');
  const alertSkus = inventory.filter((sku) => getSkuStatus(sku) === 'alerta');
  const optimalSkus = inventory.filter((sku) => getSkuStatus(sku) === 'optimo');

  const avgOtif = suppliers.length
    ? Math.round(suppliers.reduce((acc, s) => acc + s.otif, 0) / suppliers.length)
    : 0;

  const avgLeadTime = suppliers.length
    ? Number((suppliers.reduce((acc, s) => acc + s.leadTimeDays, 0) / suppliers.length).toFixed(1))
    : 0;

  const pendingIncidents = incidents.filter((inc) => inc.status !== 'resuelta');
  const criticalIncidents = pendingIncidents.filter((inc) => inc.severity === 'critica');

  const riskValue = [...criticalSkus, ...alertSkus].reduce((acc, sku) => {
    const deficit = Math.max(sku.minStock - sku.stock, 0);
    return acc + deficit * sku.unitCost;
  }, 0);

  const worstSupplier = [...suppliers].sort((a, b) => a.otif - b.otif)[0] || null;
  const bestSupplier = [...suppliers].sort((a, b) => b.otif - a.otif)[0] || null;

  return {
    totalSkus: inventory.length,
    criticalSkus,
    alertSkus,
    optimalSkus,
    avgOtif,
    avgLeadTime,
    pendingIncidents,
    criticalIncidents,
    riskValue,
    worstSupplier,
    bestSupplier
  };
}

/* ==========================================================================
   API Pública del Store
   ========================================================================== */

export const store = {
  getState() {
    return state;
  },

  subscribe(listener) {
    listeners.add(listener);
    return () => listeners.delete(listener);
  },

  setRole(roleId) {
    if (!ROLES[roleId]) return;
    const roleProfile = ROLES[roleId];
    state = {
      ...state,
      role: roleId,
      analysisFilters: {
        ...state.analysisFilters,
        chartMetric: roleProfile.defaultChartMetric
      }
    };
    notify('role');
  },

  setAnalysisFilters(partial) {
    state = {
      ...state,
      analysisFilters: {
        ...state.analysisFilters,
        ...partial
      }
    };
    notify('filters');
  },

  resetAnalysisFilters() {
    const defaultMetric = state.role && ROLES[state.role]
      ? ROLES[state.role].defaultChartMetric
      : DEFAULT_ANALYSIS_FILTERS.chartMetric;

    state = {
      ...state,
      analysisFilters: {
        ...DEFAULT_ANALYSIS_FILTERS,
        chartMetric: defaultMetric
      }
    };
    notify('filters');
  },

  setUiContext(context) {
    if (state.preferences && state.preferences.autoSyncCuiGui === false) {
      return;
    }
    state = {
      ...state,
      uiContext: context
    };
    notify('context');
  },

  clearUiContext() {
    if (!state.uiContext) return;
    state = {
      ...state,
      uiContext: null
    };
    notify('context');
  },

  openDrawer(skuId) {
    if (!getSkuById(state, skuId)) return;
    state = {
      ...state,
      drawerSkuId: skuId
    };
    notify('drawer');
  },

  closeDrawer() {
    if (!state.drawerSkuId) return;
    state = {
      ...state,
      drawerSkuId: null
    };
    notify('drawer');
  },

  adjustSkuStock(skuId, delta, note = 'Ajuste manual en panel') {
    const numDelta = Number(delta);
    if (!Number.isFinite(numDelta) || numDelta === 0) return null;

    let updatedSku = null;
    const inventory = state.inventory.map((item) => {
      if (item.id !== skuId) return item;
      const nextStock = Math.max(0, Math.min(item.maxStock, item.stock + numDelta));
      const appliedDelta = nextStock - item.stock;
      const movement = {
        date: formatTimeNow(),
        type: appliedDelta >= 0 ? 'Entrada' : 'Salida',
        qty: appliedDelta,
        note
      };
      updatedSku = {
        ...item,
        stock: nextStock,
        lastUpdated: 'Justo ahora',
        movements: [movement, ...item.movements].slice(0, 6)
      };
      return updatedSku;
    });

    if (!updatedSku) return null;
    state = { ...state, inventory };
    notify('inventory');
    return updatedSku;
  },

  requestReplenishment(skuId, quantity = null) {
    const target = getSkuById(state, skuId);
    if (!target) return null;

    const suggestedQty = Math.max(target.minStock - target.stock + 20, 25);
    const qty = Number.isFinite(Number(quantity)) && Number(quantity) > 0
      ? Number(quantity)
      : suggestedQty;

    const inventory = state.inventory.map((item) => {
      if (item.id !== skuId) return item;
      const movement = {
        date: formatTimeNow(),
        type: 'Reposición',
        qty: +qty,
        note: 'Orden de reposición rápida emitida'
      };
      return {
        ...item,
        stock: Math.min(item.maxStock, item.stock + qty),
        pendingOrder: item.pendingOrder + qty,
        lastUpdated: 'Justo ahora',
        movements: [movement, ...item.movements].slice(0, 6)
      };
    });

    state = { ...state, inventory };
    notify('inventory');
    return { sku: getSkuById(state, skuId), quantity: qty };
  },

  simulateArIncident() {
    const cursor = state.arTemplateCursor % AR_ALERT_TEMPLATES.length;
    const template = AR_ALERT_TEMPLATES[cursor];
    const nextNum = 405 + state.incidents.length;

    const newIncident = {
      id: `INC-${nextNum}`,
      ...structuredClone(template),
      status: 'pendiente',
      timestamp: formatTimeNow(),
      isNew: true
    };

    const existingCleaned = state.incidents.map((inc) => ({ ...inc, isNew: false }));

    state = {
      ...state,
      incidents: [newIncident, ...existingCleaned],
      arTemplateCursor: state.arTemplateCursor + 1
    };
    notify('incidents');
    return newIncident;
  },

  updateIncidentStatus(incidentId, nextStatus) {
    const valid = ['pendiente', 'en_revision', 'resuelta'];
    if (!valid.includes(nextStatus)) return;

    const incidents = state.incidents.map((inc) =>
      inc.id === incidentId ? { ...inc, status: nextStatus, isNew: false } : inc
    );
    state = { ...state, incidents };
    notify('incidents');
  },

  addChatMessage({ sender, text, actionBadge = null, routeAction = null }) {
    const msg = {
      id: `msg-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      sender,
      text,
      timestamp: formatTimeNow(),
      actionBadge,
      routeAction
    };

    state = {
      ...state,
      chatHistory: [...state.chatHistory, msg].slice(-40)
    };
    notify('chat');
    return msg;
  },

  clearChatHistory() {
    state = {
      ...state,
      chatHistory: structuredClone(INITIAL_CHAT_HISTORY)
    };
    notify('chat');
  },

  updatePreferences(partial) {
    state = {
      ...state,
      preferences: {
        ...state.preferences,
        ...partial
      }
    };
    notify('preferences');
  },

  resetDemoData() {
    const keepRole = state.role;
    clearPersistedState();
    state = createInitialState();
    state.role = keepRole;
    notify('reset');
  }
};
