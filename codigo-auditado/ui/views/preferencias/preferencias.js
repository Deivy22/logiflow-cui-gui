/**
 * LogiFlow S.A. — Controlador de Vista: Preferencias de IA y Accesibilidad (#/preferencias)
 * Conectado en vivo con store.js y a11yManager.js con persistencia inmediata en localStorage.
 */

import { store } from '../../../core/state/store.js';
import { announce } from '../../../core/engine/a11yManager.js';
import { icon } from '../../components/icons.js';

let unsubscribeStore = null;
let cleanupListeners = [];

export function init({ container }) {
  cleanupListeners = [];
  if (!container) return;

  const saveIndicator = container.querySelector('#pref-save-indicator');

  const aiIconSlot = container.querySelector('#pref-ai-icon');
  if (aiIconSlot) aiIconSlot.innerHTML = icon('sparkle', { size: 20 });
  const a11yIconSlot = container.querySelector('#pref-a11y-icon');
  if (a11yIconSlot) a11yIconSlot.innerHTML = icon('eye', { size: 20 });

  function flashSaved(message) {
    if (saveIndicator) {
      saveIndicator.textContent = message;
    }
    announce(message);
  }

  function syncControls(state) {
    const prefs = state.preferences;

    container.querySelectorAll('[data-pref-key]').forEach((btn) => {
      const key = btn.getAttribute('data-pref-key');
      const val = btn.getAttribute('data-pref-val');
      const isSelected = String(prefs[key]) === String(val);
      btn.setAttribute('aria-checked', String(isSelected));
    });

    container.querySelectorAll('[data-pref-toggle]').forEach((input) => {
      const key = input.getAttribute('data-pref-toggle');
      const fallback = key === 'reduceMotion' ? false : true;
      input.checked = prefs[key] !== undefined ? Boolean(prefs[key]) : fallback;
    });
  }

  // Botones tipo radio (proactividad, contraste, tipografía, densidad)
  container.querySelectorAll('[data-pref-key]').forEach((btn) => {
    const onSelect = () => {
      const key = btn.getAttribute('data-pref-key');
      const val = btn.getAttribute('data-pref-val');
      store.updatePreferences({ [key]: val });
      flashSaved(`Preferencia aplicada y guardada (${val})`);
    };
    btn.addEventListener('click', onSelect);
    cleanupListeners.push(() => btn.removeEventListener('click', onSelect));
  });

  // Switches booleanos (sincronización automática, memoria contextual, reducción de movimiento)
  container.querySelectorAll('[data-pref-toggle]').forEach((input) => {
    const onChange = () => {
      const key = input.getAttribute('data-pref-toggle');
      store.updatePreferences({ [key]: input.checked });
      flashSaved('Preferencia actualizada y guardada');
    };
    input.addEventListener('change', onChange);
    cleanupListeners.push(() => input.removeEventListener('change', onChange));
  });

  // Reiniciar historial de chat
  const clearChatBtn = container.querySelector('#pref-clear-chat');
  if (clearChatBtn) {
    const onClearChat = () => {
      store.clearChatHistory();
      flashSaved('Historial del Asistente IA reiniciado');
    };
    clearChatBtn.addEventListener('click', onClearChat);
    cleanupListeners.push(() => clearChatBtn.removeEventListener('click', onClearChat));
  }

  // Restaurar datos demo completos
  const resetDemoBtn = container.querySelector('#pref-reset-demo');
  if (resetDemoBtn) {
    const onResetDemo = () => {
      store.resetDemoData();
      flashSaved('Datos demo y preferencias restaurados');
    };
    resetDemoBtn.addEventListener('click', onResetDemo);
    cleanupListeners.push(() => resetDemoBtn.removeEventListener('click', onResetDemo));
  }

  syncControls(store.getState());

  unsubscribeStore = store.subscribe((nextState, changeType) => {
    if (['preferences', 'reset'].includes(changeType)) {
      syncControls(nextState);
    }
  });
}

export function destroy() {
  if (typeof unsubscribeStore === 'function') {
    unsubscribeStore();
    unsubscribeStore = null;
  }
  cleanupListeners.forEach((fn) => fn());
  cleanupListeners = [];
}
