// ============================================================
// gmWindows.js — Gestor de ventanas flotantes del GM
//
// Sustituye a los antiguos paneles laterales plegables: cada
// herramienta del GM (Mapa, Dados, Dibujar, Fichas, Objetos) vive
// en su propia ventana flotante, independiente de las demás:
//   - se abre solo la ventana seleccionada desde el menú (gmMenu.js);
//   - no modifica el tamaño del tablero, se superpone sobre él;
//   - se puede mover arrastrando su cabecera;
//   - se puede minimizar (se convierte en un botón circular en una
//     columna vertical a la derecha del tablero, en el orden en que
//     se minimizó) o cerrar (desaparece del todo, se puede reabrir
//     desde el menú) de forma independiente del resto.
//
// La ventana "dados" es compartida con la vista de jugador: el botón
// "🎲 Dados" de la barra de personaje (ver playerBar.js) abre esta
// misma ventana en vez de un panel propio, para unificar la
// experiencia entre el GM y los jugadores (requisito del rediseño).
//
// Arquitectura pensada para crecer: agregar una herramienta nueva es
// agregar su markup (id "win<Clave>") + una entrada en WINDOW_KEYS,
// sin tocar el resto de este archivo.
// ============================================================

import { el } from '../../core/dom.js';

const WINDOW_KEYS = ['mapa', 'dados', 'dibujar', 'fichas', 'objetos', 'niebla', 'musica', 'pantalla'];

const ICONS = {
  mapa: '🗺️',
  dados: '🎲',
  dibujar: '✏️',
  fichas: '🧑',
  objetos: '📦',
  niebla: '🌫️',
  musica: '🎵',
  pantalla: '🖼️',
};

const LABELS = {
  mapa: 'Mapa',
  dados: 'Dados',
  dibujar: 'Dibujar',
  fichas: 'Fichas',
  objetos: 'Objetos',
  niebla: 'Niebla',
  musica: 'Música',
  pantalla: 'Pantalla',
};

// Estado por ventana: { open, minimized, cascaded }
const state = {};
WINDOW_KEYS.forEach(k => { state[k] = { open: false, minimized: false, cascaded: false }; });

// Orden de apertura de las ventanas: al minimizarse, los íconos de
// la columna de la derecha respetan este orden (la primera que se
// abrió aparece primera), sin importar en qué orden se minimizaron
// después. Cerrar una ventana la saca de esta lista; si se vuelve a
// abrir más tarde, entra de nuevo al final, como una apertura nueva.
let openOrder = [];

// Rango de z-index reservado para las ventanas del GM: por debajo de
// los modales existentes del proyecto (tokenCreateModal, etc. usan
// 60-71) y del menú del GM/dock/widget de sala, para que un modal o
// el menú nunca queden tapados detrás de una ventana flotante.
const Z_BASE = 30;
const Z_MAX = 45;
let zCounter = Z_BASE;
let cascadeIndex = 0;

function capitalize(s) { return s.charAt(0).toUpperCase() + s.slice(1); }
function winElOf(key) { return document.getElementById('win' + capitalize(key)); }
function headerElOf(key) { return document.getElementById('win' + capitalize(key) + 'Header'); }

function bringToFront(key) {
  const w = winElOf(key);
  if (!w) return;
  zCounter += 1;
  if (zCounter > Z_MAX) zCounter = Z_BASE + 1;
  w.style.zIndex = String(zCounter);
}

function ensurePositioned(key) {
  const w = winElOf(key);
  if (!w || state[key].cascaded) return;
  // Ventanas nuevas se ubican en cascada (offset creciente) para que
  // no queden todas exactamente superpuestas al abrir varias a la vez;
  // moverlas luego (drag) es libre.
  const offset = (cascadeIndex % 6) * 26;
  cascadeIndex += 1;
  w.style.top = `calc(var(--header-height, 56px) + 14px + ${offset}px)`;
  w.style.right = `${14 + offset}px`;
  state[key].cascaded = true;
}

function updateDock() {
  const dock = el.gmWindowDock;
  if (!dock) return;
  dock.innerHTML = '';
  openOrder.forEach(key => {
    if (state[key] && state[key].open && state[key].minimized) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'gm-window-min-btn';
      btn.title = `Restaurar: ${LABELS[key]}`;
      btn.setAttribute('aria-label', `Restaurar ventana ${LABELS[key]}`);
      btn.textContent = ICONS[key] || '🔧';
      btn.addEventListener('click', () => restoreGmWindow(key));
      dock.appendChild(btn);
    }
  });
}

export function openGmWindow(key) {
  const w = winElOf(key);
  if (!w || !state[key]) return;
  ensurePositioned(key);
  w.classList.remove('hidden', 'minimized');
  requestAnimationFrame(() => w.classList.add('open'));
  state[key].open = true;
  state[key].minimized = false;
  if (!openOrder.includes(key)) openOrder.push(key);
  bringToFront(key);
  updateDock();
}

export function closeGmWindow(key) {
  const w = winElOf(key);
  if (!w || !state[key]) return;
  w.classList.remove('open', 'minimized');
  state[key].open = false;
  state[key].minimized = false;
  openOrder = openOrder.filter(k => k !== key);
  setTimeout(() => { if (!state[key].open) w.classList.add('hidden'); }, 200);
  updateDock();
}

export function minimizeGmWindow(key) {
  const w = winElOf(key);
  if (!w || !state[key] || !state[key].open) return;
  state[key].minimized = true;
  w.classList.add('minimized');
  updateDock();
}

export function restoreGmWindow(key) {
  if (!state[key]) return;
  if (!state[key].open) { openGmWindow(key); return; }
  const w = winElOf(key);
  state[key].minimized = false;
  if (w) w.classList.remove('minimized');
  bringToFront(key);
  updateDock();
}

export function toggleGmWindow(key) {
  if (!state[key]) return;
  if (state[key].open && !state[key].minimized) closeGmWindow(key);
  else restoreGmWindow(key);
}

export function isGmWindowOpen(key) {
  return !!(state[key] && state[key].open && !state[key].minimized);
}

// Cierra todas las ventanas del GM (usado al cambiar de rol, por
// ejemplo si el cliente deja de ser GM al reconectar).
export function closeAllGmWindows() {
  WINDOW_KEYS.forEach(closeGmWindow);
}

// ---------- Arrastrar ventanas por su cabecera ----------
function initDragForWindow(key) {
  const header = headerElOf(key);
  const panel = winElOf(key);
  if (!header || !panel) return;
  let dragging = false, startX = 0, startY = 0, originX = 0, originY = 0;

  header.addEventListener('pointerdown', function (e) {
    if (e.target.closest('button')) return;
    dragging = true;
    bringToFront(key);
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
  function stopDrag() { dragging = false; panel.classList.remove('dragging'); }
  header.addEventListener('pointerup', stopDrag);
  header.addEventListener('pointercancel', stopDrag);
}

// ---------- Botones de cabecera (minimizar / cerrar) ----------
function initHeaderButtons(key) {
  const w = winElOf(key);
  if (!w) return;
  w.addEventListener('click', function (e) {
    const btn = e.target.closest('.gm-window-btn');
    if (!btn) return;
    const action = btn.dataset.action;
    if (action === 'minimize') minimizeGmWindow(key);
    else if (action === 'close') closeGmWindow(key);
  });
  // Traer al frente al interactuar con el cuerpo de la ventana, no
  // solo al arrastrar la cabecera.
  w.addEventListener('pointerdown', () => bringToFront(key));
}

export function initGmWindows() {
  WINDOW_KEYS.forEach(key => {
    initHeaderButtons(key);
    initDragForWindow(key);
  });
  updateDock();
}
