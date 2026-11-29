# LogiFlow S.A. — Interfaz Logística Inteligente Multimodal (IHC)

Proyecto académico de **Ingeniería de Frontend e Interacción Hombre-Máquina (IHC)** que moderniza un sistema logístico clásico de paradigma **WIMP** hacia una interfaz web inteligente, **multimodal (GUI + CUI en sincronización bidireccional)**, adaptativa por rol (**Inferencia Activa**) y de **baja carga cognitiva** con paleta pastel accesible (WCAG 2.1 AA).

---

## Estructura del Repositorio

```text
LogiFlow/
├── README.md                 # Documentación principal del proyecto
├── codigo-generado-ia/       # Prototipo / referencia inicial generada por IA (trazabilidad académica)
└── codigo-auditado/          # Aplicación auditada, modular y autónoma (sin compilación)
    ├── index.html            # Shell SPA mínimo (Tailwind CDN, Chart.js CDN, ES Modules)
    ├── css/
    │   ├── tokens.css        # Paleta pastel, tokens WCAG AA, Alto Contraste, Daltonismo y tipografía
    │   └── global.css        # Reset, shell responsivo, panel CUI, drawer y reduced-motion
    ├── data/
    │   ├── seedData.js       # Datos simulados interrelacionados (SKUs, proveedores, alertas AR, roles)
    │   └── arTemplates.js    # Plantillas de eventos simulados desde gafas AR
    ├── core/
    │   ├── app.js            # Arranque global de la SPA
    │   ├── router.js         # Enrutador hash (#/...) que carga HTML + CSS + JS con init()/destroy()
    │   ├── state/
    │   │   ├── store.js      # Estado reactivo Pub/Sub + selectores de dominio
    │   │   └── storage.js    # Persistencia versionada en localStorage
    │   └── engine/
    │       ├── cuiEngine.js       # Motor NLP determinístico 100% local (sin API keys)
    │       ├── activeInference.js # Adaptación por rol y nivel de proactividad
    │       └── a11yManager.js     # Gestión de accesibilidad en vivo sobre el DOM
    └── ui/
        ├── components/       # appShell, cuiPanel, stockDrawer, chartManager, icons
        └── views/            # 6 vistas aisladas (cada una con .html, .css y .js propios)
            ├── acceso/       # #/acceso — Selección de Rol (Gerente / Supervisor)
            ├── analisis/     # #/analisis — Hub 70% GUI / 30% CUI sincronizado
            ├── stock/        # #/stock — Control de Stock + Drawer de detalle y reposición
            ├── proveedores/  # #/proveedores — Desempeño OTIF, retrasos y enlaces a SKUs
            ├── incidencias/  # #/incidencias — Feed de gafas AR + botón "Simular alerta AR"
            └── preferencias/ # #/preferencias — Inferencia Activa y Accesibilidad visual
```

### Diferencia entre carpetas
* **`/codigo-generado-ia`**: conserva el artefacto base de referencia para trazabilidad del proceso académico y comparación arquitectónica.
* **`/codigo-auditado`**: contiene la versión final refactorizada con separación estricta por capas (`data/`, `core/`, `ui/`), limpieza de memoria en transiciones SPA (`destroy()`), contraste verificado WCAG AA, responsividad completa y ejecución 100% autónoma sin paso de compilación.

---

## Ejecución Local

Debido al uso de **ES Modules nativos** y carga de vistas con `fetch()`, la aplicación debe abrirse a través de un servidor HTTP local (no mediante doble clic `file://`):

* **Con VS Code Live Server:** abre `codigo-auditado/index.html` y pulsa **Go Live**.
* **Con Python 3 (desde la raíz del repositorio):**
  ```bash
  python -m http.server 5500 --directory codigo-auditado
  ```
  Luego abre `http://localhost:5500`.

---

## Principios IHC Implementados

* **Sincronización Multimodal Bidireccional (GUI ↔ CUI):** interactuar con KPIs, barras de gráficos o filas de tabla actualiza el contexto del Asistente IA; escribir comandos en español o usar chips rápidos actualiza filtros, métricas del gráfico, existencias o navega entre vistas.
* **Inferencia Activa:** al alternar entre *Gerente de Operaciones* y *Supervisor de Bodega*, la aplicación adapta automáticamente KPIs prioritarios, alertas sugeridas y chips de acción.
* **Ergonomía Visual y Accesibilidad:** paleta pastel calmada con modos en vivo de **Alto Contraste**, **Daltonismo Seguro**, 3 escalas tipográficas, control de densidad y reducción de animaciones (`prefers-reduced-motion`).
