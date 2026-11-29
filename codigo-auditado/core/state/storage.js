/**
 * LogiFlow S.A. — Adaptador de Persistencia en localStorage
 * Maneja lectura/escritura segura con versionado y tolerancia a fallos.
 */

const STORAGE_KEY = 'logiflow_auditado_state_v1';

export function loadPersistedState() {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object' || parsed.version !== 1) {
      return null;
    }
    return parsed;
  } catch (error) {
    console.warn('[LogiFlow Storage] No se pudo leer localStorage:', error);
    return null;
  }
}

export function savePersistedState(state) {
  try {
    const snapshot = {
      version: state.version,
      role: state.role,
      inventory: state.inventory,
      suppliers: state.suppliers,
      incidents: state.incidents,
      analysisFilters: state.analysisFilters,
      chatHistory: state.chatHistory,
      preferences: state.preferences,
      arTemplateCursor: state.arTemplateCursor
    };
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(snapshot));
    return true;
  } catch (error) {
    console.warn('[LogiFlow Storage] No se pudo guardar en localStorage:', error);
    return false;
  }
}

export function clearPersistedState() {
  try {
    window.localStorage.removeItem(STORAGE_KEY);
  } catch (error) {
    console.warn('[LogiFlow Storage] No se pudo limpiar localStorage:', error);
  }
}
