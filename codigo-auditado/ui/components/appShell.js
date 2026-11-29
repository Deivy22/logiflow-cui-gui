/**
 * LogiFlow S.A. — Shell de Navegación Responsivo (Sidebar + Topbar + Menú Móvil)
 * Refleja el rol activo, contador discreto de incidencias AR y acceso rápido a las 6 pantallas.
 */

import { ROLES } from '../../data/seedData.js';
import { getOperationalSummary, store } from '../../core/state/store.js';
import { getCurrentRouteName, ROUTES, subscribeRoute } from '../../core/router.js';
import { announce } from '../../core/engine/a11yManager.js';
import { icon } from './icons.js';

const NAV_ITEMS = [
  { route: 'analisis', hash: '#/analisis', label: 'Análisis Multimodal', iconName: 'dashboard' },
  { route: 'stock', hash: '#/stock', label: 'Control de Stock', iconName: 'stock' },
  { route: 'proveedores', hash: '#/proveedores', label: 'Proveedores', iconName: 'suppliers' },
  { route: 'incidencias', hash: '#/incidencias', label: 'Incidencias AR', iconName: 'ar', showArBadge: true },
  { route: 'preferencias', hash: '#/preferencias', label: 'IA y Accesibilidad', iconName: 'preferences' }
];

let shellEl = null;
let sidebarEl = null;
let topbarEl = null;
let backdropEl = null;

function setMobileNavOpen(isOpen) {
  if (!shellEl || !backdropEl) return;
  shellEl.classList.toggle('is-mobile-nav-open', isOpen);
  backdropEl.hidden = !isOpen;
  const toggleBtn = topbarEl?.querySelector('#mobile-nav-toggle');
  if (toggleBtn) {
    toggleBtn.setAttribute('aria-expanded', String(isOpen));
  }
}

function renderShell() {
  if (!sidebarEl || !topbarEl) return;

  const state = store.getState();
  const activeRoute = getCurrentRouteName();
  const routeInfo = ROUTES[activeRoute] || ROUTES.analisis;
  const roleProfile = ROLES[state.role] || ROLES.gerente;
  const summary = getOperationalSummary(state);
  const pendingArCount = summary.pendingIncidents.length;

  sidebarEl.innerHTML = `
    <div class="lf-sidebar-brand">
      <a href="#/analisis" class="flex items-center gap-2.5 no-underline" style="color: var(--ink-primary);">
        <span class="lf-brand-mark">${icon('logo', { size: 19 })}</span>
        <div class="leading-tight">
          <div class="font-bold text-sm tracking-tight">LogiFlow S.A.</div>
          <div class="text-xs" style="color: var(--ink-muted);">Interfaz Multimodal</div>
        </div>
      </a>
      <button type="button" id="mobile-nav-close" class="lf-btn lf-btn-ghost lg:hidden" style="padding: 0.35rem;" aria-label="Cerrar menú">
        ${icon('close', { size: 16 })}
      </button>
    </div>

    <nav class="flex-1 flex flex-col overflow-hidden" aria-label="Módulos del sistema">
      <ul class="lf-nav-list">
        ${NAV_ITEMS.map((item) => {
          const isCurrent = item.route === activeRoute;
          const badgeHtml = item.showArBadge && pendingArCount > 0
            ? `<span class="lf-nav-badge" aria-label="${pendingArCount} incidencias activas">${pendingArCount}</span>`
            : '';
          return `
            <li>
              <a href="${item.hash}" class="lf-nav-link" ${isCurrent ? 'aria-current="page"' : ''}>
                ${icon(item.iconName, { size: 18 })}
                <span class="truncate">${item.label}</span>
                ${badgeHtml}
              </a>
            </li>
          `;
        }).join('')}
      </ul>
    </nav>

    <div class="lf-sidebar-footer">
      <div class="flex items-center gap-2.5 mb-2.5">
        <div class="w-9 h-9 rounded-full flex items-center justify-center font-semibold text-xs shrink-0"
             style="background: var(--ai-bg); color: var(--ai-ink); border: 1px solid var(--ai-border);">
          ${roleProfile.initials}
        </div>
        <div class="min-w-0 leading-tight">
          <div class="text-xs font-semibold truncate" style="color: var(--ink-primary);">${roleProfile.userName}</div>
          <div class="text-xs truncate" style="color: var(--ink-muted);">${roleProfile.label}</div>
        </div>
      </div>
      <a href="#/acceso" class="lf-btn lf-btn-ghost w-full text-xs" style="text-decoration: none;">
        ${icon('role', { size: 15 })}
        <span>Cambiar rol / Acceso</span>
      </a>
    </div>
  `;

  const otherRoleId = roleProfile.id === 'gerente' ? 'supervisor' : 'gerente';
  const otherRole = ROLES[otherRoleId];

  topbarEl.innerHTML = `
    <div class="flex items-center gap-3 min-w-0">
      <button type="button" id="mobile-nav-toggle" class="lf-btn lf-btn-ghost lf-menu-toggle"
              aria-label="Abrir menú de navegación" aria-expanded="false" aria-controls="shell-sidebar">
        ${icon('menu', { size: 18 })}
      </button>
      <div class="min-w-0">
        <div class="text-sm sm:text-base font-semibold truncate" style="color: var(--ink-primary);">
          ${routeInfo.title}
        </div>
        <div class="text-xs hidden sm:block truncate" style="color: var(--ink-muted);">
          Perfil activo: <strong>${roleProfile.label}</strong> · Inferencia Activa: ${state.preferences.aiProactivity}
        </div>
      </div>
    </div>

    <div class="flex items-center gap-2 flex-wrap">
      <button type="button" id="quick-role-switch" class="lf-btn lf-btn-soft text-xs"
              title="Alternar rol para adaptar KPIs y sugerencias de Inferencia Activa">
        ${icon('role', { size: 15 })}
        <span class="hidden sm:inline">Cambiar a ${otherRole.shortLabel}</span>
        <span class="sm:hidden">${otherRole.shortLabel}</span>
      </button>
      <a href="#/preferencias" class="lf-btn lf-btn-ghost text-xs" style="text-decoration: none;"
         aria-label="Preferencias de IA y Accesibilidad">
        ${icon('eye', { size: 15 })}
        <span class="hidden md:inline">Ergonomía</span>
      </a>
    </div>
  `;

  // Eventos del shell
  topbarEl.querySelector('#mobile-nav-toggle')?.addEventListener('click', () => {
    const currentlyOpen = shellEl.classList.contains('is-mobile-nav-open');
    setMobileNavOpen(!currentlyOpen);
  });

  sidebarEl.querySelector('#mobile-nav-close')?.addEventListener('click', () => {
    setMobileNavOpen(false);
  });

  sidebarEl.querySelectorAll('.lf-nav-link').forEach((link) => {
    link.addEventListener('click', () => setMobileNavOpen(false));
  });

  topbarEl.querySelector('#quick-role-switch')?.addEventListener('click', () => {
    store.setRole(otherRoleId);
    announce(`Rol cambiado a ${otherRole.label}. Interfaz adaptada.`);
  });
}

export function initAppShell() {
  shellEl = document.getElementById('app-shell');
  sidebarEl = document.getElementById('shell-sidebar');
  topbarEl = document.getElementById('shell-topbar');
  backdropEl = document.getElementById('shell-backdrop');

  backdropEl?.addEventListener('click', () => setMobileNavOpen(false));

  window.addEventListener('keydown', (event) => {
    if (event.key === 'Escape' && shellEl?.classList.contains('is-mobile-nav-open')) {
      setMobileNavOpen(false);
    }
  });

  renderShell();

  const unsubStore = store.subscribe((_state, changeType) => {
    if (['role', 'incidents', 'preferences', 'reset'].includes(changeType)) {
      renderShell();
    }
  });

  const unsubRoute = subscribeRoute(() => {
    setMobileNavOpen(false);
    renderShell();
  });

  return () => {
    unsubStore();
    unsubRoute();
  };
}
