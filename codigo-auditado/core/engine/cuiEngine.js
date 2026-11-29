/**
 * LogiFlow S.A. — Motor NLP Determinístico Local (CUI ↔ GUI Bidireccional)
 * Procesa lenguaje natural en español mediante normalización, reglas de intención
 * y extracción de entidades sin dependencias externas ni API keys.
 */

import { ROLES } from '../../data/seedData.js';
import {
  getCategories,
  getFilteredInventory,
  getOperationalSummary,
  getSkuById,
  getSkuStatus,
  getStatusMeta,
  getSupplierById,
  store
} from '../state/store.js';
import { navigate } from '../router.js';
import { announce } from './a11yManager.js';

function normalizeText(text) {
  return String(text || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[¿?¡!.,;:]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function extractSkuId(rawText, state) {
  const match = String(rawText || '').toUpperCase().match(/SKU-\d{3}/);
  if (match && getSkuById(state, match[0])) {
    return match[0];
  }

  const norm = normalizeText(rawText);
  const byName = state.inventory.find((sku) => {
    const tokens = normalizeText(sku.name).split(' ').filter((t) => t.length >= 4);
    return tokens.some((token) => norm.includes(token));
  });
  if (byName) return byName.id;

  // Si el usuario tiene un SKU enfocado en GUI y dice "este", "aqui" o no especifica SKU
  if (state.uiContext?.type === 'sku') {
    return state.uiContext.id;
  }

  return null;
}

function extractSupplier(normText, state) {
  return state.suppliers.find((supplier) => {
    const firstWord = normalizeText(supplier.name).split(' ')[0];
    return normText.includes(normalizeText(supplier.name)) || normText.includes(firstWord);
  }) || null;
}

function extractCategory(normText, state) {
  const categories = getCategories(state);
  return categories.find((cat) => {
    const tokens = normalizeText(cat).split(' ').filter((t) => t.length >= 4);
    return tokens.some((token) => normText.includes(token));
  }) || null;
}

function extractQuantity(normText) {
  const match = normText.match(/\b(\d{1,3})\b/);
  return match ? Number(match[1]) : null;
}

/**
 * Procesa una entrada del usuario, actualiza el estado GUI cuando corresponde
 * y registra tanto el mensaje del usuario como la respuesta del Asistente IA.
 */
export function processCuiCommand(rawInput) {
  const trimmed = String(rawInput || '').trim();
  if (!trimmed) return null;

  store.addChatMessage({
    sender: 'user',
    text: trimmed
  });

  const state = store.getState();
  const norm = normalizeText(trimmed);
  const summary = getOperationalSummary(state);

  // 1. Limpiar filtros de la GUI
  if (/(limpia|quita|borra|reset|todos los|ver todo|mostrar todo)/.test(norm) && /(filtro|tabla|todo|stock|sku)/.test(norm) || norm === 'limpiar filtros') {
    store.resetAnalysisFilters();
    store.clearUiContext();
    const reply = {
      sender: 'ai',
      text: `Filtros restablecidos. Ahora ves las ${state.inventory.length} referencias del catálogo en la tabla y el gráfico.`,
      actionBadge: 'GUI sincronizada · Filtros limpios'
    };
    store.addChatMessage(reply);
    announce('Filtros de análisis restablecidos desde el asistente.');
    return reply;
  }

  // 2. Reponer SKU (acción operativa directa CUI → Store → GUI)
  if (/(repon|pedir|solicitar|abastec|ordenar)/.test(norm)) {
    const skuId = extractSkuId(trimmed, state) || summary.criticalSkus[0]?.id;
    if (skuId) {
      const qty = extractQuantity(norm);
      const result = store.requestReplenishment(skuId, qty);
      if (result) {
        const nextStatus = getStatusMeta(getSkuStatus(result.sku)).label;
        store.setUiContext({
          type: 'sku',
          id: result.sku.id,
          label: `${result.sku.id} · ${result.sku.name}`,
          detail: `Stock actualizado a ${result.sku.stock} ${result.sku.unit} (${nextStatus}).`
        });
        const reply = {
          sender: 'ai',
          text: `Reposición ejecutada para ${result.sku.id} (${result.sku.name}): +${result.quantity} ${result.sku.unit}. Nuevo stock: ${result.sku.stock} ${result.sku.unit} (estado ${nextStatus}).`,
          actionBadge: `Stock actualizado · ${result.sku.id}`
        };
        store.addChatMessage(reply);
        announce(`Reposición ejecutada para ${result.sku.id}.`);
        return reply;
      }
    }
  }

  // 3. Abrir detalle / drawer de un SKU específico
  if (/(abrir|detalle|inspeccionar|drawer|ficha)/.test(norm)) {
    const skuId = extractSkuId(trimmed, state);
    if (skuId) {
      const sku = getSkuById(state, skuId);
      const supplier = getSupplierById(state, sku.supplierId);
      store.setUiContext({
        type: 'sku',
        id: sku.id,
        label: `${sku.id} · ${sku.name}`,
        detail: `${sku.stock}/${sku.minStock} ${sku.unit} en ${sku.zone}`
      });
      store.openDrawer(sku.id);
      const reply = {
        sender: 'ai',
        text: `Abrí el panel lateral de ${sku.id} (${sku.name}). Ubicación: ${sku.zone}. Stock actual: ${sku.stock} ${sku.unit} (mínimo ${sku.minStock}). Proveedor: ${supplier ? supplier.name : 'N/A'}.`,
        actionBadge: `Drawer abierto · ${sku.id}`
      };
      store.addChatMessage(reply);
      return reply;
    }
  }

  // 4. Cambiar métrica del gráfico en Análisis Multimodal
  if (/(grafico|grafica|chart|comparativa|ver otif|metrica)/.test(norm)) {
    if (/(otif|proveedor)/.test(norm)) {
      store.setAnalysisFilters({ chartMetric: 'otif' });
      const reply = {
        sender: 'ai',
        text: `Cambié el gráfico principal a Cumplimiento OTIF por Proveedor. El promedio actual es ${summary.avgOtif}% y ${summary.worstSupplier?.name} registra el valor más bajo (${summary.worstSupplier?.otif}%).`,
        actionBadge: 'Gráfico GUI → OTIF Proveedores'
      };
      store.addChatMessage(reply);
      return reply;
    }
    if (/(categoria)/.test(norm)) {
      store.setAnalysisFilters({ chartMetric: 'categorias' });
      const reply = {
        sender: 'ai',
        text: 'Gráfico actualizado a distribución de stock por categoría operativa.',
        actionBadge: 'Gráfico GUI → Categorías'
      };
      store.addChatMessage(reply);
      return reply;
    }
    store.setAnalysisFilters({ chartMetric: 'stock' });
    const reply = {
      sender: 'ai',
      text: 'Gráfico sincronizado a Nivel de Stock vs. Mínimo de Seguridad por SKU.',
      actionBadge: 'Gráfico GUI → Stock vs. Mínimo'
    };
    store.addChatMessage(reply);
    return reply;
  }

  // 5. Filtrar tabla/gráfico por estado o categoría (CUI → GUI)
  if (/(filtr|muestr|ver|cuales|lista|busca)/.test(norm) && /(critico|critica|alerta|bajo|optimo|saludable|reorden)/.test(norm)) {
    let status = 'critico';
    if (/(alerta|bajo|reorden)/.test(norm) && !/critico|critica/.test(norm)) status = 'alerta';
    if (/(optimo|saludable|normal)/.test(norm)) status = 'optimo';

    store.setAnalysisFilters({ status, search: '' });
    const filtered = getFilteredInventory(store.getState());
    const names = filtered.slice(0, 3).map((s) => s.id).join(', ');
    const statusLabel = getStatusMeta(status).label;

    const reply = {
      sender: 'ai',
      text: `Apliqué el filtro "${statusLabel}" en la GUI. Se muestran ${filtered.length} referencias${names ? ` (${names}${filtered.length > 3 ? '…' : ''})` : ''}. Haz clic en cualquier fila para inspeccionar su detalle.`,
      actionBadge: `Filtro GUI → ${statusLabel} (${filtered.length})`
    };
    store.addChatMessage(reply);
    announce(`Filtro aplicado: ${statusLabel}, ${filtered.length} resultados.`);
    return reply;
  }

  const matchedCategory = extractCategory(norm, state);
  if (matchedCategory && /(filtr|muestr|ver|categoria|solo)/.test(norm)) {
    store.setAnalysisFilters({ category: matchedCategory, status: 'todos' });
    const filtered = getFilteredInventory(store.getState());
    const reply = {
      sender: 'ai',
      text: `Filtré la vista por categoría "${matchedCategory}" (${filtered.length} SKUs encontrados).`,
      actionBadge: `Categoría GUI → ${matchedCategory}`
    };
    store.addChatMessage(reply);
    return reply;
  }

  // 6. Consultas sobre Proveedores (retrasos, mejor/peor, proveedor específico)
  const matchedSupplier = extractSupplier(norm, state);
  if (matchedSupplier || /(proveedor|otif|retraso|tardio|entrega)/.test(norm)) {
    const target = matchedSupplier || summary.worstSupplier;
    if (target) {
      store.setAnalysisFilters({ chartMetric: 'otif' });
      store.setUiContext({
        type: 'supplier',
        id: target.id,
        label: target.name,
        detail: `OTIF ${target.otif}% · Lead time ${target.leadTimeDays} días`
      });

      const shouldNavigate = /(ir a|naveg|abre proveedores|pantalla proveedores)/.test(norm);
      if (shouldNavigate) navigate('#/proveedores');

      const reply = {
        sender: 'ai',
        text: `${target.name} (${target.category}) presenta un OTIF de ${target.otif}%, tiempo promedio de ${target.leadTimeDays} días, ${target.delayedOrders} entregas con retraso y ${target.defectRate}% de tasa de defectos. Sincronicé el gráfico a vista OTIF.`,
        actionBadge: shouldNavigate ? 'Navegación → Proveedores' : `Proveedor enfocado · ${target.id}`,
        routeAction: shouldNavigate ? null : { label: 'Abrir Desempeño de Proveedores', hash: '#/proveedores' }
      };
      store.addChatMessage(reply);
      return reply;
    }
  }

  // 7. Consultas sobre Incidencias AR
  if (/(incidencia|alerta ar|gafas|visor|bodega|piso)/.test(norm)) {
    const shouldNavigate = /(ir a|abre|ver pantalla|navega)/.test(norm);
    if (shouldNavigate) navigate('#/incidencias');

    const topInc = summary.pendingIncidents[0];
    const text = topInc
      ? `Hay ${summary.pendingIncidents.length} incidencias AR activas (${summary.criticalIncidents.length} críticas). La más reciente es ${topInc.id} en ${topInc.zone} (${topInc.headsetId}): "${topInc.title}".`
      : 'Excelente: no quedan incidencias AR pendientes en bodega.';

    const reply = {
      sender: 'ai',
      text,
      actionBadge: shouldNavigate ? 'Navegación → Incidencias AR' : `AR Activas: ${summary.pendingIncidents.length}`,
      routeAction: shouldNavigate ? null : { label: 'Ir a Incidencias AR', hash: '#/incidencias' }
    };
    store.addChatMessage(reply);
    return reply;
  }

  // 8. Navegación directa por voz/texto entre las 6 pantallas
  if (/(ir a|naveg|abre|llevame|cambiar a|pantalla)/.test(norm)) {
    const routeMap = [
      { test: /stock|inventario/, hash: '#/stock', name: 'Control de Stock' },
      { test: /proveedor/, hash: '#/proveedores', name: 'Desempeño de Proveedores' },
      { test: /incidencia|ar/, hash: '#/incidencias', name: 'Incidencias de Bodega (AR)' },
      { test: /preferencia|accesibilidad|contraste|ergonomia/, hash: '#/preferencias', name: 'Preferencias de IA y Accesibilidad' },
      { test: /acceso|rol|sesion|salir/, hash: '#/acceso', name: 'Acceso / Selección de Rol' },
      { test: /analisis|inicio|dashboard|principal/, hash: '#/analisis', name: 'Análisis Multimodal' }
    ];
    const hit = routeMap.find((entry) => entry.test.test(norm));
    if (hit) {
      navigate(hit.hash);
      const reply = {
        sender: 'ai',
        text: `Te llevé a ${hit.name}. Tu historial de conversación y preferencias permanecen sincronizados.`,
        actionBadge: `Navegación → ${hit.name}`
      };
      store.addChatMessage(reply);
      return reply;
    }
  }

  // 9. Comandos rápidos de Accesibilidad y Rol desde el chat
  if (/(alto contraste|contraste)/.test(norm)) {
    const nextMode = /pastel|normal/.test(norm) ? 'pastel' : 'alto-contraste';
    store.updatePreferences({ contrastMode: nextMode });
    const reply = {
      sender: 'ai',
      text: `Cambié el esquema visual a modo "${nextMode === 'alto-contraste' ? 'Alto Contraste' : 'Pastel Estándar'}" en toda la aplicación.`,
      actionBadge: `Accesibilidad → ${nextMode}`
    };
    store.addChatMessage(reply);
    return reply;
  }

  if (/(daltonismo)/.test(norm)) {
    store.updatePreferences({ contrastMode: 'daltonismo' });
    const reply = {
      sender: 'ai',
      text: 'Activé la paleta segura para daltonismo (azul / ámbar / magenta) en tablas, badges y gráficos.',
      actionBadge: 'Accesibilidad → Daltonismo'
    };
    store.addChatMessage(reply);
    return reply;
  }

  if (/(texto grande|aumentar fuente|letra grande|tamano)/.test(norm)) {
    store.updatePreferences({ fontScale: 'grande' });
    const reply = {
      sender: 'ai',
      text: 'Escala tipográfica incrementada a tamaño Grande para mejorar la legibilidad.',
      actionBadge: 'Accesibilidad → Texto Grande'
    };
    store.addChatMessage(reply);
    return reply;
  }

  if (/(cambiar rol|modo supervisor|modo gerente|soy supervisor|soy gerente)/.test(norm)) {
    const nextRole = /supervisor/.test(norm) ? 'supervisor' : 'gerente';
    store.setRole(nextRole);
    const reply = {
      sender: 'ai',
      text: `Perfil adaptado a ${ROLES[nextRole].label}. Los KPIs prioritarios, el gráfico por defecto y las sugerencias de Inferencia Activa se actualizaron.`,
      actionBadge: `Rol → ${ROLES[nextRole].shortLabel}`
    };
    store.addChatMessage(reply);
    return reply;
  }

  // 10. Resumen ejecutivo / operativo adaptado al rol
  if (/(resumen|estado|diagnostico|hola|ayuda|que puedes hacer)/.test(norm)) {
    const roleProfile = ROLES[state.role || 'gerente'];
    const reply = {
      sender: 'ai',
      text: `Resumen para ${roleProfile.label}: ${summary.criticalSkus.length} SKUs en estado crítico, ${summary.alertSkus.length} en alerta, OTIF promedio de ${summary.avgOtif}% y ${summary.pendingIncidents.length} incidencias AR activas. Puedes pedirme "filtra stock crítico", "proveedor con más retrasos", "reponer SKU-101" o "activar alto contraste".`,
      actionBadge: `Resumen · ${roleProfile.shortLabel}`
    };
    store.addChatMessage(reply);
    return reply;
  }

  // 11. Consulta directa sobre un SKU mencionado sin verbo de acción explícito
  const directSkuId = extractSkuId(trimmed, state);
  if (directSkuId) {
    const sku = getSkuById(state, directSkuId);
    const statusLabel = getStatusMeta(getSkuStatus(sku)).label;
    store.setAnalysisFilters({ search: sku.id, status: 'todos' });
    store.setUiContext({
      type: 'sku',
      id: sku.id,
      label: `${sku.id} · ${sku.name}`,
      detail: `${sku.stock}/${sku.minStock} ${sku.unit} (${statusLabel})`
    });
    const reply = {
      sender: 'ai',
      text: `Enfoqué ${sku.id} (${sku.name}) en la tabla. Stock: ${sku.stock} ${sku.unit} (mínimo ${sku.minStock}, estado ${statusLabel}) en ${sku.zone}. Puedes escribir "abrir ${sku.id}" o "reponer ${sku.id}".`,
      actionBadge: `SKU enfocado · ${sku.id}`
    };
    store.addChatMessage(reply);
    return reply;
  }

  // 12. Fallback guiado de baja carga cognitiva
  const fallback = {
    sender: 'ai',
    text: 'No identifiqué una acción directa para esa frase, pero puedes usar comandos como: "filtra stock crítico", "gráfico OTIF", "reponer SKU-101", "incidencias pendientes", "ir a proveedores" o pulsar los chips sugeridos debajo.',
    actionBadge: 'Guía rápida CUI'
  };
  store.addChatMessage(fallback);
  return fallback;
}
