/**
 * LogiFlow S.A. — Gestor de Accesibilidad y Ergonomía Visual (WCAG AA)
 * Sincroniza el estado de preferencias con atributos semánticos del DOM
 * y provee anuncios no intrusivos en región ARIA Live.
 */

import { store } from '../state/store.js';

let announcerEl = null;

export function applyAccessibilityPreferences(prefs) {
  const root = document.documentElement;
  if (!root || !prefs) return;

  root.setAttribute('data-contrast', prefs.contrastMode || 'pastel');
  root.setAttribute('data-font-scale', prefs.fontScale || 'normal');
  root.setAttribute('data-density', prefs.density || 'comoda');
  root.setAttribute('data-reduce-motion', String(Boolean(prefs.reduceMotion)));
}

export function announce(message) {
  if (!announcerEl) {
    announcerEl = document.getElementById('a11y-announcer');
  }
  if (!announcerEl || !message) return;

  announcerEl.textContent = '';
  window.requestAnimationFrame(() => {
    announcerEl.textContent = message;
  });
}

export function initA11yManager() {
  announcerEl = document.getElementById('a11y-announcer');

  const initialState = store.getState();
  const prefersReduced =
    window.matchMedia &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  if (prefersReduced && !initialState.preferences.reduceMotion) {
    store.updatePreferences({ reduceMotion: true });
  } else {
    applyAccessibilityPreferences(initialState.preferences);
  }

  return store.subscribe((nextState, changeType) => {
    if (changeType === 'preferences' || changeType === 'reset') {
      applyAccessibilityPreferences(nextState.preferences);
    }
  });
}
