// ============================================================
// gmMenu.js — Menú principal del GM (esquina superior derecha)
//
// Punto central desde el cual el GM abre cualquier herramienta del
// tablero (ver gmWindows.js). Reutiliza el mismo lenguaje visual y
// las mismas clases CSS que el menú de jugador (playerMenu.css /
// playerMenu.js) para unificar la experiencia entre ambas vistas;
// solo cambian los ids y las acciones de cada opción.
//
// "Exportar mapa"/"Importar mapa" son acciones inmediatas (como
// "Exportar partida"/"Importar partida" en el menú de jugador): no
// abren una ventana propia, disparan directamente el botón/input
// real de importExport.js.
// ============================================================

import { Store } from '../../core/state.js';
import { el } from '../../core/dom.js';
import { openGmWindow, closeAllGmWindows } from './gmWindows.js';

let _isOpen = false;

function closeMenu() {
  _isOpen = false;
  if (el.gmMenu) el.gmMenu.classList.remove('open');
  if (el.gmMenuBackdrop) el.gmMenuBackdrop.classList.remove('visible');
  if (el.gmMenuToggle) el.gmMenuToggle.classList.remove('active');
}

function openMenu() {
  _isOpen = true;
  if (el.gmMenu) el.gmMenu.classList.add('open');
  if (el.gmMenuBackdrop) el.gmMenuBackdrop.classList.add('visible');
  if (el.gmMenuToggle) el.gmMenuToggle.classList.add('active');
}

function toggleMenu() { if (_isOpen) closeMenu(); else openMenu(); }

function bindMenuItem(id, handler) {
  const btn = document.getElementById(id);
  if (btn) btn.addEventListener('click', handler);
}

export function initGmMenu() {
  if (!el.gmMenuToggle) return;

  el.gmMenuToggle.addEventListener('click', function (e) {
    e.stopPropagation();
    toggleMenu();
  });

  if (el.gmMenuBackdrop) {
    el.gmMenuBackdrop.addEventListener('click', closeMenu);
  }
  if (el.gmMenu) {
    // No propagar clicks dentro del menú hacia el backdrop.
    el.gmMenu.addEventListener('click', e => e.stopPropagation());
  }
  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape' && _isOpen) closeMenu();
  });

  bindMenuItem('gmMenuMapa', () => { closeMenu(); openGmWindow('mapa'); });
  bindMenuItem('gmMenuDados', () => { closeMenu(); openGmWindow('dados'); });
  bindMenuItem('gmMenuDibujar', () => { closeMenu(); openGmWindow('dibujar'); });
  bindMenuItem('gmMenuFichas', () => { closeMenu(); openGmWindow('fichas'); });
  bindMenuItem('gmMenuObjetos', () => { closeMenu(); openGmWindow('objetos'); });
  bindMenuItem('gmMenuNiebla', () => { closeMenu(); openGmWindow('niebla'); });
  bindMenuItem('gmMenuMusica', () => { closeMenu(); openGmWindow('musica'); });
  bindMenuItem('gmMenuPantalla', () => { closeMenu(); openGmWindow('pantalla'); });
  bindMenuItem('gmMenuExport', () => { closeMenu(); if (el.exportBtn) el.exportBtn.click(); });
  bindMenuItem('gmMenuImport', () => { closeMenu(); if (el.importInput) el.importInput.click(); });
}

// Llamado desde applyRoleUI() (network.js) en cada cambio de rol: el
// menú y sus ventanas solo existen para el GM.
export function updateGmMenu() {
  if (!el.gmMenuToggle) return;
  const isGm = Store.myRole === 'gm';
  el.gmMenuToggle.classList.toggle('hidden', !isGm);
  if (el.gmMenu) el.gmMenu.classList.toggle('hidden', !isGm);
  if (!isGm) {
    closeMenu();
    closeAllGmWindows();
  }
}

export function isGmMenuOpen() { return _isOpen; }
export function closeGmMenu() { closeMenu(); }
