/**
 * LogiFlow S.A. — Inicialización Global de la SPA
 * Coordina Accesibilidad, Shell de navegación, Drawer global de Stock y Enrutador.
 */

import { initA11yManager } from './engine/a11yManager.js';
import { initRouter } from './router.js';
import { initAppShell } from '../ui/components/appShell.js';
import { initStockDrawer } from '../ui/components/stockDrawer.js';

function bootstrap() {
  initA11yManager();
  initAppShell();
  initStockDrawer();
  initRouter();
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', bootstrap, { once: true });
} else {
  bootstrap();
}
