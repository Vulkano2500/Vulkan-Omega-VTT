// ============================================================
// importExport.js — Guardar/cargar la mesa como archivo .json
// ============================================================

import { Store } from '../../core/state.js';
import { el } from '../../core/dom.js';
import { drawGrid, setMapDisplaySize, centerView } from './map.js';
import { renderDrawings } from './draw.js';
import { renderTokens } from './tokens.js';
import { renderObjects } from './objects.js';
import { renderShapes } from './shapes.js';
import { renderFog, inferFogType, updateFogTypeUI, setFogOpacitySilently } from './fog.js';
import { pushLocalStateToServer } from '../../services/network.js';

export function initImportExport() {
  el.exportBtn.addEventListener('click', function () {
    const data = {
      map: el.mapImg.style.display !== 'none' ? el.mapImg.src : null,
      worldW: Store.worldW, worldH: Store.worldH,
      naturalMapW: Store.naturalMapW, naturalMapH: Store.naturalMapH,
      gridPx: Store.gridPx, metersPerSquare: Store.metersPerSquare,
      gridVisible: Store.gridVisible, gridColor: Store.gridColor,
      tokens: Store.tokens, objects: Store.objects, drawnLines: Store.drawnLines,
      shapes: Store.shapes,
      fogType: Store.fogType, fogEnabled: Store.fogEnabled, fogRegions: Store.fogRegions, fogOpacity: Store.fogOpacity,
    };
    const blob = new Blob([JSON.stringify(data)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'vulkan-mesa-' + new Date().toISOString().slice(0, 10) + '.json';
    a.click();
    URL.revokeObjectURL(url);
  });

  el.importInput.addEventListener('change', function (e) {
    const file = e.target.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = function (ev) {
      try {
        const data = JSON.parse(ev.target.result);
        if (data.map) {
          el.mapImg.src = data.map;
          el.mapImg.style.display = 'block';
        }
        Store.naturalMapW = data.naturalMapW || data.worldW || 2000;
        Store.naturalMapH = data.naturalMapH || data.worldH || 1400;
        setMapDisplaySize(data.worldW || Store.naturalMapW, data.worldH || Store.naturalMapH);
        Store.gridPx = data.gridPx || 70;
        Store.metersPerSquare = data.metersPerSquare || 1.52;
        Store.gridVisible = data.gridVisible !== undefined ? data.gridVisible : true;
        Store.gridColor = data.gridColor || '#3EEDE7';
        el.gridSize.value = Store.gridPx;
        if (el._gridSizeCtl) el._gridSizeCtl.setSilently(Store.gridPx);
        el.metersPerSquare.value = Store.metersPerSquare;
        el.gridColor.value = Store.gridColor;
        el.gridToggle.classList.toggle('active', Store.gridVisible);
        el.gridToggle.textContent = Store.gridVisible ? 'Sí' : 'No';
        Store.tokens = data.tokens || [];
        Store.tokens.forEach(t => { if (!t.color) t.color = '#3EEDE7'; if (t.hidden === undefined) t.hidden = false; });
        Store.objects = data.objects || [];
        Store.objects.forEach(o => { if (o.hidden === undefined) o.hidden = false; });
        Store.drawnLines = data.drawnLines || [];
        Store.shapes = data.shapes || [];
        Store.selectedShapeId = null;
        Store.fogType = inferFogType(data);
        Store.fogEnabled = Store.fogType === 'hidden';
        Store.fogRegions = data.fogRegions || [];
        setFogOpacitySilently(data.fogOpacity !== undefined ? data.fogOpacity : 1);
        updateFogTypeUI();
        Store.tokenIdSeq = Store.tokens.reduce((m, t) => {
          const n = parseInt(String(t.id).replace('t', '')) || 0;
          return Math.max(m, n + 1);
        }, 1);
        Store.objectIdSeq = Store.objects.reduce((m, o) => {
          const n = parseInt(String(o.id).replace('o', '')) || 0;
          return Math.max(m, n + 1);
        }, 1);
        Store.shapeIdSeq = Store.shapes.reduce((m, s) => {
          const n = parseInt(String(s.id).replace('sh', '')) || 0;
          return Math.max(m, n + 1);
        }, 1);
        Store.fogRegionIdSeq = Store.fogRegions.reduce((m, r) => {
          const n = parseInt(String(r.id).replace('f', '')) || 0;
          return Math.max(m, n + 1);
        }, 1);
        drawGrid();
        renderDrawings();
        renderShapes();
        renderFog();
        renderTokens();
        renderObjects();
        centerView();

        // Si el GM importa una mesa estando ya dentro de una sala, se
        // vuelve a publicar todo (mapa, cuadrícula, fichas, objetos y
        // dibujo) para que los jugadores conectados vean la mesa importada.
        if (Store.isOnline && Store.myRole === 'gm') {
          pushLocalStateToServer();
        }
      } catch (err) {
        alert('No se pudo leer el archivo de mesa. Verifica que sea un .json exportado desde aquí.');
      }
    };
    reader.readAsText(file);
  });
}
