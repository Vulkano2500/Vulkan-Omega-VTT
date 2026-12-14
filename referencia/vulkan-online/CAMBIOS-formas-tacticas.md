# Sistema de formas tácticas — resumen de cambios

## Archivos nuevos
- `src/pages/board/shapes.js` — todo el sistema de formas: geometría por
  tipo (círculo/cuadrado/rectángulo/triángulo), cálculo de handles de
  redimensionado por lado, medición en vivo según la escala del mapa
  (`Store.gridPx` / `Store.metersPerSquare`), selección, borrado,
  inspector numérico preciso y render SVG con arrastre.

## Archivos modificados

| Archivo | Cambio |
|---|---|
| `src/core/state.js` | `Store.shapes`, `Store.selectedShapeId`, `Store.shapeIdSeq` |
| `src/core/dom.js` | IDs nuevos: capa `shapesLayer`, botones de forma (GM y jugador), inspector, minimizar/botón flotante |
| `src/pages/board/viewport.js` | Integra creación/arrastre/redimensionado de formas al mismo sistema de punteros que ya maneja pan/zoom/regla/dibujo. `setMode()` ahora reconoce los modos `shape-circle/square/rectangle/triangle`. `showMeasureLabel/hideMeasureLabel` quedaron como funciones compartidas (antes esa lógica vivía solo dentro de `drawRuler`) |
| `src/pages/board/map.js` | `shapesLayer` se dimensiona igual que `drawLayer`/`gridOverlay` en `setWorldSize` |
| `src/services/network.js` | `netSendShapes()`, caso `sync_shapes`, incluidos en `applyFullRemoteState`/`pushLocalStateToServer` |
| `server.js` | `shapes: []` en el estado por defecto de la sala, caso `sync_shapes` |
| `src/pages/board/importExport.js` | `shapes` se guarda/carga junto con el resto de la mesa |
| `src/pages/board/board.js` | Cablea `initShapeControls()` y el render inicial |
| `src/pages/board/playerDrawTool.js` | Botones de forma para el jugador, minimizar/restaurar, arrastre de la ventana desde el header, "Borrar todos mis trazos" ahora también borra las formas propias |
| `board.html` | `<svg id="shapesLayer">`, herramientas de forma + inspector + lista dentro de la sección "Dibujo" del GM (sin tocar el resto del panel), botones de forma + minimizar en el panel del jugador |
| `src/styles/components.css` | Estilos de `#shapesLayer`, handles, botón de borrado, botones de herramienta |
| `src/styles/playerDrawTool.css` | Corrige el z-index del panel del jugador (antes 40, por debajo de la barra inferior que usa 48 — la tapaba); agrega estados minimizado/arrastre |

## Corrección importante (bug preexistente)

`netSendDraw()` estaba restringido a `Store.myRole === 'gm'`, y el servidor
tenía `sync_draw` en la lista `GM_ONLY`. Eso significaba que, aunque el
panel de dibujo ya existía para jugadores, sus trazos **no se sincronizaban
en tiempo real** con el resto de la mesa. Se sacó esa restricción tanto en
el cliente como en el servidor (igual que ahora ocurre con `sync_shapes`),
cumpliendo el requisito de sincronización en tiempo real para todos los
jugadores.

## Notas de diseño / extensibilidad

- La geometría de cada tipo de forma está centralizada en
  `computeShapeGeometry`, `getShapeHandles` y `resizeShapeByHandle` (todo
  en `shapes.js`). Sumar una figura nueva (cono, línea, polígono libre)
  implica agregar un caso en esas tres funciones y en `buildShapeBodyEl` —
  el resto del sistema (creación por arrastre, selección, sincronización,
  inspector) no necesita tocarse.
- El cuadrado y el rectángulo comparten la misma estructura interna
  (`x, y, w, h`); el cuadrado solo se crea con lados iguales, pero sus
  handles individuales permiten des-cuadrarlo después, cumpliendo el
  requisito de "ajustar individualmente cada dimensión sin perder la
  forma" también para esta figura.
- Igual que con fichas/objetos, cada forma guarda `owner`; el GM siempre
  puede editar cualquiera, un jugador solo las propias (`canEditShape`).
