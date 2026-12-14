// ============================================================
// map.js — Carga de imagen de mapa, redimensionado y cuadrícula
// ============================================================

import { Store } from '../../core/state.js';
import { el } from '../../core/dom.js';
import { clamp } from '../../utils/helpers.js';
import { bindSizeTriple } from '../../utils/uiControls.js';
import { netSendMap, netSendGrid, netSendFog } from '../../services/network.js';
import { renderFog } from './fog.js';

// ---------- Tamaño del mundo ----------
export function setWorldSize(w, h) {
  Store.worldW = w; Store.worldH = h;
  el.world.style.width = w + 'px';
  el.world.style.height = h + 'px';
  el.gridOverlay.setAttribute('width', w);
  el.gridOverlay.setAttribute('height', h);
  el.drawLayer.setAttribute('width', w);
  el.drawLayer.setAttribute('height', h);
  el.shapesLayer.setAttribute('width', w);
  el.shapesLayer.setAttribute('height', h);
  el.fogLayer.setAttribute('width', w);
  el.fogLayer.setAttribute('height', h);
  drawGrid();
  renderFog();
}

export function centerView() {
  const vpRect = el.viewport.getBoundingClientRect();
  if (vpRect.width < 10 || vpRect.height < 10) return;
  Store.zoom = Math.min(vpRect.width / Store.worldW, vpRect.height / Store.worldH, 1) * 0.92;
  Store.zoom = clamp(Store.zoom, Store.MIN_ZOOM, Store.MAX_ZOOM);
  Store.panX = (vpRect.width - Store.worldW * Store.zoom) / 2;
  Store.panY = (vpRect.height - Store.worldH * Store.zoom) / 2;
  applyTransform();
}

export function applyTransform() {
  el.world.style.transform = `translate(${Store.panX}px, ${Store.panY}px) scale(${Store.zoom})`;
  el.zoomPct.textContent = Math.round(Store.zoom * 100) + '%';
}

// ---------- Cuadrícula ----------
export function drawGrid() {
  const gridOverlay = el.gridOverlay;
  gridOverlay.innerHTML = '';
  gridOverlay.style.display = Store.gridVisible ? 'block' : 'none';
  if (!Store.gridVisible) return;
  const ns = 'http://www.w3.org/2000/svg';
  const defs = document.createElementNS(ns, 'defs');
  const pattern = document.createElementNS(ns, 'pattern');
  const pid = 'gridpat';
  pattern.setAttribute('id', pid);
  pattern.setAttribute('width', Store.gridPx);
  pattern.setAttribute('height', Store.gridPx);
  pattern.setAttribute('patternUnits', 'userSpaceOnUse');
  const path = document.createElementNS(ns, 'path');
  path.setAttribute('d', `M ${Store.gridPx} 0 L 0 0 0 ${Store.gridPx}`);
  path.setAttribute('fill', 'none');
  path.setAttribute('stroke', Store.gridColor);
  path.setAttribute('stroke-width', '1');
  path.setAttribute('stroke-opacity', '0.55');
  pattern.appendChild(path);
  defs.appendChild(pattern);
  gridOverlay.appendChild(defs);
  const rect = document.createElementNS(ns, 'rect');
  rect.setAttribute('width', '100%');
  rect.setAttribute('height', '100%');
  rect.setAttribute('fill', `url(#${pid})`);
  gridOverlay.appendChild(rect);
}

// ---------- Mapa: carga y tamaño ----------
export function setMapDisplaySize(w, h) {
  w = Math.max(20, Math.round(w));
  h = Math.max(20, Math.round(h));
  el.mapImg.style.width = w + 'px';
  el.mapImg.style.height = h + 'px';
  setWorldSize(w, h);
  el.mapWidthInput.value = w;
  el.mapHeightInput.value = h;
  netSendMap();
}

// Igual que setMapDisplaySize, pero sin reenviar al servidor (usado al
// aplicar un estado que ya llegó DESDE el servidor).
export function setMapDisplaySizeLocal(w, h) {
  w = Math.max(20, Math.round(w));
  h = Math.max(20, Math.round(h));
  el.mapImg.style.width = w + 'px';
  el.mapImg.style.height = h + 'px';
  setWorldSize(w, h);
  el.mapWidthInput.value = w;
  el.mapHeightInput.value = h;
}

export function initMapControls() {
  el.mapInput.addEventListener('change', function (e) {
    const file = e.target.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = function (ev) {
      const img = new Image();
      img.onload = function () {
        el.mapImg.src = ev.target.result;
        el.mapImg.style.display = 'block';
        Store.naturalMapW = img.naturalWidth;
        Store.naturalMapH = img.naturalHeight;
        setMapDisplaySize(Store.naturalMapW, Store.naturalMapH);
        centerView();
        // Un mapa nuevo tiene otra geometría: las zonas reveladas/tapadas
        // del mapa anterior ya no corresponden a nada, así que arrancan
        // limpias. El tipo de niebla elegido (Sin niebla/Oculta/Ambiente)
        // sí se conserva, ya que suele ser una elección deliberada del GM
        // para ese mapa. Ver requisito 5/6: la niebla queda asociada al
        // mapa activo y se resincroniza a los jugadores.
        Store.fogRegions = [];
        Store.fogRegionIdSeq = 1;
        renderFog();
        netSendFog();
      };
      img.src = ev.target.result;
    };
    reader.readAsDataURL(file);
  });

  el.mapWidthInput.addEventListener('input', function () {
    let w = parseFloat(this.value) || Store.naturalMapW;
    let h;
    if (el.lockAspect.checked && Store.naturalMapW > 0) {
      h = w * (Store.naturalMapH / Store.naturalMapW);
    } else {
      h = parseFloat(el.mapHeightInput.value) || Store.naturalMapH;
    }
    setMapDisplaySize(w, h);
  });
  el.mapHeightInput.addEventListener('input', function () {
    let h = parseFloat(this.value) || Store.naturalMapH;
    let w;
    if (el.lockAspect.checked && Store.naturalMapH > 0) {
      w = h * (Store.naturalMapW / Store.naturalMapH);
    } else {
      w = parseFloat(el.mapWidthInput.value) || Store.naturalMapW;
    }
    setMapDisplaySize(w, h);
  });
  el.resetMapSize.addEventListener('click', function () {
    setMapDisplaySize(Store.naturalMapW, Store.naturalMapH);
    centerView();
  });

  // ---- Cuadrícula ----
  el.gridToggle.addEventListener('click', function () {
    Store.gridVisible = !Store.gridVisible;
    this.classList.toggle('active', Store.gridVisible);
    this.textContent = Store.gridVisible ? 'Sí' : 'No';
    drawGrid();
    netSendGrid();
  });

  const gridSizeCtl = bindSizeTriple({
    numberEl: el.gridSize,
    rangeEl: el.gridSizeRange,
    minusEl: el.gridSizeMinus,
    plusEl: el.gridSizePlus,
    min: 10, max: 400, step: 1,
    onChange(value) {
      Store.gridPx = clamp(value, 10, 400);
      drawGrid();
      netSendGrid();
    },
  });
  el._gridSizeCtl = gridSizeCtl;

  el.metersPerSquare.addEventListener('input', function () {
    Store.metersPerSquare = parseFloat(this.value) || 1.52;
    netSendGrid();
  });
  el.gridColor.addEventListener('input', function () {
    Store.gridColor = this.value;
    drawGrid();
    netSendGrid();
  });
}
