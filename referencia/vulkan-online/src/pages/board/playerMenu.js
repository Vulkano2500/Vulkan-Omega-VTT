// ============================================================
// playerMenu.js — Menú lateral plegable para vista de jugador
//
// Menú contextual que se abre debajo del header en la vista
// de jugador, permitiendo acceso rápido a:
// - Agregar fichas NPC
// - Abrir ficha de personaje
// - Dados (misma ventana flotante que usa el GM — antes vivía en la
//   barra de personaje, se movió acá para despejarla)
// - Herramienta de dibujo (panel propio, ver playerDrawTool.js)
// - Exportar partida (con estado de mesa + cambios sesión)
// - Importar partida (restaura el propio personaje exportado antes)
//
// El menú es completamente modular y extensible: nuevas
// herramientas se pueden agregar sin tocar la arquitectura
// principal. Utiliza animaciones fluidas CSS y es totalmente
// responsivo (móvil y escritorio).
// ============================================================

import { Store } from '../../core/state.js';
import { el } from '../../core/dom.js';
import { openTokenCreateModal } from './tokenCreateModal.js';
import { showCharacterSheet } from './characterSheet.js';
import { exportPlayerGameState, importPlayerGameState } from './playerGameExport.js';
import { togglePlayerDrawTool, updatePlayerDrawTool } from './playerDrawTool.js';
import { openGmWindow, closeGmWindow, isGmWindowOpen } from './gmWindows.js';
import { netSendAddToken, netSendUpdateToken } from '../../services/network.js';

let _renderTokens = null;
let _isOpen = false;

// ============================================================
// Utilidades internas
// ============================================================

function getMyToken() {
  return Store.tokens.find(t => t.owner === Store.myClientId) || null;
}

function closeMenu() {
  _isOpen = false;
  if (el.playerMenu) {
    el.playerMenu.classList.remove('open');
  }
  if (el.playerMenuBackdrop) {
    el.playerMenuBackdrop.classList.remove('visible');
  }
  if (el.playerMenuToggle) {
    el.playerMenuToggle.classList.remove('active');
  }
}

function openMenu() {
  _isOpen = true;
  if (el.playerMenu) {
    el.playerMenu.classList.add('open');
  }
  if (el.playerMenuBackdrop) {
    el.playerMenuBackdrop.classList.add('visible');
  }
  if (el.playerMenuToggle) {
    el.playerMenuToggle.classList.add('active');
  }
}

function toggleMenu() {
  if (_isOpen) {
    closeMenu();
  } else {
    openMenu();
  }
}

// ============================================================
// Acciones del menú (handlers)
// ============================================================

function handleAddNPC() {
  closeMenu();
  // openTokenCreateModal() resetea el formulario (tipo "Personaje" por
  // defecto) al abrir, así que el tipo se fuerza a NPC DESPUÉS de
  // abrir, no antes.
  openTokenCreateModal();
  if (el.tcTypePick) {
    const npcBtn = el.tcTypePick.querySelector('[data-type="npc"]');
    if (npcBtn) npcBtn.click();
  }
}

function handleOpenCharacterSheet() {
  closeMenu();
  const t = getMyToken();
  if (!t) {
    alert('No tienes un personaje en el tablero. Importa tu ficha primero.');
    return;
  }
  // Abrir la ficha de personaje en el panel inferior de la vista actual
  showCharacterSheet(t.id);
  // El panel se abre automáticamente con toda la información sincronizada del personaje
}

function handleDrawingTool() {
  closeMenu();
  togglePlayerDrawTool();
}

// El botón "Dados" del menú abre la MISMA ventana flotante "Dados"
// que usa el GM (ver gmWindows.js) — antes vivía como ícono
// permanente en la barra de personaje; se movió acá para dejar esa
// barra más despejada. Como el menú se cierra al elegir la opción,
// no necesita un estado "activo" visual propio: solo alterna abierto/
// cerrado igual que hacía el botón anterior.
function handleDiceTool() {
  closeMenu();
  if (isGmWindowOpen('dados')) closeGmWindow('dados');
  else openGmWindow('dados');
}

function handleExportGameState() {
  closeMenu();
  exportPlayerGameState();
}

function handleImportGameState() {
  closeMenu();
  if (el.playerMenuImportInput) el.playerMenuImportInput.click();
}

// Crea o actualiza la ficha propia del jugador a partir de los datos
// restaurados de una partida exportada (mismo destino que el import
// de character.html en playerBar.js, para no duplicar dos fichas).
function applyImportedCharacter(character) {
  let t = getMyToken();
  if (!t) {
    const rect = el.viewport.getBoundingClientRect();
    const center = window.__vulkanViewport
      ? window.__vulkanViewport.screenToWorld(rect.left + rect.width / 2, rect.top + rect.height / 2)
      : { x: Store.worldW / 2, y: Store.worldH / 2 };
    t = {
      id: 't' + (Store.tokenIdSeq++),
      name: character.name || 'Personaje',
      type: 'pc',
      color: '#3EEDE7',
      x: center.x - Store.gridPx / 2,
      y: center.y - Store.gridPx / 2,
      size: Store.gridPx,
      image: character.image || null,
      hpCurrent: character.hpCurrent,
      hpMax: character.hpMax,
      classKey: character.classKey || null,
      sheet: character.sheet || null,
      owner: Store.myClientId,
    };
    Store.tokens.push(t);
    netSendAddToken(t);
  } else {
    if (character.name) t.name = character.name;
    if (character.image) t.image = character.image;
    if (character.hpCurrent !== null) t.hpCurrent = character.hpCurrent;
    if (character.hpMax !== null) t.hpMax = character.hpMax;
    t.classKey = character.classKey || null;
    if (character.sheet) t.sheet = character.sheet;
    netSendUpdateToken(t.id, {
      name: t.name, image: t.image, hpCurrent: t.hpCurrent, hpMax: t.hpMax,
      classKey: t.classKey, sheet: t.sheet,
    });
  }
  if (_renderTokens) _renderTokens();
}

// ============================================================
// Inicialización e integración
// ============================================================

export function initPlayerMenu(renderTokensFn) {
  _renderTokens = renderTokensFn;

  if (!el.playerMenuToggle) return;

  // Toggle del menú (abierto/cerrado)
  el.playerMenuToggle.addEventListener('click', function (e) {
    e.stopPropagation();
    toggleMenu();
  });

  // Backdrop para cerrar menú en móvil (click fuera)
  if (el.playerMenuBackdrop) {
    el.playerMenuBackdrop.addEventListener('click', function () {
      closeMenu();
    });
  }

  // Cerrar menú al hacer click en una opción (excepto en opciones que abren diálogos)
  const menuItems = document.querySelectorAll('.player-menu-item');
  menuItems.forEach(item => {
    item.addEventListener('click', function (e) {
      // El cierre se maneja en cada handler, no aquí
    });
  });

  // Handlers de opciones del menú
  const addNpcBtn = document.getElementById('playerMenuAddNpc');
  const openCharacterBtn = document.getElementById('playerMenuOpenCharacter');
  const diceBtn = document.getElementById('playerMenuDice');
  const drawingToolBtn = document.getElementById('playerMenuDrawing');
  const exportGameBtn = document.getElementById('playerMenuExport');
  const importGameBtn = document.getElementById('playerMenuImport');

  if (addNpcBtn) addNpcBtn.addEventListener('click', handleAddNPC);
  if (openCharacterBtn) openCharacterBtn.addEventListener('click', handleOpenCharacterSheet);
  if (diceBtn) diceBtn.addEventListener('click', handleDiceTool);
  if (drawingToolBtn) drawingToolBtn.addEventListener('click', handleDrawingTool);
  if (exportGameBtn) exportGameBtn.addEventListener('click', handleExportGameState);
  if (importGameBtn) importGameBtn.addEventListener('click', handleImportGameState);

  if (el.playerMenuImportInput) {
    el.playerMenuImportInput.addEventListener('change', function (e) {
      const file = e.target.files[0];
      if (!file) return;
      const reader = new FileReader();
      reader.onload = function (ev) {
        const result = importPlayerGameState(ev.target.result);
        if (!result.success) {
          alert(result.message);
        } else {
          applyImportedCharacter(result.character);
        }
        el.playerMenuImportInput.value = '';
      };
      reader.readAsText(file);
    });
  }

  // Cerrar menú al hacer click en el menú mismo (propagación)
  if (el.playerMenu) {
    el.playerMenu.addEventListener('click', function (e) {
      e.stopPropagation();
    });
  }

  // Cerrar menú al presionar ESC
  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape' && _isOpen) {
      closeMenu();
    }
  });
}

export function updatePlayerMenu() {
  if (!el.playerMenuToggle) return;
  if (Store.myRole !== 'player') {
    if (el.playerMenuToggle) el.playerMenuToggle.classList.add('hidden');
    if (el.playerMenu) el.playerMenu.classList.add('hidden');
    closeMenu();
    updatePlayerDrawTool();
    return;
  }
  if (el.playerMenuToggle) el.playerMenuToggle.classList.remove('hidden');
  if (el.playerMenu) el.playerMenu.classList.remove('hidden');

  // Deshabilitar "Abrir ficha de personaje" si no hay token del jugador
  const openCharacterBtn = document.getElementById('playerMenuOpenCharacter');
  const myToken = getMyToken();
  if (openCharacterBtn) {
    openCharacterBtn.classList.toggle('disabled', !myToken);
    openCharacterBtn.disabled = !myToken;
    const title = myToken
      ? 'Ver la ficha completa de tu personaje'
      : 'Importa un personaje primero';
    openCharacterBtn.title = title;
  }
}

// Funciones públicas para integración externa
export function isPlayerMenuOpen() {
  return _isOpen;
}

export function closePlayerMenu() {
  closeMenu();
}

export function openPlayerMenu() {
  openMenu();
}
