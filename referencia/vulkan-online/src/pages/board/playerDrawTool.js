// ============================================================
// playerDrawTool.js — Herramienta de dibujo libre para jugadores
//
// Panel flotante que se abre desde el menú lateral ("🎨 Dibujo")
// y le da al jugador su propio control de color/grosor + activar
// el modo dibujo sobre el mapa (reutiliza el mismo lienzo SVG y la
// misma lógica de trazo que ya usa el GM en viewport.js/draw.js,
// solo que expuesta con una UI propia en vez del panel izquierdo,
// que en la vista de jugador está oculto).
//
// Cada trazo se guarda con "owner: Store.myClientId" (ver el push
// en viewport.js), así que Deshacer/Borrar en este panel solo
// afectan los propios trazos del jugador y nunca los del GM u
// otros jugadores.
// ============================================================

import { Store } from '../../core/state.js';
import { el } from '../../core/dom.js';
import { renderDrawings } from './draw.js';
import { netSendDraw, netSendShapes } from '../../services/network.js';
import { renderShapes } from './shapes.js';
import { registerPlayerTool, notifyPlayerToolOpened, notifyPlayerToolClosed, updatePlayerWindowDock } from './playerWindowDock.js';

let _isOpen = false;
let _isMinimized = false;
let _wasDrawing = false; // si el modo dibujo está activo mientras el panel está abierto

function getViewport() {
  return window.__vulkanViewport || null;
}

function setBoardMode(mode) {
  const vp = getViewport();
  if (vp) vp.setMode(mode);
}

function syncColorWidthFromInputs() {
  // Los inputs propios del jugador escriben directo sobre los
  // inputs ocultos del GM (drawColor/drawWidth): viewport.js lee
  // esos mismos valores al cerrar un trazo, así no hace falta
  // duplicar esa lógica ni tocar viewport.js.
  if (el.drawColor && el.playerDrawColor) el.drawColor.value = el.playerDrawColor.value;
  if (el.drawWidth && el.playerDrawWidth) el.drawWidth.value = el.playerDrawWidth.value;
}

function setModeToggleLabel(active) {
  if (!el.playerDrawModeToggle) return;
  el.playerDrawModeToggle.textContent = active ? '✏️ Dibujando (tocá para pausar)' : '🖐️ Pausado (tocá para dibujar)';
  el.playerDrawModeToggle.classList.toggle('active', active);
}

export function openPlayerDrawTool() {
  if (!el.playerDrawTool) return;
  _isOpen = true;
  _isMinimized = false;
  el.playerDrawTool.classList.remove('hidden', 'minimized');
  requestAnimationFrame(() => el.playerDrawTool.classList.add('open'));
  syncColorWidthFromInputs();
  _wasDrawing = true;
  setBoardMode('draw');
  setModeToggleLabel(true);
  notifyPlayerToolOpened('dibujar');
}

export function closePlayerDrawTool() {
  if (!el.playerDrawTool) return;
  _isOpen = false;
  _isMinimized = false;
  _wasDrawing = false;
  el.playerDrawTool.classList.remove('open');
  setTimeout(() => { if (!_isOpen) el.playerDrawTool.classList.add('hidden'); }, 220);
  notifyPlayerToolClosed('dibujar');
  if (Store.mode === 'move') return;
  setBoardMode('move');
}

// Minimizar: la ventana se reduce a un ícono circular flotante en
// la columna de herramientas minimizadas del lado izquierdo (ver
// playerWindowDock.js). El modo dibujo/formas activo se mantiene —
// minimizar no interrumpe lo que se está haciendo, solo oculta el
// panel de controles.
export function minimizePlayerDrawTool() {
  if (!el.playerDrawTool || !_isOpen) return;
  _isMinimized = true;
  el.playerDrawTool.classList.add('minimized');
  updatePlayerWindowDock();
}

export function restorePlayerDrawTool() {
  if (!el.playerDrawTool || !_isOpen) return;
  _isMinimized = false;
  el.playerDrawTool.classList.remove('minimized');
  updatePlayerWindowDock();
}

export function togglePlayerDrawTool() {
  if (_isOpen) closePlayerDrawTool();
  else openPlayerDrawTool();
}

export function isPlayerDrawToolOpen() {
  return _isOpen;
}

function undoMyLine() {
  for (let i = Store.drawnLines.length - 1; i >= 0; i--) {
    if (Store.drawnLines[i].owner === Store.myClientId) {
      Store.drawnLines.splice(i, 1);
      renderDrawings();
      netSendDraw();
      return;
    }
  }
}

function clearMyLines() {
  const beforeLines = Store.drawnLines.length;
  const beforeShapes = Store.shapes.length;
  Store.drawnLines = Store.drawnLines.filter(l => l.owner !== Store.myClientId);
  Store.shapes = Store.shapes.filter(s => s.owner !== Store.myClientId);
  if (Store.selectedShapeId && !Store.shapes.find(s => s.id === Store.selectedShapeId)) {
    Store.selectedShapeId = null;
  }
  if (Store.drawnLines.length !== beforeLines) { renderDrawings(); netSendDraw(); }
  if (Store.shapes.length !== beforeShapes) { renderShapes(); netSendShapes(); }
}

export function initPlayerDrawTool() {
  if (!el.playerDrawTool) return;

  // Registro en la columna genérica de herramientas minimizadas del
  // jugador (ver playerWindowDock.js) — arquitectura modular: nuevas
  // herramientas del menú de jugador se suman ahí sin tocar este
  // sistema de ventanas.
  registerPlayerTool('dibujar', {
    icon: '✏️',
    label: 'Dibujo',
    isOpen: () => _isOpen,
    isMinimized: () => _isMinimized,
    restore: restorePlayerDrawTool,
  });

  if (el.playerDrawToolClose) {
    el.playerDrawToolClose.addEventListener('click', closePlayerDrawTool);
  }
  if (el.playerDrawToolMinimize) {
    el.playerDrawToolMinimize.addEventListener('click', minimizePlayerDrawTool);
  }

  if (el.playerDrawModeToggle) {
    el.playerDrawModeToggle.addEventListener('click', function () {
      _wasDrawing = !_wasDrawing;
      setBoardMode(_wasDrawing ? 'draw' : 'move');
      setModeToggleLabel(_wasDrawing);
    });
  }

  // Herramientas de forma del jugador: mismos 5 botones que tiene el
  // GM en su panel (ver initShapeControls en shapes.js), cambian el
  // modo del tablero y quedan reflejados con "active" automáticamente
  // (updateToolButtonStates en viewport.js conoce estos mismos ids).
  const shapeToolPairs = [
    [el.playerShapeToolFreehand, 'draw'],
    [el.playerShapeToolCircle, 'shape-circle'],
    [el.playerShapeToolSquare, 'shape-square'],
    [el.playerShapeToolRectangle, 'shape-rectangle'],
    [el.playerShapeToolTriangle, 'shape-triangle'],
  ];
  shapeToolPairs.forEach(([btn, mode]) => {
    if (!btn) return;
    btn.addEventListener('click', function () {
      _wasDrawing = true;
      setBoardMode(mode);
      setModeToggleLabel(true);
    });
  });

  if (el.playerDrawColor) {
    el.playerDrawColor.addEventListener('input', syncColorWidthFromInputs);
  }
  if (el.playerDrawWidth) {
    el.playerDrawWidth.addEventListener('input', syncColorWidthFromInputs);
  }

  if (el.playerDrawUndo) {
    el.playerDrawUndo.addEventListener('click', undoMyLine);
  }
  if (el.playerDrawClear) {
    el.playerDrawClear.addEventListener('click', clearMyLines);
  }

  initDragToMove();

  // No propagar clicks dentro del panel hacia el backdrop del menú lateral
  el.playerDrawTool.addEventListener('click', e => e.stopPropagation());
}

// Permite reposicionar la ventana flotante arrastrándola desde su
// encabezado, por si tapa algo importante del tablero en pantallas
// chicas (requisito: "poder moverse si fuese necesario").
function initDragToMove() {
  const header = el.playerDrawToolHeader;
  const panel = el.playerDrawTool;
  if (!header || !panel) return;
  let dragging = false, startX = 0, startY = 0, originX = 0, originY = 0;

  header.addEventListener('pointerdown', function (e) {
    if (e.target.closest('button')) return;
    dragging = true;
    startX = e.clientX; startY = e.clientY;
    const rect = panel.getBoundingClientRect();
    originX = rect.left; originY = rect.top;
    panel.classList.add('dragging');
    try { header.setPointerCapture(e.pointerId); } catch (err) { /* ignore */ }
  });
  header.addEventListener('pointermove', function (e) {
    if (!dragging) return;
    const nx = originX + (e.clientX - startX);
    const ny = originY + (e.clientY - startY);
    panel.style.left = Math.max(4, nx) + 'px';
    panel.style.top = Math.max(4, ny) + 'px';
    panel.style.right = 'auto';
    panel.style.bottom = 'auto';
  });
  function stopDrag() {
    dragging = false;
    panel.classList.remove('dragging');
  }
  header.addEventListener('pointerup', stopDrag);
  header.addEventListener('pointercancel', stopDrag);
}

// Llamado desde updatePlayerMenu() en cada cambio de rol: si el
// jugador deja de serlo (o se desconecta), el panel se cierra y el
// modo dibujo se libera para no dejar el tablero en un estado raro.
export function updatePlayerDrawTool() {
  if (!el.playerDrawTool) return;
  if (Store.myRole !== 'player') {
    closePlayerDrawTool();
    el.playerDrawTool.classList.add('hidden');
  }
}
