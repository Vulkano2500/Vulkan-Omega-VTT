// ============================================================
// shapes.js — Herramienta táctica de formas geométricas
// (círculo, cuadrado, rectángulo, triángulo) sobre el mapa.
//
// Complementa a draw.js (trazo libre): cada forma se guarda en
// Store.shapes con su geometría propia y se mide siempre según la
// escala activa del tablero (Store.gridPx / Store.metersPerSquare),
// igual que la regla (ver drawRuler en viewport.js).
//
// Igual que las fichas/objetos: "owner" identifica quién la creó
// (Store.myClientId, o null/'gm' si la creó el GM). El GM siempre
// puede editar cualquier forma; un jugador solo las propias — ver
// canEditShape(). El diseño es modular a propósito (computeShapeGeometry
// / getShapeHandles / resizeShapeByHandle centralizan toda la
// geometría por tipo) para poder sumar figuras nuevas (conos, líneas,
// polígonos...) sin tocar el resto del sistema.
// ============================================================

import { Store } from '../../core/state.js';
import { el } from '../../core/dom.js';
import { netSendShapes } from '../../services/network.js';
import { showMeasureLabel } from './viewport.js';

const MIN_SIZE = 4; // px de mundo — evita formas degeneradas al arrastrar apenas unos píxeles
const MIN_CREATE_SIZE = 6; // por debajo de esto, un arrastre se descarta (fue un click accidental)

const TYPE_LABEL = { circle: '⚪ Círculo', square: '⬛ Cuadrado', rectangle: '▭ Rectángulo', triangle: '🔺 Triángulo' };
const TYPE_ICON = { circle: '⚪', square: '⬛', rectangle: '▭', triangle: '🔺' };

function canEditShape(s) {
  if (Store.myRole === 'offline' || Store.myRole === 'gm') return true;
  return s.owner === Store.myClientId;
}

// ---------- Escala del tablero ----------
function squaresAndMeters(px) {
  const squares = px / Store.gridPx;
  const meters = squares * Store.metersPerSquare;
  return `${meters.toFixed(2)} m (${squares.toFixed(2)} csl.)`;
}

function metersToPx(m) {
  return (m / (Store.metersPerSquare || 1)) * Store.gridPx;
}

function pxToMeters(px) {
  return (px / Store.gridPx) * Store.metersPerSquare;
}

export function shapeMeasureText(type, geom) {
  switch (type) {
    case 'circle':
      return `Radio: ${squaresAndMeters(geom.r)}`;
    case 'square':
      return `Lado: ${squaresAndMeters(geom.w)}`;
    case 'rectangle':
      return `Ancho: ${squaresAndMeters(geom.w)}  ·  Largo: ${squaresAndMeters(geom.h)}`;
    case 'triangle': {
      const [p0, p1, p2] = geom.points;
      const base = Math.hypot(p1.x - p2.x, p1.y - p2.y);
      const mid = { x: (p1.x + p2.x) / 2, y: (p1.y + p2.y) / 2 };
      const height = Math.hypot(p0.x - mid.x, p0.y - mid.y);
      return `Base: ${squaresAndMeters(base)}  ·  Altura: ${squaresAndMeters(height)}`;
    }
    default:
      return '';
  }
}

// ---------- Geometría por tipo ----------
export function computeShapeGeometry(tool, start, current) {
  const dx = current.x - start.x, dy = current.y - start.y;
  if (tool === 'circle') {
    return { cx: start.x, cy: start.y, r: Math.max(2, Math.hypot(dx, dy)) };
  }
  if (tool === 'square') {
    const side = Math.max(2, Math.max(Math.abs(dx), Math.abs(dy)));
    const x = dx < 0 ? start.x - side : start.x;
    const y = dy < 0 ? start.y - side : start.y;
    return { x, y, w: side, h: side };
  }
  if (tool === 'rectangle') {
    const w = Math.max(2, Math.abs(dx)), h = Math.max(2, Math.abs(dy));
    const x = Math.min(start.x, current.x), y = Math.min(start.y, current.y);
    return { x, y, w, h };
  }
  if (tool === 'triangle') {
    const x0 = Math.min(start.x, current.x);
    const x1raw = Math.max(start.x, current.x);
    const x1 = x1raw - x0 < 2 ? x0 + 2 : x1raw;
    const yTop = Math.min(start.y, current.y);
    const yBotRaw = Math.max(start.y, current.y);
    const yBot = yBotRaw - yTop < 2 ? yTop + 2 : yBotRaw;
    return {
      points: [
        { x: (x0 + x1) / 2, y: yTop }, // vértice superior (ápice)
        { x: x1, y: yBot },
        { x: x0, y: yBot },
      ],
    };
  }
  return {};
}

function shapeSizeMetric(shape) {
  if (shape.type === 'circle') return shape.r;
  if (shape.type === 'triangle') {
    const [p0, p1, p2] = shape.points;
    return Math.max(Math.hypot(p1.x - p2.x, p1.y - p2.y), Math.hypot(p0.y - p1.y));
  }
  return Math.max(shape.w, shape.h);
}

// ---------- Handles de edición ----------
export function getShapeHandles(shape) {
  if (shape.type === 'circle') {
    return [{ name: 'r', x: shape.cx + shape.r, y: shape.cy }];
  }
  if (shape.type === 'square' || shape.type === 'rectangle') {
    const { x, y, w, h } = shape;
    return [
      { name: 'nw', x, y }, { name: 'n', x: x + w / 2, y }, { name: 'ne', x: x + w, y },
      { name: 'w', x, y: y + h / 2 }, { name: 'e', x: x + w, y: y + h / 2 },
      { name: 'sw', x, y: y + h }, { name: 's', x: x + w / 2, y: y + h }, { name: 'se', x: x + w, y: y + h },
    ];
  }
  if (shape.type === 'triangle') {
    return shape.points.map((p, i) => ({ name: 'p' + i, x: p.x, y: p.y }));
  }
  return [];
}

export function resizeShapeByHandle(shape, handleName, pointerWorld) {
  if (shape.type === 'circle') {
    shape.r = Math.max(MIN_SIZE, Math.hypot(pointerWorld.x - shape.cx, pointerWorld.y - shape.cy));
    return;
  }
  if (shape.type === 'square' || shape.type === 'rectangle') {
    let { x, y, w, h } = shape;
    const right = x + w, bottom = y + h;
    if (handleName.includes('w')) { const nx = Math.min(pointerWorld.x, right - MIN_SIZE); w = right - nx; x = nx; }
    if (handleName.includes('e')) { w = Math.max(MIN_SIZE, pointerWorld.x - x); }
    if (handleName.includes('n')) { const ny = Math.min(pointerWorld.y, bottom - MIN_SIZE); h = bottom - ny; y = ny; }
    if (handleName.includes('s')) { h = Math.max(MIN_SIZE, pointerWorld.y - y); }
    shape.x = x; shape.y = y; shape.w = w; shape.h = h;
    return;
  }
  if (shape.type === 'triangle') {
    const idx = parseInt(handleName.replace('p', ''), 10);
    if (!isNaN(idx)) shape.points[idx] = { x: pointerWorld.x, y: pointerWorld.y };
  }
}

export function moveShapeBy(shape, dx, dy) {
  if (shape.type === 'circle') { shape.cx += dx; shape.cy += dy; return; }
  if (shape.type === 'square' || shape.type === 'rectangle') { shape.x += dx; shape.y += dy; return; }
  if (shape.type === 'triangle') { shape.points = shape.points.map(p => ({ x: p.x + dx, y: p.y + dy })); }
}

function resizeRectCentered(s, newW, newH) {
  const cx = s.x + s.w / 2, cy = s.y + s.h / 2;
  s.w = Math.max(MIN_SIZE, newW); s.h = Math.max(MIN_SIZE, newH);
  s.x = cx - s.w / 2; s.y = cy - s.h / 2;
}

function resizeTriangleBaseHeight(s, newBase, newHeight) {
  const [p0, p1, p2] = s.points;
  const mid = { x: (p1.x + p2.x) / 2, y: (p1.y + p2.y) / 2 };
  const curBase = Math.hypot(p1.x - p2.x, p1.y - p2.y) || 1;
  const curHeight = Math.hypot(p0.x - mid.x, p0.y - mid.y) || 1;
  const baseScale = newBase != null ? Math.max(MIN_SIZE, newBase) / curBase : 1;
  const heightScale = newHeight != null ? Math.max(MIN_SIZE, newHeight) / curHeight : 1;
  const nb1 = { x: mid.x + (p1.x - mid.x) * baseScale, y: mid.y + (p1.y - mid.y) * baseScale };
  const nb2 = { x: mid.x + (p2.x - mid.x) * baseScale, y: mid.y + (p2.y - mid.y) * baseScale };
  const dirX = p0.x - mid.x, dirY = p0.y - mid.y;
  const np0 = { x: mid.x + dirX * heightScale, y: mid.y + dirY * heightScale };
  s.points = [np0, nb1, nb2];
}

// ---------- Creación / selección / borrado ----------
export function commitShapeFromDrag(tool, start, current) {
  const geom = computeShapeGeometry(tool, start, current);
  const shape = {
    id: 'sh' + (Store.shapeIdSeq++),
    type: tool,
    owner: Store.myClientId || null,
    color: el.drawColor.value,
    strokeWidth: parseFloat(el.drawWidth.value) || 4,
    ...geom,
  };
  if (shapeSizeMetric(shape) < MIN_CREATE_SIZE) return null;
  Store.shapes.push(shape);
  return shape;
}

export function selectShapeUI(id) {
  Store.selectedShapeId = id;
  renderShapes();
  openShapeInspector(id);
}

export function deleteShape(id) {
  const s = Store.shapes.find(sh => sh.id === id);
  if (!s || !canEditShape(s)) return;
  Store.shapes = Store.shapes.filter(sh => sh.id !== id);
  if (Store.selectedShapeId === id) {
    Store.selectedShapeId = null;
    if (el.shapeInspector) el.shapeInspector.classList.add('hidden');
  }
  renderShapes();
  netSendShapes();
}

// ---------- Inspector (panel del GM: edición numérica precisa) ----------
export function openShapeInspector(id) {
  const s = Store.shapes.find(sh => sh.id === id);
  if (!s || !el.shapeInspector) return;
  if (!canEditShape(s)) { el.shapeInspector.classList.add('hidden'); return; }
  if (Store.myRole === 'player') return; // el jugador edita en el lienzo, no en este panel (exclusivo del GM)
  el.shapeInspector.classList.remove('hidden');
  el.shapeInspTitle.textContent = TYPE_LABEL[s.type] || 'Forma';
  if (s.type === 'circle') {
    el.shapeInspDim1Row.style.display = '';
    el.shapeInspDim2Row.style.display = 'none';
    el.shapeInspDim1Label.textContent = 'Radio (m)';
    el.shapeInspDim1.value = pxToMeters(s.r).toFixed(2);
  } else if (s.type === 'square') {
    el.shapeInspDim1Row.style.display = '';
    el.shapeInspDim2Row.style.display = 'none';
    el.shapeInspDim1Label.textContent = 'Lado (m)';
    el.shapeInspDim1.value = pxToMeters(s.w).toFixed(2);
  } else if (s.type === 'rectangle') {
    el.shapeInspDim1Row.style.display = '';
    el.shapeInspDim2Row.style.display = '';
    el.shapeInspDim1Label.textContent = 'Ancho (m)';
    el.shapeInspDim2Label.textContent = 'Largo (m)';
    el.shapeInspDim1.value = pxToMeters(s.w).toFixed(2);
    el.shapeInspDim2.value = pxToMeters(s.h).toFixed(2);
  } else if (s.type === 'triangle') {
    const [p0, p1, p2] = s.points;
    const base = Math.hypot(p1.x - p2.x, p1.y - p2.y);
    const mid = { x: (p1.x + p2.x) / 2, y: (p1.y + p2.y) / 2 };
    const height = Math.hypot(p0.x - mid.x, p0.y - mid.y);
    el.shapeInspDim1Row.style.display = '';
    el.shapeInspDim2Row.style.display = '';
    el.shapeInspDim1Label.textContent = 'Base (m)';
    el.shapeInspDim2Label.textContent = 'Altura (m)';
    el.shapeInspDim1.value = pxToMeters(base).toFixed(2);
    el.shapeInspDim2.value = pxToMeters(height).toFixed(2);
  }
}

function applyDim1Change(value) {
  const s = Store.shapes.find(sh => sh.id === Store.selectedShapeId);
  if (!s || !canEditShape(s)) return;
  const px = Math.max(MIN_SIZE, metersToPx(value));
  if (s.type === 'circle') s.r = px;
  else if (s.type === 'square') resizeRectCentered(s, px, px);
  else if (s.type === 'rectangle') resizeRectCentered(s, px, s.h);
  else if (s.type === 'triangle') resizeTriangleBaseHeight(s, px, null);
  renderShapes();
  netSendShapes();
}

function applyDim2Change(value) {
  const s = Store.shapes.find(sh => sh.id === Store.selectedShapeId);
  if (!s || !canEditShape(s)) return;
  const px = Math.max(MIN_SIZE, metersToPx(value));
  if (s.type === 'rectangle') resizeRectCentered(s, s.w, px);
  else if (s.type === 'triangle') resizeTriangleBaseHeight(s, null, px);
  renderShapes();
  netSendShapes();
}

// ---------- Render ----------
function buildShapeBodyEl(shape, opts) {
  const preview = !!(opts && opts.preview);
  const ns = 'http://www.w3.org/2000/svg';
  let bodyEl = null;
  if (shape.type === 'circle') {
    bodyEl = document.createElementNS(ns, 'circle');
    bodyEl.setAttribute('cx', shape.cx); bodyEl.setAttribute('cy', shape.cy); bodyEl.setAttribute('r', shape.r);
  } else if (shape.type === 'square' || shape.type === 'rectangle') {
    bodyEl = document.createElementNS(ns, 'rect');
    bodyEl.setAttribute('x', shape.x); bodyEl.setAttribute('y', shape.y);
    bodyEl.setAttribute('width', shape.w); bodyEl.setAttribute('height', shape.h);
  } else if (shape.type === 'triangle') {
    bodyEl = document.createElementNS(ns, 'polygon');
    bodyEl.setAttribute('points', shape.points.map(p => `${p.x},${p.y}`).join(' '));
  }
  if (!bodyEl) return null;
  const color = shape.color || '#3EEDE7';
  bodyEl.setAttribute('fill', color);
  bodyEl.setAttribute('fill-opacity', preview ? '0.12' : '0.20');
  bodyEl.setAttribute('stroke', color);
  bodyEl.setAttribute('stroke-width', shape.strokeWidth || 4);
  if (preview) bodyEl.setAttribute('stroke-dasharray', `${8 / Store.zoom} ${6 / Store.zoom}`);
  return bodyEl;
}

function shapeTopRightAnchor(shape) {
  if (shape.type === 'circle') return { x: shape.cx + shape.r * 0.7, y: shape.cy - shape.r * 0.7 };
  if (shape.type === 'square' || shape.type === 'rectangle') return { x: shape.x + shape.w, y: shape.y };
  if (shape.type === 'triangle') {
    const xs = shape.points.map(p => p.x), ys = shape.points.map(p => p.y);
    return { x: Math.max(...xs), y: Math.min(...ys) };
  }
  return { x: 0, y: 0 };
}

export function renderShapePreview(tool, start, current) {
  clearShapePreview();
  const geom = computeShapeGeometry(tool, start, current);
  const previewShape = { type: tool, color: el.drawColor.value, strokeWidth: parseFloat(el.drawWidth.value) || 4, ...geom };
  const body = buildShapeBodyEl(previewShape, { preview: true });
  if (body) {
    body.setAttribute('class', 'shape-preview');
    el.shapesLayer.appendChild(body);
  }
  showMeasureLabel(shapeMeasureText(tool, geom), current.x, current.y);
}

export function clearShapePreview() {
  const old = el.shapesLayer.querySelector('.shape-preview');
  if (old) old.remove();
}

export function renderShapes() {
  el.shapesLayer.innerHTML = '';
  const ns = 'http://www.w3.org/2000/svg';
  Store.shapes.forEach(shape => {
    const g = document.createElementNS(ns, 'g');
    const editable = canEditShape(shape);
    const selected = shape.id === Store.selectedShapeId;
    g.setAttribute('class', 'shape-item' + (selected ? ' selected' : '') + (editable ? ' editable' : ''));
    g.dataset.id = shape.id;
    const body = buildShapeBodyEl(shape);
    if (body) g.appendChild(body);

    if (editable) {
      g.addEventListener('pointerdown', function (e) {
        if (Store.mode !== 'move') return;
        e.stopPropagation();
        try { g.setPointerCapture(e.pointerId); } catch (err) { /* ignore */ }
        document.body.classList.add('no-select');
        const p = window.__vulkanViewport.screenToWorld(e.clientX, e.clientY);
        window.__vulkanDrag.draggingShape = shape;
        window.__vulkanDrag.dragShapeStart = p;
        window.__vulkanDrag.shapeMoved = false;
      });
    }

    if (selected && editable && Store.mode === 'move') {
      getShapeHandles(shape).forEach(h => {
        const handleEl = document.createElementNS(ns, 'circle');
        handleEl.setAttribute('cx', h.x); handleEl.setAttribute('cy', h.y);
        handleEl.setAttribute('r', Math.max(5, 6 / Store.zoom));
        handleEl.setAttribute('class', 'shape-handle');
        handleEl.addEventListener('pointerdown', function (e) {
          e.stopPropagation();
          try { handleEl.setPointerCapture(e.pointerId); } catch (err) { /* ignore */ }
          document.body.classList.add('no-select');
          window.__vulkanDrag.resizingShape = { shape, handle: h.name };
        });
        g.appendChild(handleEl);
      });

      const anchor = shapeTopRightAnchor(shape);
      const delG = document.createElementNS(ns, 'g');
      delG.setAttribute('class', 'shape-delete-handle');
      delG.setAttribute('transform', `translate(${anchor.x},${anchor.y})`);
      const delCircle = document.createElementNS(ns, 'circle');
      delCircle.setAttribute('r', Math.max(8, 9 / Store.zoom));
      const delText = document.createElementNS(ns, 'text');
      delText.setAttribute('text-anchor', 'middle');
      delText.setAttribute('dy', '0.32em');
      delText.setAttribute('font-size', Math.max(10, 11 / Store.zoom));
      delText.textContent = '✕';
      delG.appendChild(delCircle);
      delG.appendChild(delText);
      delG.addEventListener('pointerdown', e => e.stopPropagation());
      delG.addEventListener('click', function (e) {
        e.stopPropagation();
        deleteShape(shape.id);
      });
      g.appendChild(delG);
    }

    el.shapesLayer.appendChild(g);
  });
  renderShapesList();
}

function renderShapesList() {
  if (!el.shapesListSection || !el.shapesList) return;
  if (Store.myRole === 'player') { el.shapesListSection.style.display = 'none'; return; }
  el.shapesListSection.style.display = '';
  const list = el.shapesList;
  list.innerHTML = '';
  if (Store.shapes.length === 0) {
    list.innerHTML = '<div class="empty-msg">Aún no hay formas.</div>';
    return;
  }
  Store.shapes.forEach(s => {
    const item = document.createElement('div');
    item.className = 'token-list-item' + (s.id === Store.selectedShapeId ? ' active' : '');
    item.innerHTML = `<span class="name">${TYPE_ICON[s.type] || ''} ${TYPE_LABEL[s.type] || s.type}</span><span class="del" title="Eliminar">✕</span>`;
    item.querySelector('.del').addEventListener('click', function (e) {
      e.stopPropagation();
      deleteShape(s.id);
    });
    item.addEventListener('click', function (e) {
      if (e.target.classList.contains('del')) return;
      selectShapeUI(s.id);
    });
    list.appendChild(item);
  });
}

// ---------- Controles (panel del GM) ----------
export function initShapeControls() {
  const toolPairs = [
    [el.shapeToolFreehand, 'draw'],
    [el.shapeToolCircle, 'shape-circle'],
    [el.shapeToolSquare, 'shape-square'],
    [el.shapeToolRectangle, 'shape-rectangle'],
    [el.shapeToolTriangle, 'shape-triangle'],
  ];
  toolPairs.forEach(([btn, mode]) => {
    if (!btn) return;
    btn.addEventListener('click', function () {
      if (window.__vulkanViewport) window.__vulkanViewport.setMode(mode);
    });
  });

  if (el.shapeInspClose) {
    el.shapeInspClose.addEventListener('click', function () {
      el.shapeInspector.classList.add('hidden');
      Store.selectedShapeId = null;
      renderShapes();
    });
  }
  if (el.shapeInspDim1) {
    el.shapeInspDim1.addEventListener('input', function () {
      const v = parseFloat(this.value);
      if (!isNaN(v) && v > 0) applyDim1Change(v);
    });
  }
  if (el.shapeInspDim2) {
    el.shapeInspDim2.addEventListener('input', function () {
      const v = parseFloat(this.value);
      if (!isNaN(v) && v > 0) applyDim2Change(v);
    });
  }
  if (el.shapeInspDelete) {
    el.shapeInspDelete.addEventListener('click', function () {
      if (Store.selectedShapeId) deleteShape(Store.selectedShapeId);
      if (el.shapeInspector) el.shapeInspector.classList.add('hidden');
    });
  }
}
