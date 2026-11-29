/**
 * LogiFlow S.A. — Controlador de Vista: Acceso / Selección de Rol (#/acceso)
 */

import { ROLES } from '../../../data/seedData.js';
import { store } from '../../../core/state/store.js';
import { announce } from '../../../core/engine/a11yManager.js';
import { icon } from '../../components/icons.js';

let cleanupCallbacks = [];

export function init({ container, navigate }) {
  cleanupCallbacks = [];
  if (!container) return;

  // Inyectar íconos SVG inline
  const logoSlot = container.querySelector('#acceso-logo-slot');
  if (logoSlot) logoSlot.innerHTML = icon('logo', { size: 17 });

  container.querySelectorAll('.acceso-arrow-slot').forEach((slot) => {
    slot.innerHTML = icon('arrowRight', { size: 15 });
  });

  // Resaltar el rol previo si existe en localStorage
  const currentRole = store.getState().role;
  container.querySelectorAll('[data-role-card]').forEach((card) => {
    const roleId = card.getAttribute('data-role-card');
    card.classList.toggle('is-current-role', roleId === currentRole);
  });

  function enterWithRole(roleId) {
    if (!ROLES[roleId]) return;
    store.setRole(roleId);
    store.clearUiContext();
    announce(`Sesión iniciada como ${ROLES[roleId].label}. Redirigiendo a Análisis Multimodal.`);
    navigate('#/analisis');
  }

  // Botones directos de ingreso
  container.querySelectorAll('[data-select-role]').forEach((btn) => {
    const onClick = (event) => {
      event.stopPropagation();
      enterWithRole(btn.getAttribute('data-select-role'));
    };
    btn.addEventListener('click', onClick);
    cleanupCallbacks.push(() => btn.removeEventListener('click', onClick));
  });

  // Tarjetas completas clickeables y accesibles por teclado
  container.querySelectorAll('[data-role-card]').forEach((card) => {
    const roleId = card.getAttribute('data-role-card');
    const onCardClick = () => enterWithRole(roleId);
    const onCardKeydown = (event) => {
      if (event.key === 'Enter' || event.key === ' ') {
        event.preventDefault();
        enterWithRole(roleId);
      }
    };
    card.addEventListener('click', onCardClick);
    card.addEventListener('keydown', onCardKeydown);
    cleanupCallbacks.push(() => {
      card.removeEventListener('click', onCardClick);
      card.removeEventListener('keydown', onCardKeydown);
    });
  });

  // Alternar alto contraste rápido desde la pantalla de acceso
  const contrastBtn = container.querySelector('#acceso-contrast-quick');
  if (contrastBtn) {
    const updateContrastLabel = () => {
      const mode = store.getState().preferences.contrastMode;
      contrastBtn.textContent =
        mode === 'alto-contraste' ? 'Volver a paleta pastel' : 'Activar alto contraste';
    };
    updateContrastLabel();

    const onToggleContrast = () => {
      const current = store.getState().preferences.contrastMode;
      const next = current === 'alto-contraste' ? 'pastel' : 'alto-contraste';
      store.updatePreferences({ contrastMode: next });
      updateContrastLabel();
      announce(`Modo visual cambiado a ${next === 'alto-contraste' ? 'alto contraste' : 'pastel estándar'}.`);
    };
    contrastBtn.addEventListener('click', onToggleContrast);
    cleanupCallbacks.push(() => contrastBtn.removeEventListener('click', onToggleContrast));
  }

  // Restaurar datos simulados
  const resetBtn = container.querySelector('#acceso-reset-demo');
  if (resetBtn) {
    const onReset = () => {
      store.resetDemoData();
      resetBtn.textContent = 'Datos demo restaurados';
      announce('Datos de demostración restaurados a su estado inicial.');
      const timer = window.setTimeout(() => {
        resetBtn.textContent = 'Restaurar datos demo';
      }, 2000);
      cleanupCallbacks.push(() => window.clearTimeout(timer));
    };
    resetBtn.addEventListener('click', onReset);
    cleanupCallbacks.push(() => resetBtn.removeEventListener('click', onReset));
  }
}

export function destroy() {
  cleanupCallbacks.forEach((fn) => fn());
  cleanupCallbacks = [];
}
