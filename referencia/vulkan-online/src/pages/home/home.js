// ============================================================
// home.js — Landing (index.html): elegir crear una sala como GM o
// unirse a una como jugador. Sin cuentas: solo se pide un nombre.
//
// Esta página nunca abre WebSocket por sí misma — solo guarda la
// elección en sessionStorage ('vulkanEntry', un solo uso) y navega a
// loading.html, una pantalla de transición puramente visual que a su
// vez pasa a board.html, quien de verdad se conecta a la sala (ver
// board.js). Si el servidor rechaza la conexión (nombre repetido,
// sala inexistente...) el error se muestra allá, con un enlace de
// vuelta aquí.
// ============================================================

import { el, cacheDom } from '../../core/dom.js';
import { ROUTES } from '../../config/constants.js';
import { initBackgroundCarousel } from './backgroundCarousel.js';
import { goViaLoading } from '../../utils/pageTransition.js';

function setStatus(text, isError) {
  const stat = el.landingStatus;
  if (!stat) return;
  stat.textContent = text || '';
  stat.className = 'landing-status' + (isError ? ' err' : text ? ' ok' : '');
}

function goToLoading(entry) {
  try { sessionStorage.setItem('vulkanEntry', JSON.stringify(entry)); } catch (e) { /* ignore */ }
  const url = entry.mode === 'join'
    ? `${ROUTES.loading}?room=${encodeURIComponent(entry.roomId)}`
    : ROUTES.loading;
  location.href = url;
}

// Alterna qué formulario se ve (GM o jugador) según el switch. Solo
// uno de los dos está visible a la vez — el flip del switch es
// decorativo, esto es lo que de verdad cambia el formulario.
function initModeSwitch() {
  if (!el.landingModeGm || !el.landingModePlayer) return;

  function applyMode() {
    const isGm = el.landingModeGm.checked;
    if (el.landingCardGm) el.landingCardGm.hidden = !isGm;
    if (el.landingCardPlayer) el.landingCardPlayer.hidden = isGm;
    setStatus('');
    const toFocus = isGm ? el.landingGmName : el.landingJoinName;
    if (toFocus) toFocus.focus({ preventScroll: true });
  }

  el.landingModeGm.addEventListener('change', applyMode);
  el.landingModePlayer.addEventListener('change', applyMode);
}

export function initHome() {
  cacheDom();
  initBackgroundCarousel(el.homeScreen);
  initModeSwitch();

  // Si se abrió un enlace compartido (?room=XXXXX), precarga el código
  // en el formulario de unirse.
  const params = new URLSearchParams(location.search);
  const prefillRoom = params.get('room');
  if (prefillRoom && el.landingJoinCode) el.landingJoinCode.value = prefillRoom.toUpperCase();
  if (prefillRoom && el.landingModePlayer) {
    el.landingModePlayer.checked = true;
    el.landingModePlayer.dispatchEvent(new Event('change'));
  }

  el.landingCreateBtn.addEventListener('click', function () {
    const name = el.landingGmName.value.trim();
    if (!name) { setStatus('Ingresa tu nombre como GM.', true); return; }
    goToLoading({ mode: 'create', name });
  });

  el.landingJoinBtn.addEventListener('click', function () {
    const name = el.landingJoinName.value.trim();
    const code = el.landingJoinCode.value.trim().toUpperCase();
    if (!code) { setStatus('Ingresa el código de la sala.', true); return; }
    if (!name) { setStatus('Ingresa tu nombre.', true); return; }
    goToLoading({ mode: 'join', roomId: code, name });
  });

  if (el.landingCharacterBtn) {
    el.landingCharacterBtn.addEventListener('click', function (e) {
      e.preventDefault();
      goViaLoading(ROUTES.character);
    });
  }

  ['landingGmName', 'landingJoinName', 'landingJoinCode'].forEach(id => {
    if (!el[id]) return;
    el[id].addEventListener('keydown', function (e) {
      if (e.key !== 'Enter') return;
      if (id === 'landingGmName') el.landingCreateBtn.click();
      else el.landingJoinBtn.click();
    });
  });
}
