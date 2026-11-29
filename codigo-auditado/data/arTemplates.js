/**
 * LogiFlow S.A. — Plantillas de alertas simuladas desde gafas AR en bodega
 * Utilizadas por el botón discreto "Simular alerta AR" en #/incidencias.
 */

export const AR_ALERT_TEMPLATES = [
  {
    title: 'Faltante de lectores wearable en estación de carga',
    description: 'El escaneo AR detectó 2 bahías vacías sin registro de salida en el rack de dispositivos ópticos.',
    severity: 'critica',
    skuId: 'SKU-104',
    zone: 'Pasillo A · Rack 01',
    operator: 'Andrés Morales',
    headsetId: 'AR-GLASS-06',
    telemetry: {
      confidence: '96%',
      captureTag: 'BAY-A01',
      signal: 'Óptima (5G local)'
    }
  },
  {
    title: 'Temperatura límite en lote de gel refrigerante',
    description: 'Overlay térmico de gafas AR marcó incremento de +1.8°C en la estiba externa del Rack F3.',
    severity: 'critica',
    skuId: 'SKU-106',
    zone: 'Zona Fría · Rack F3',
    operator: 'Sofía Castro',
    headsetId: 'AR-GLASS-07',
    telemetry: {
      confidence: '95%',
      captureTag: 'THERM-F3',
      signal: 'Estable (Wi-Fi 6)'
    }
  },
  {
    title: 'Baliza UWB con batería baja detectada en pasillo',
    description: 'Indicador óptico parpadeante identificado al transitar por el pasillo A; requiere relevo preventivo.',
    severity: 'media',
    skuId: 'SKU-110',
    zone: 'Pasillo A · Rack 05',
    operator: 'Mateo Ríos',
    headsetId: 'AR-GLASS-04',
    telemetry: {
      confidence: '92%',
      captureTag: 'UWB-A05',
      signal: 'Óptima (5G local)'
    }
  },
  {
    title: 'Obstrucción temporal en acceso a bobinas stretch',
    description: 'Estiba transitoria bloqueando parcialmente el carril derecho; visibilidad reducida en picking.',
    severity: 'media',
    skuId: 'SKU-105',
    zone: 'Pasillo B · Rack 04',
    operator: 'Diego Patiño',
    headsetId: 'AR-GLASS-02',
    telemetry: {
      confidence: '89%',
      captureTag: 'PATH-B04',
      signal: 'Estable (Wi-Fi 6)'
    }
  },
  {
    title: 'Etiqueta dañada en pallet de cajas corrugadas',
    description: 'Código QR parcialmente ilegible al escanear recepción; se sugiere reimpresión para trazabilidad.',
    severity: 'baja',
    skuId: 'SKU-102',
    zone: 'Pasillo B · Rack 07',
    operator: 'Lucía Fernández',
    headsetId: 'AR-GLASS-09',
    telemetry: {
      confidence: '93%',
      captureTag: 'QR-B07',
      signal: 'Óptima (5G local)'
    }
  }
];
