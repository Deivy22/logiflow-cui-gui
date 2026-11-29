/**
 * LogiFlow S.A. — Datos simulados iniciales (semillas inmutables)
 * Todas las entidades están interrelacionadas (SKU ↔ Proveedor ↔ Incidencia AR)
 * para habilitar navegación contextual y sincronización CUI ↔ GUI.
 */

export const ROLES = {
  gerente: {
    id: 'gerente',
    label: 'Gerente de Operaciones',
    shortLabel: 'Gerente Ops.',
    userName: 'Alexia Fuentes',
    initials: 'AF',
    department: 'Dirección de Cadena de Suministro',
    focusSummary: 'Cumplimiento OTIF, valor en riesgo, desempeño de proveedores y equilibrio global de inventario.',
    defaultChartMetric: 'otif'
  },
  supervisor: {
    id: 'supervisor',
    label: 'Supervisor de Bodega',
    shortLabel: 'Supervisor Bod.',
    userName: 'Carlos Bernabe',
    initials: 'CB',
    department: 'Operaciones de Piso · Centro Logístico Sur',
    focusSummary: 'Stock crítico por pasillo, reposición inmediata y atención de incidencias reportadas desde gafas AR.',
    defaultChartMetric: 'stock'
  }
};

export const INITIAL_SUPPLIERS = [
  {
    id: 'PROV-01',
    name: 'Andina Industrial S.A.',
    category: 'Seguridad Industrial',
    otif: 96,
    leadTimeDays: 2.4,
    defectRate: 0.8,
    monthlyDeliveries: 48,
    delayedOrders: 2,
    trend: 'estable',
    contact: 'contacto@andinaindustrial.example',
    city: 'Medellín'
  },
  {
    id: 'PROV-02',
    name: 'TecnoPartes Pacífico',
    category: 'Electrónica IoT',
    otif: 76,
    leadTimeDays: 5.8,
    defectRate: 3.9,
    monthlyDeliveries: 32,
    delayedOrders: 8,
    trend: 'descenso',
    contact: 'logistica@tecnopartes.example',
    city: 'Cali'
  },
  {
    id: 'PROV-03',
    name: 'Empaques del Sur Ltda.',
    category: 'Empaque y Embalaje',
    otif: 86,
    leadTimeDays: 3.6,
    defectRate: 1.7,
    monthlyDeliveries: 64,
    delayedOrders: 6,
    trend: 'alerta',
    contact: 'despachos@empaquessur.example',
    city: 'Bogotá'
  },
  {
    id: 'PROV-04',
    name: 'ColdChain Logistics Corp.',
    category: 'Cadena de Frío',
    otif: 94,
    leadTimeDays: 2.1,
    defectRate: 0.9,
    monthlyDeliveries: 41,
    delayedOrders: 2,
    trend: 'mejora',
    contact: 'ops@coldchaincorp.example',
    city: 'Barranquilla'
  },
  {
    id: 'PROV-05',
    name: 'Ferrelogística Norte',
    category: 'Empaque y Embalaje',
    otif: 82,
    leadTimeDays: 4.7,
    defectRate: 2.6,
    monthlyDeliveries: 29,
    delayedOrders: 5,
    trend: 'descenso',
    contact: 'entregas@ferrelogistica.example',
    city: 'Bucaramanga'
  }
];

export const INITIAL_INVENTORY = [
  {
    id: 'SKU-101',
    name: 'Etiqueta RFID UHF Industrial (Rollo x500)',
    category: 'Electrónica IoT',
    zone: 'Pasillo A · Rack 02',
    stock: 18,
    minStock: 45,
    maxStock: 160,
    unit: 'rollos',
    unitCost: 42,
    dailyDemand: 9,
    supplierId: 'PROV-02',
    lastUpdated: 'Hace 18 min',
    pendingOrder: 0,
    movements: [
      { date: 'Hoy 09:15', type: 'Salida', qty: -12, note: 'Despacho línea picking Norte' },
      { date: 'Ayer 16:40', type: 'Salida', qty: -15, note: 'Etiquetado lote exportación' }
    ]
  },
  {
    id: 'SKU-102',
    name: 'Caja Corrugada Doble Pared 60×40 cm',
    category: 'Empaque y Embalaje',
    zone: 'Pasillo B · Rack 07',
    stock: 110,
    minStock: 140,
    maxStock: 500,
    unit: 'paq.',
    unitCost: 14,
    dailyDemand: 28,
    supplierId: 'PROV-03',
    lastUpdated: 'Hace 35 min',
    pendingOrder: 0,
    movements: [
      { date: 'Hoy 08:30', type: 'Salida', qty: -35, note: 'Estación de embalaje 3' },
      { date: 'Ayer 11:10', type: 'Entrada', qty: +120, note: 'Recepción OC-8841' }
    ]
  },
  {
    id: 'SKU-103',
    name: 'Sensor Térmico Bluetooth Cadena Fría',
    category: 'Cadena de Frío',
    zone: 'Zona Fría · Rack F1',
    stock: 92,
    minStock: 50,
    maxStock: 150,
    unit: 'und.',
    unitCost: 68,
    dailyDemand: 6,
    supplierId: 'PROV-04',
    lastUpdated: 'Hace 1 h',
    pendingOrder: 0,
    movements: [
      { date: 'Ayer 14:20', type: 'Entrada', qty: +40, note: 'Calibración y alta en inventario' }
    ]
  },
  {
    id: 'SKU-104',
    name: 'Lector Óptico Wearable para Picking',
    category: 'Electrónica IoT',
    zone: 'Pasillo A · Rack 01',
    stock: 6,
    minStock: 15,
    maxStock: 45,
    unit: 'und.',
    unitCost: 195,
    dailyDemand: 2,
    supplierId: 'PROV-02',
    lastUpdated: 'Hace 9 min',
    pendingOrder: 0,
    movements: [
      { date: 'Hoy 10:05', type: 'Baja', qty: -2, note: 'Enviados a mantenimiento por caída' },
      { date: 'Ayer 09:00', type: 'Salida', qty: -4, note: 'Asignación turno nocturno' }
    ]
  },
  {
    id: 'SKU-105',
    name: 'Film Stretch Alta Resistencia 23µm',
    category: 'Empaque y Embalaje',
    zone: 'Pasillo B · Rack 04',
    stock: 215,
    minStock: 90,
    maxStock: 320,
    unit: 'bobinas',
    unitCost: 19,
    dailyDemand: 18,
    supplierId: 'PROV-03',
    lastUpdated: 'Hace 2 h',
    pendingOrder: 0,
    movements: [
      { date: 'Ayer 15:00', type: 'Entrada', qty: +100, note: 'Reposición programada semanal' }
    ]
  },
  {
    id: 'SKU-106',
    name: 'Gel Refrigerante Eutéctico -18°C',
    category: 'Cadena de Frío',
    zone: 'Zona Fría · Rack F3',
    stock: 44,
    minStock: 60,
    maxStock: 240,
    unit: 'cajas',
    unitCost: 27,
    dailyDemand: 14,
    supplierId: 'PROV-04',
    lastUpdated: 'Hace 42 min',
    pendingOrder: 0,
    movements: [
      { date: 'Hoy 07:45', type: 'Salida', qty: -22, note: 'Ruta farmacéutica matutina' }
    ]
  },
  {
    id: 'SKU-107',
    name: 'Casco Ergonómico con Soporte AR',
    category: 'Seguridad Industrial',
    zone: 'Pasillo C · Rack 02',
    stock: 58,
    minStock: 25,
    maxStock: 80,
    unit: 'und.',
    unitCost: 54,
    dailyDemand: 2,
    supplierId: 'PROV-01',
    lastUpdated: 'Hace 3 h',
    pendingOrder: 0,
    movements: [
      { date: 'Hace 2 días', type: 'Entrada', qty: +20, note: 'Dotación personal nuevo' }
    ]
  },
  {
    id: 'SKU-108',
    name: 'Pallet Polímero Reciclado 120×100 cm',
    category: 'Empaque y Embalaje',
    zone: 'Patio Carga · Zona D',
    stock: 24,
    minStock: 55,
    maxStock: 200,
    unit: 'pallets',
    unitCost: 36,
    dailyDemand: 11,
    supplierId: 'PROV-05',
    lastUpdated: 'Hace 25 min',
    pendingOrder: 0,
    movements: [
      { date: 'Hoy 09:50', type: 'Salida', qty: -16, note: 'Consolidación carga regional' }
    ]
  },
  {
    id: 'SKU-109',
    name: 'Guante Antideslizante Nivel 4 (Pack x12)',
    category: 'Seguridad Industrial',
    zone: 'Pasillo C · Rack 05',
    stock: 84,
    minStock: 40,
    maxStock: 130,
    unit: 'packs',
    unitCost: 31,
    dailyDemand: 5,
    supplierId: 'PROV-01',
    lastUpdated: 'Hace 4 h',
    pendingOrder: 0,
    movements: [
      { date: 'Hace 3 días', type: 'Entrada', qty: +50, note: 'Entrega puntual Andina Industrial' }
    ]
  },
  {
    id: 'SKU-110',
    name: 'Baliza UWB Localización de Montacargas',
    category: 'Electrónica IoT',
    zone: 'Pasillo A · Rack 05',
    stock: 14,
    minStock: 18,
    maxStock: 60,
    unit: 'und.',
    unitCost: 115,
    dailyDemand: 2,
    supplierId: 'PROV-02',
    lastUpdated: 'Hace 50 min',
    pendingOrder: 0,
    movements: [
      { date: 'Ayer 13:10', type: 'Salida', qty: -5, note: 'Instalación pasillo B' }
    ]
  }
];

export const INITIAL_INCIDENTS = [
  {
    id: 'INC-401',
    title: 'Discrepancia de conteo detectada por visión AR',
    description: 'El visor AR escaneó 18 rollos físicos en Rack 02 frente a los 30 esperados antes del cierre de turno.',
    severity: 'critica',
    status: 'pendiente',
    skuId: 'SKU-101',
    zone: 'Pasillo A · Rack 02',
    operator: 'Mateo Ríos',
    headsetId: 'AR-GLASS-04',
    timestamp: 'Hoy · 10:12',
    telemetry: {
      confidence: '97%',
      captureTag: 'SCAN-RFID-02',
      signal: 'Óptima (5G local)'
    }
  },
  {
    id: 'INC-402',
    title: 'Pallet fisurado en zona de consolidación',
    description: 'Fisura lateral detectada durante escaneo de estabilidad previa a elevación con montacargas.',
    severity: 'critica',
    status: 'pendiente',
    skuId: 'SKU-108',
    zone: 'Patio Carga · Zona D',
    operator: 'Lucía Fernández',
    headsetId: 'AR-GLASS-09',
    timestamp: 'Hoy · 09:48',
    telemetry: {
      confidence: '94%',
      captureTag: 'STRUCT-D04',
      signal: 'Óptima (5G local)'
    }
  },
  {
    id: 'INC-403',
    title: 'Estiba parcial por debajo del punto de reorden',
    description: 'Confirmación visual asistida de cajas corrugadas por debajo de la línea amarilla de seguridad.',
    severity: 'media',
    status: 'en_revision',
    skuId: 'SKU-102',
    zone: 'Pasillo B · Rack 07',
    operator: 'Diego Patiño',
    headsetId: 'AR-GLASS-02',
    timestamp: 'Hoy · 08:55',
    telemetry: {
      confidence: '91%',
      captureTag: 'VOL-B07',
      signal: 'Estable (Wi-Fi 6)'
    }
  },
  {
    id: 'INC-404',
    title: 'Verificación completada en cámara fría F1',
    description: 'Etiquetado térmico y sellos de sensores Bluetooth validados sin desviaciones.',
    severity: 'baja',
    status: 'resuelta',
    skuId: 'SKU-103',
    zone: 'Zona Fría · Rack F1',
    operator: 'Sofía Castro',
    headsetId: 'AR-GLASS-07',
    timestamp: 'Hoy · 07:30',
    telemetry: {
      confidence: '99%',
      captureTag: 'THERM-F1',
      signal: 'Estable (Wi-Fi 6)'
    }
  }
];

export const DEFAULT_PREFERENCES = {
  aiProactivity: 'proactivo', // 'pasivo' | 'sugerido' | 'proactivo'
  autoSyncCuiGui: true,
  contextualMemory: true,
  fontScale: 'normal',        // 'normal' | 'grande' | 'xl'
  contrastMode: 'pastel',     // 'pastel' | 'alto-contraste' | 'daltonismo'
  density: 'comoda',          // 'comoda' | 'compacta'
  reduceMotion: false
};

export const DEFAULT_ANALYSIS_FILTERS = {
  status: 'todos',      // 'todos' | 'critico' | 'alerta' | 'optimo'
  category: 'todas',
  search: '',
  chartMetric: 'stock'  // 'stock' | 'otif' | 'categorias'
};

export const INITIAL_CHAT_HISTORY = [
  {
    id: 'msg-welcome',
    sender: 'ai',
    text: 'Hola. Soy el Asistente Multimodal de LogiFlow. Puedo filtrar tu tabla y gráfico en vivo, analizar proveedores, consultar incidencias AR o abrir el detalle de cualquier SKU. Haz clic en cualquier elemento de la GUI o escríbeme una consulta.',
    timestamp: 'Inicio de sesión',
    actionBadge: 'Sincronización CUI ↔ GUI activa'
  }
];

export function createInitialState() {
  return {
    version: 1,
    role: null,
    inventory: structuredClone(INITIAL_INVENTORY),
    suppliers: structuredClone(INITIAL_SUPPLIERS),
    incidents: structuredClone(INITIAL_INCIDENTS),
    analysisFilters: { ...DEFAULT_ANALYSIS_FILTERS },
    uiContext: null, // { type: 'sku'|'supplier'|'kpi'|'chart', id, label, detail }
    drawerSkuId: null,
    chatHistory: structuredClone(INITIAL_CHAT_HISTORY),
    preferences: { ...DEFAULT_PREFERENCES },
    arTemplateCursor: 0
  };
}
