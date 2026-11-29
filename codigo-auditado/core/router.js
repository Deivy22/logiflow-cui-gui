/**
 * LogiFlow S.A. — Enrutador SPA por Hash (#/acceso ... #/preferencias)
 * Carga el HTML de cada vista vía fetch(), inyecta/reemplaza su hoja CSS específica
 * y gestiona el ciclo de vida init() / destroy() de su módulo JS para evitar fugas de memoria.
 */

import { store } from './state/store.js';
import { announce } from './engine/a11yManager.js';

export const ROUTES = {
  acceso: {
    name: 'acceso',
    title: 'Acceso y Selección de Rol',
    layout: 'auth'
  },
  analisis: {
    name: 'analisis',
    title: 'Análisis Multimodal',
    layout: 'app'
  },
  stock: {
    name: 'stock',
    title: 'Control de Stock e Inventario',
    layout: 'app'
  },
  proveedores: {
    name: 'proveedores',
    title: 'Desempeño de Proveedores',
    layout: 'app'
  },
  incidencias: {
    name: 'incidencias',
    title: 'Incidencias de Bodega (AR)',
    layout: 'app'
  },
  preferencias: {
    name: 'preferencias',
    title: 'Preferencias de IA y Accesibilidad',
    layout: 'app'
  }
};

let activeViewName = null;
let activeViewModule = null;
let navigationSeq = 0;
const routeListeners = new Set();

export function parseHash(rawHash = window.location.hash) {
  const cleaned = (rawHash || '').replace(/^#\/?/, '');
  const [pathPart, queryPart] = cleaned.split('?');
  const routeKey = (pathPart || '').trim().toLowerCase();
  const params = new URLSearchParams(queryPart || '');

  if (ROUTES[routeKey]) {
    return { route: ROUTES[routeKey], params };
  }

  // Si no hay rol elegido todavía, iniciar en #/acceso; de lo contrario, #/analisis
  const fallbackName = store.getState().role ? 'analisis' : 'acceso';
  return { route: ROUTES[fallbackName], params: new URLSearchParams() };
}

export function getCurrentRouteName() {
  return activeViewName || parseHash().route.name;
}

export function navigate(targetHash) {
  const normalized = targetHash.startsWith('#') ? targetHash : `#/${targetHash.replace(/^\/+/, '')}`;
  if (window.location.hash === normalized) {
    handleRouteChange();
  } else {
    window.location.hash = normalized;
  }
}

export function subscribeRoute(listener) {
  routeListeners.add(listener);
  return () => routeListeners.delete(listener);
}

function notifyRouteListeners(route, params) {
  routeListeners.forEach((fn) => {
    try {
      fn(route, params);
    } catch (error) {
      console.error('[LogiFlow Router] Error en listener de ruta:', error);
    }
  });
}

function swapViewStylesheet(routeName) {
  const linkEl = document.getElementById('view-stylesheet');
  if (!linkEl) return;

  const targetHref = `./ui/views/${routeName}/${routeName}.css`;
  if (linkEl.getAttribute('href') !== targetHref) {
    linkEl.setAttribute('href', targetHref);
  }
}

function teardownActiveView() {
  if (activeViewModule && typeof activeViewModule.destroy === 'function') {
    try {
      activeViewModule.destroy();
    } catch (error) {
      console.error(`[LogiFlow Router] Error al destruir vista "${activeViewName}":`, error);
    }
  }
  activeViewModule = null;
}

async function handleRouteChange() {
  const seq = ++navigationSeq;
  const { route, params } = parseHash();

  // Garantiza que exista un rol asignado al entrar directamente a una ruta interna
  if (route.name !== 'acceso' && !store.getState().role) {
    store.setRole('gerente');
  }

  const shellEl = document.getElementById('app-shell');
  const containerEl = document.getElementById('view-container');
  const mainEl = document.getElementById('main-content');

  if (!containerEl) return;

  // Cerrar drawer abierto al cambiar entre vistas (salvo cuando la URL pide un SKU específico)
  if (!params.get('sku')) {
    store.closeDrawer();
  }

  // Respetar preferencia de memoria contextual entre pantallas
  if (store.getState().preferences?.contextualMemory === false) {
    store.clearUiContext();
  }

  // Destruir vista previa antes de cargar la nueva
  teardownActiveView();

  // Actualizar layout del shell (auth sin sidebar vs app completa)
  if (shellEl) {
    shellEl.setAttribute('data-layout', route.layout);
  }

  activeViewName = route.name;
  document.title = `${route.title} · LogiFlow S.A.`;
  notifyRouteListeners(route, params);

  // Mostrar estado de carga discreto
  containerEl.innerHTML = `
    <div class="lf-loading-state" role="status">
      <span class="lf-spinner" aria-hidden="true"></span>
      <span>Cargando ${route.title}…</span>
    </div>
  `;

  // Inyectar/reemplazar el CSS específico de la vista activa
  swapViewStylesheet(route.name);

  try {
    const htmlUrl = `./ui/views/${route.name}/${route.name}.html`;
    const response = await fetch(htmlUrl, { cache: 'no-cache' });

    if (seq !== navigationSeq) return; // Navegación más reciente en curso

    if (!response.ok) {
      throw new Error(`HTTP ${response.status} al cargar ${htmlUrl}`);
    }

    const htmlText = await response.text();
    if (seq !== navigationSeq) return;

    containerEl.innerHTML = htmlText;

    // Importación dinámica del controlador JS de la vista (ruta relativa a core/router.js)
    const viewModule = await import(`../ui/views/${route.name}/${route.name}.js`);
    if (seq !== navigationSeq) return;

    activeViewModule = viewModule;
    if (typeof viewModule.init === 'function') {
      await viewModule.init({
        container: containerEl,
        params,
        route,
        navigate
      });
    }

    // Si la URL incluye ?sku=SKU-XXX, abrir el drawer de detalle automáticamente
    const skuParam = params.get('sku');
    if (skuParam) {
      store.openDrawer(skuParam);
    }

    // Enfocar contenido principal para accesibilidad sin desplazar bruscamente
    if (mainEl) {
      mainEl.focus({ preventScroll: true });
      window.scrollTo({ top: 0, behavior: 'auto' });
    }

    announce(`Vista cargada: ${route.title}`);
  } catch (error) {
    if (seq !== navigationSeq) return;
    console.warn(`[LogiFlow Router] Vista "${route.name}" no disponible aún:`, error);
    containerEl.innerHTML = `
      <section class="lf-card" aria-labelledby="view-fallback-title">
        <span class="lf-badge lf-badge-info">Módulo pendiente</span>
        <h1 id="view-fallback-title" class="text-xl font-semibold mt-3" style="color: var(--ink-primary);">
          ${route.title}
        </h1>
        <p class="mt-2 text-sm" style="color: var(--ink-secondary);">
          La plantilla <code>ui/views/${route.name}/${route.name}.html</code> todavía no se ha creado o no pudo cargarse.
        </p>
      </section>
    `;
  }
}

export function initRouter() {
  window.addEventListener('hashchange', handleRouteChange);

  if (!window.location.hash) {
    const initial = store.getState().role ? '#/analisis' : '#/acceso';
    window.history.replaceState(null, '', initial);
  }

  handleRouteChange();

  return () => {
    window.removeEventListener('hashchange', handleRouteChange);
    teardownActiveView();
  };
}
