// ============================================================
// board.js — Punto de entrada de la mesa interactiva.
//
// Sin cuentas: quien llega aquí ya eligió en el landing (index.html)
// si crea una sala como GM o se une como jugador, y con qué nombre.
// Esos datos viajan en sessionStorage bajo 'vulkanEntry' (un solo uso,
// ver home.js) porque incluyen el nombre elegido, que no tiene sentido
// exponer en la URL. Si no están (por ejemplo, el móvil descartó esta
// pestaña en segundo plano y la recargó desde cero), se recurre a
// 'vulkanRoom', la copia duradera que network.js mantiene al día en
// cada conexión — así se puede recuperar solo, sin volver al landing.
// ============================================================

import { Store } from '../../core/state.js';
import { el, cacheDom } from '../../core/dom.js';
import { connectAndSend, initNetworkUI, setNetStatusHandler, getClientSecret } from '../../services/network.js';
import { initViewport } from './viewport.js';
import { setWorldSize, applyTransform, initMapControls } from './map.js';
import { initDrawControls } from './draw.js';
import { initShapeControls, renderShapes } from './shapes.js';
import { initFogControls, renderFog } from './fog.js';
import { initMusicControls } from './music.js';
import { initScreenControls } from './screen.js';
import { initTokenControls, renderTokens } from './tokens.js';
import { initObjectControls, renderObjects } from './objects.js';
import { initDiceControls } from '../../components/dice/dice.js';
import { initImportExport } from './importExport.js';
import { initPlayerBar } from './playerBar.js';
import { initPlayerMenu, updatePlayerMenu } from './playerMenu.js';
import { initPlayerDrawTool } from './playerDrawTool.js';
import { initCharacterSheet, setCharacterSheetRefreshHook } from './characterSheet.js';
import { initRoomInfo, updateRoomInfo } from './roomInfo.js';
import { initGmWindows } from './gmWindows.js';
import { initGmMenu, updateGmMenu } from './gmMenu.js';
import { ROUTES } from '../../config/constants.js';

// Hacer updateRoomInfo disponible globalmente para que network.js pueda llamarlo
window.__updateRoomInfo = updateRoomInfo;
// Hacer updatePlayerMenu disponible globalmente para que network.js pueda llamarlo
window.__updatePlayerMenu = updatePlayerMenu;
// Hacer updateGmMenu disponible globalmente para que network.js pueda llamarlo
window.__updateGmMenu = updateGmMenu;

function setBoardStatus(text, isError) {
  const stat = el.boardStatus;
  if (!stat) return;
  stat.classList.toggle('hidden', !text);
  stat.textContent = text || '';
  stat.className = 'landing-status' + (isError ? ' err' : ' ok') + (text ? '' : ' hidden');
  if (el.boardStatusHome) el.boardStatusHome.classList.toggle('hidden', !isError);
}

export function initBoard() {
  cacheDom();

  initViewport();
  initMapControls();
  initDrawControls();
  initShapeControls();
  initFogControls();
  initMusicControls();
  initScreenControls();
  initTokenControls();
  initObjectControls();
  initDiceControls();
  initImportExport();
  initPlayerBar(renderTokens);
  initPlayerMenu(renderTokens);
  initPlayerDrawTool();
  initCharacterSheet();
  setCharacterSheetRefreshHook(renderTokens);
  initRoomInfo();
  initGmWindows();
  initGmMenu();
  initNetworkUI();
  setNetStatusHandler(setBoardStatus);

  // Estado inicial del lienzo.
  setWorldSize(Store.worldW, Store.worldH);
  el.mapWidthInput.value = Store.worldW;
  el.mapHeightInput.value = Store.worldH;
  applyTransform();
  renderTokens();
  renderObjects();
  renderShapes();
  renderFog();
  setTimeout(() => window.dispatchEvent(new Event('resize')), 50);

  let entry = null;
  try { entry = JSON.parse(sessionStorage.getItem('vulkanEntry') || 'null'); } catch (e) { /* ignore */ }
  try { sessionStorage.removeItem('vulkanEntry'); } catch (e) { /* ignore */ }

  const params = new URLSearchParams(location.search);
  const roomId = params.get('room');

  if (!entry) {
    try {
      const durable = JSON.parse(sessionStorage.getItem('vulkanRoom') || 'null');
      if (durable && durable.name && (!roomId || durable.roomId === roomId)) {
        entry = { mode: 'join', roomId: durable.roomId, name: durable.name };
      }
    } catch (e) { /* ignore */ }
  }

  if (!entry) {
    location.href = ROUTES.home + (roomId ? ('?room=' + encodeURIComponent(roomId)) : '');
    return;
  }

  setBoardStatus('Conectando a la sala...', false);
  const clientSecret = getClientSecret();
  if (entry.mode === 'create') {
    connectAndSend({ type: 'create_room', name: entry.name, clientSecret });
  } else {
    connectAndSend({ type: 'join_room', roomId: entry.roomId, name: entry.name, clientSecret });
  }
}
