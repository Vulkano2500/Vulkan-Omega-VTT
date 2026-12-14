// ============================================================
// viewport.js — Cámara (pan/zoom), regla, dibujo y arrastre de
// fichas/objetos sobre el lienzo. Coordina gestos de puntero/táctiles.
// ============================================================

import { Store } from '../../core/state.js';
import { el } from '../../core/dom.js';
import { clamp } from '../../utils/helpers.js';
import { applyTransform, centerView } from './map.js';
import { renderDrawPreview, renderDrawings } from './draw.js';
import { positionTokenElements } from './tokens.js';
import { positionObjectElement } from './objects.js';
import {
  netSendTokenMove, netSendMoveObject, netSendDraw, netSendShapes, netSendFog,
} from '../../services/network.js';
import { selectToken } from './tokens.js';
import { selectObject } from './objects.js';
import {
  renderShapes, renderShapePreview, clearShapePreview, commitShapeFromDrag,
  moveShapeBy, resizeShapeByHandle, shapeMeasureText, selectShapeUI,
} from './shapes.js';
import { fogStamp, setFogBrushCursor, clearFogBrushCursor, updateFogToolButtonStates } from './fog.js';

// Estado de arrastre compartido con tokens.js / objects.js / shapes.js a través de window.
const drag = {
  draggingToken: null, dragOffset: { x: 0, y: 0 }, tokenMoved: false,
  draggingObject: null, dragObjectOffset: { x: 0, y: 0 }, objectMoved: false,
  draggingShape: null, dragShapeStart: { x: 0, y: 0 }, shapeMoved: false,
  resizingShape: null, // { shape, handle }
};
window.__vulkanDrag = drag;

let isPanning = false, panStart = { x: 0, y: 0 }, panOrigin = { x: 0, y: 0 };
let rulerActive = false, rulerStart = null;
let isDrawing = false, currentPath = null;
let shapeCreateStart = null;
let lastMoveSent = 0, lastObjectMoveSent = 0;
let isFogPainting = false, lastFogPoint = null, fogPainted = false;

const activePointers = new Map();
let pinchStartDist = 0, pinchStartZoom = 1, pinchCenter = null;

export function screenToWorld(clientX, clientY) {
  const rect = el.viewport.getBoundingClientRect();
  return {
    x: (clientX - rect.left - Store.panX) / Store.zoom,
    y: (clientY - rect.top - Store.panY) / Store.zoom,
  };
}

function worldToScreen(worldX, worldY) {
  return { x: Store.panX + worldX * Store.zoom, y: Store.panY + worldY * Store.zoom };
}

// Etiqueta flotante de medición, compartida por la regla y por la
// creación/edición de formas (ver drawRuler() más abajo y shapes.js) —
// nunca se usan a la vez porque son modos mutuamente excluyentes.
export function showMeasureLabel(text, worldX, worldY) {
  const s = worldToScreen(worldX, worldY);
  el.rulerLabel.style.display = 'block';
  el.rulerLabel.style.left = s.x + 'px';
  el.rulerLabel.style.top = s.y + 'px';
  el.rulerLabel.textContent = text;
}

export function hideMeasureLabel() {
  el.rulerLabel.style.display = 'none';
}

function zoomAt(cx, cy, newZoom) {
  newZoom = clamp(newZoom, Store.MIN_ZOOM, Store.MAX_ZOOM);
  const worldX = (cx - Store.panX) / Store.zoom;
  const worldY = (cy - Store.panY) / Store.zoom;
  Store.zoom = newZoom;
  Store.panX = cx - worldX * Store.zoom;
  Store.panY = cy - worldY * Store.zoom;
  applyTransform();
}

function clearRuler() {
  el.rulerLine.innerHTML = '';
  hideMeasureLabel();
  rulerStart = null;
}

function drawRuler(a, b) {
  const ns = 'http://www.w3.org/2000/svg';
  el.rulerLine.innerHTML = '';
  const line = document.createElementNS(ns, 'line');
  line.setAttribute('x1', a.x); line.setAttribute('y1', a.y);
  line.setAttribute('x2', b.x); line.setAttribute('y2', b.y);
  line.setAttribute('stroke', '#3EEDE7');
  line.setAttribute('stroke-width', Math.max(2, 3 / Store.zoom));
  line.setAttribute('stroke-dasharray', `${8 / Store.zoom} ${6 / Store.zoom}`);
  el.rulerLine.appendChild(line);
  [a, b].forEach(p => {
    const dot = document.createElementNS(ns, 'circle');
    dot.setAttribute('cx', p.x); dot.setAttribute('cy', p.y); dot.setAttribute('r', 5 / Store.zoom);
    dot.setAttribute('fill', '#3EEDE7');
    el.rulerLine.appendChild(dot);
  });

  const pixelDist = Math.hypot(b.x - a.x, b.y - a.y);
  const squares = pixelDist / Store.gridPx;
  const meters = squares * Store.metersPerSquare;
  showMeasureLabel(`${meters.toFixed(2)} m  (${squares.toFixed(2)} casillas)`, (a.x + b.x) / 2, (a.y + b.y) / 2);
}

// Botones de herramienta de forma (panel del GM y panel flotante del
// jugador): reflejan el modo activo con la clase "active", igual que
// los botones move/ruler/draw del mode-hud.
function updateToolButtonStates(m) {
  const pairs = [
    [el.shapeToolFreehand, 'draw'], [el.shapeToolCircle, 'shape-circle'], [el.shapeToolSquare, 'shape-square'],
    [el.shapeToolRectangle, 'shape-rectangle'], [el.shapeToolTriangle, 'shape-triangle'],
    [el.playerShapeToolFreehand, 'draw'], [el.playerShapeToolCircle, 'shape-circle'], [el.playerShapeToolSquare, 'shape-square'],
    [el.playerShapeToolRectangle, 'shape-rectangle'], [el.playerShapeToolTriangle, 'shape-triangle'],
  ];
  pairs.forEach(([btn, mode]) => { if (btn) btn.classList.toggle('active', m === mode); });
}

export function setMode(m) {
  Store.mode = m;
  const isDrawFamily = m === 'draw' || m.indexOf('shape-') === 0;
  const isFogFamily = m === 'fog-reveal' || m === 'fog-hide';
  el.modeMove.classList.toggle('active', m === 'move');
  el.modeRuler.classList.toggle('active', m === 'ruler');
  el.modeDraw.classList.toggle('active', isDrawFamily);
  el.viewport.classList.toggle('ruler-mode', m === 'ruler');
  el.viewport.classList.toggle('draw-mode', isDrawFamily);
  el.viewport.classList.toggle('fog-mode', isFogFamily);
  clearRuler();
  shapeCreateStart = null;
  clearShapePreview();
  renderShapes(); // oculta/actualiza handles según el nuevo modo (ver renderShapes en shapes.js)
  updateToolButtonStates(m);
  updateFogToolButtonStates(m);
  if (!isFogFamily) clearFogBrushCursor();
}

function cancelSingleFingerGestures() {
  isPanning = false;
  el.viewport.classList.remove('panning');
  rulerActive = false;
  if (isDrawing) { isDrawing = false; currentPath = null; renderDrawings(); }
  if (shapeCreateStart) { shapeCreateStart = null; clearShapePreview(); hideMeasureLabel(); }
  if (isFogPainting) {
    isFogPainting = false; lastFogPoint = null;
    if (fogPainted) { fogPainted = false; netSendFog(); }
  }
  drag.draggingToken = null;
  drag.draggingObject = null;
  drag.draggingShape = null;
  drag.resizingShape = null;
}

function endPointerGestures(e) {
  if (e && activePointers.has(e.pointerId)) activePointers.delete(e.pointerId);
  if (activePointers.size < 2) pinchStartDist = 0;
  if (activePointers.size > 0) return;

  document.body.classList.remove('no-select');
  if (isPanning) { isPanning = false; el.viewport.classList.remove('panning'); }
  if (rulerActive) rulerActive = false;
  if (isDrawing) {
    isDrawing = false;
    if (currentPath && currentPath.length > 1) {
      Store.drawnLines.push({
        points: currentPath,
        color: el.drawColor.value,
        width: parseFloat(el.drawWidth.value) || 4,
        owner: Store.myClientId || null,
      });
      netSendDraw();
    }
    currentPath = null;
    renderDrawings();
  }
  if (shapeCreateStart) {
    const p = screenToWorld(e.clientX, e.clientY);
    const tool = Store.mode.slice(6); // 'shape-circle' -> 'circle'
    const newShape = commitShapeFromDrag(tool, shapeCreateStart, p);
    shapeCreateStart = null;
    clearShapePreview();
    hideMeasureLabel();
    if (newShape) {
      Store.selectedShapeId = newShape.id;
      netSendShapes();
      setMode('move'); // deja la forma recién creada lista para editar (ver requisito de UX)
    } else {
      renderShapes();
    }
  }
  if (isFogPainting) {
    isFogPainting = false; lastFogPoint = null;
    if (fogPainted) { fogPainted = false; netSendFog(); }
  }
  if (drag.draggingShape) {
    if (!drag.shapeMoved) selectShapeUI(drag.draggingShape.id);
    else netSendShapes();
    drag.draggingShape = null;
  }
  if (drag.resizingShape) {
    netSendShapes();
    hideMeasureLabel();
    drag.resizingShape = null;
    renderShapes();
  }
  if (drag.draggingToken) {
    if (!drag.tokenMoved) selectToken(drag.draggingToken.id);
    else netSendTokenMove(drag.draggingToken);
    drag.draggingToken = null;
  }
  if (drag.draggingObject) {
    if (!drag.objectMoved) selectObject(drag.draggingObject.id);
    else netSendMoveObject(drag.draggingObject);
    drag.draggingObject = null;
  }
}

export function initViewport() {
  window.__vulkanViewport = { screenToWorld, setMode };

  el.modeMove.addEventListener('click', () => setMode('move'));
  el.modeRuler.addEventListener('click', () => setMode('ruler'));
  el.modeDraw.addEventListener('click', () => setMode('draw'));

  el.viewport.addEventListener('wheel', function (e) {
    e.preventDefault();
    const rect = el.viewport.getBoundingClientRect();
    const cx = e.clientX - rect.left, cy = e.clientY - rect.top;
    const factor = e.deltaY < 0 ? 1.12 : 1 / 1.12;
    zoomAt(cx, cy, Store.zoom * factor);
  }, { passive: false });

  el.zoomIn.addEventListener('click', function () {
    const rect = el.viewport.getBoundingClientRect();
    zoomAt(rect.width / 2, rect.height / 2, Store.zoom * 1.2);
  });
  el.zoomOut.addEventListener('click', function () {
    const rect = el.viewport.getBoundingClientRect();
    zoomAt(rect.width / 2, rect.height / 2, Store.zoom / 1.2);
  });
  el.zoomReset.addEventListener('click', centerView);

  el.viewport.addEventListener('pointerdown', function (e) {
    activePointers.set(e.pointerId, { x: e.clientX, y: e.clientY });

    if (activePointers.size >= 2) {
      cancelSingleFingerGestures();
      const pts = Array.from(activePointers.values()).slice(0, 2);
      pinchStartDist = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y) || 1;
      pinchStartZoom = Store.zoom;
      const rect = el.viewport.getBoundingClientRect();
      pinchCenter = { x: (pts[0].x + pts[1].x) / 2 - rect.left, y: (pts[0].y + pts[1].y) / 2 - rect.top };
      return;
    }

    if (e.target.closest('.token') || e.target.closest('.obj-item') || e.target.closest('.shape-item')) return;
    try { el.viewport.setPointerCapture(e.pointerId); } catch (err) {}
    document.body.classList.add('no-select');
    if (Store.mode === 'ruler') {
      rulerActive = true;
      rulerStart = screenToWorld(e.clientX, e.clientY);
      return;
    }
    if (Store.mode === 'draw') {
      isDrawing = true;
      currentPath = [screenToWorld(e.clientX, e.clientY)];
      renderDrawPreview(currentPath);
      return;
    }
    if (Store.mode.indexOf('shape-') === 0) {
      const tool = Store.mode.slice(6);
      shapeCreateStart = screenToWorld(e.clientX, e.clientY);
      renderShapePreview(tool, shapeCreateStart, shapeCreateStart);
      return;
    }
    if (Store.mode === 'fog-reveal' || Store.mode === 'fog-hide') {
      // Solo el GM controla la niebla (los botones que llevan a este
      // modo solo existen en su ventana, pero se valida igual por si
      // el rol cambia a mitad de sesión).
      if (Store.myRole !== 'gm' && Store.myRole !== 'offline') { setMode('move'); return; }
      isFogPainting = true;
      const p = screenToWorld(e.clientX, e.clientY);
      fogStamp(p.x, p.y, Store.mode === 'fog-reveal' ? 'reveal' : 'cover');
      fogPainted = true;
      lastFogPoint = p;
      return;
    }
    isPanning = true;
    el.viewport.classList.add('panning');
    panStart = { x: e.clientX, y: e.clientY };
    panOrigin = { x: Store.panX, y: Store.panY };
  });

  window.addEventListener('pointermove', function (e) {
    if (activePointers.has(e.pointerId)) activePointers.set(e.pointerId, { x: e.clientX, y: e.clientY });

    if (activePointers.size >= 2) {
      const pts = Array.from(activePointers.values()).slice(0, 2);
      const dist = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y) || 1;
      zoomAt(pinchCenter.x, pinchCenter.y, pinchStartZoom * (dist / pinchStartDist));
      return;
    }

    if (isPanning) {
      Store.panX = panOrigin.x + (e.clientX - panStart.x);
      Store.panY = panOrigin.y + (e.clientY - panStart.y);
      applyTransform();
    }
    if (rulerActive && rulerStart) drawRuler(rulerStart, screenToWorld(e.clientX, e.clientY));
    if (isDrawing && currentPath) {
      const p = screenToWorld(e.clientX, e.clientY);
      const last = currentPath[currentPath.length - 1];
      if (Math.hypot(p.x - last.x, p.y - last.y) > 2 / Store.zoom) {
        currentPath.push(p);
        renderDrawPreview(currentPath);
      }
    }
    if (drag.draggingToken) {
      const p = screenToWorld(e.clientX, e.clientY);
      drag.draggingToken.x = p.x - drag.dragOffset.x;
      drag.draggingToken.y = p.y - drag.dragOffset.y;
      drag.tokenMoved = true;
      positionTokenElements(drag.draggingToken);
      const now = performance.now();
      if (now - lastMoveSent > 45) { lastMoveSent = now; netSendTokenMove(drag.draggingToken); }
    }
    if (shapeCreateStart) {
      const p = screenToWorld(e.clientX, e.clientY);
      renderShapePreview(Store.mode.slice(6), shapeCreateStart, p);
    }
    if (Store.mode === 'fog-reveal' || Store.mode === 'fog-hide') {
      const p = screenToWorld(e.clientX, e.clientY);
      setFogBrushCursor(p);
      if (isFogPainting) {
        if (!lastFogPoint || Math.hypot(p.x - lastFogPoint.x, p.y - lastFogPoint.y) > Store.fogBrushSize * 0.5) {
          fogStamp(p.x, p.y, Store.mode === 'fog-reveal' ? 'reveal' : 'cover');
          fogPainted = true;
          lastFogPoint = p;
        }
      }
    }
    if (drag.draggingShape) {
      const p = screenToWorld(e.clientX, e.clientY);
      const dx = p.x - drag.dragShapeStart.x, dy = p.y - drag.dragShapeStart.y;
      if (dx || dy) {
        moveShapeBy(drag.draggingShape, dx, dy);
        drag.dragShapeStart = p;
        drag.shapeMoved = true;
        renderShapes();
      }
    }
    if (drag.resizingShape) {
      const p = screenToWorld(e.clientX, e.clientY);
      const { shape, handle } = drag.resizingShape;
      resizeShapeByHandle(shape, handle, p);
      renderShapes();
      showMeasureLabel(shapeMeasureText(shape.type, shape), p.x, p.y);
    }
    if (drag.draggingObject) {
      const p = screenToWorld(e.clientX, e.clientY);
      drag.draggingObject.x = p.x - drag.dragObjectOffset.x;
      drag.draggingObject.y = p.y - drag.dragObjectOffset.y;
      drag.objectMoved = true;
      positionObjectElement(drag.draggingObject);
      const now = performance.now();
      if (now - lastObjectMoveSent > 45) { lastObjectMoveSent = now; netSendMoveObject(drag.draggingObject); }
    }
  });

  window.addEventListener('pointerup', endPointerGestures);
  window.addEventListener('pointercancel', endPointerGestures);

  window.addEventListener('resize', centerView);
}
