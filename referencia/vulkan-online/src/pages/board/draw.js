// ============================================================
// draw.js — Herramienta de dibujo libre sobre el mapa
// ============================================================

import { Store } from '../../core/state.js';
import { el } from '../../core/dom.js';
import { pointsToAttr } from '../../utils/helpers.js';
import { netSendDraw } from '../../services/network.js';

export function renderDrawings() {
  el.drawLayer.innerHTML = '';
  const ns = 'http://www.w3.org/2000/svg';
  Store.drawnLines.forEach(line => {
    const pl = document.createElementNS(ns, 'polyline');
    pl.setAttribute('points', pointsToAttr(line.points));
    pl.setAttribute('fill', 'none');
    pl.setAttribute('stroke', line.color);
    pl.setAttribute('stroke-width', line.width);
    pl.setAttribute('stroke-linecap', 'round');
    pl.setAttribute('stroke-linejoin', 'round');
    el.drawLayer.appendChild(pl);
  });
}

export function renderDrawPreview(currentPath) {
  renderDrawings();
  if (!currentPath || currentPath.length < 2) return;
  const ns = 'http://www.w3.org/2000/svg';
  const pl = document.createElementNS(ns, 'polyline');
  pl.setAttribute('points', pointsToAttr(currentPath));
  pl.setAttribute('fill', 'none');
  pl.setAttribute('stroke', el.drawColor.value);
  pl.setAttribute('stroke-width', parseFloat(el.drawWidth.value) || 4);
  pl.setAttribute('stroke-linecap', 'round');
  pl.setAttribute('stroke-linejoin', 'round');
  pl.setAttribute('opacity', '0.85');
  el.drawLayer.appendChild(pl);
}

export function initDrawControls() {
  el.undoDraw.addEventListener('click', function () {
    Store.drawnLines.pop();
    renderDrawings();
    netSendDraw();
  });
  el.clearDraw.addEventListener('click', function () {
    Store.drawnLines = [];
    renderDrawings();
    netSendDraw();
  });
}
