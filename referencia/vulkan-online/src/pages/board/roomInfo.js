// ============================================================
// roomInfo.js — Widget de información de sala
//
// Muestra el GM, lista de jugadores conectados y estado de la sala
// en la esquina superior izquierda del tablero.
// ============================================================

import { Store } from '../../core/state.js';
import { el } from '../../core/dom.js';
import { ROUTES } from '../../config/constants.js';
import { leaveRoom } from '../../services/network.js';

function getJoinLink() {
  if (!Store.currentRoomCode) return '';
  return location.origin + ROUTES.home + '?room=' + Store.currentRoomCode;
}

function copyToClipboard(text, btn, doneLabel) {
  const original = btn ? btn.textContent : null;
  const done = () => {
    if (!btn) return;
    btn.textContent = doneLabel;
    setTimeout(() => { btn.textContent = original; }, 1800);
  };
  if (navigator.clipboard && navigator.clipboard.writeText) {
    navigator.clipboard.writeText(text).then(done).catch(() => prompt('Copia el texto:', text));
  } else {
    prompt('Copia el texto:', text);
  }
}

export function initRoomInfo() {
  if (!el.roomInfoToggle) return;

  // Toggle para minimizar/expandir el widget
  el.roomInfoToggle.addEventListener('click', function () {
    const isHidden = el.roomInfoWidget.classList.toggle('collapsed');
    el.roomInfoToggle.textContent = isHidden ? '+' : '−';
  });

  // Botón para copiar solo el código de sala
  if (el.roomInfoCopyCode) {
    el.roomInfoCopyCode.addEventListener('click', function () {
      if (!Store.currentRoomCode) return;
      copyToClipboard(Store.currentRoomCode, el.roomInfoCopyCode, '✅');
    });
  }

  // Botón para compartir el enlace de invitación completo
  if (el.mpCopyLink) {
    el.mpCopyLink.addEventListener('click', function () {
      const link = getJoinLink();
      if (!link) return;
      copyToClipboard(link, el.mpCopyLink, '✅ Enlace copiado');
    });
  }

  // Botón para salir de la sala
  if (el.roomInfoLeaveBtn) {
    el.roomInfoLeaveBtn.addEventListener('click', function () {
      if (confirm('¿Seguro que quieres salir de la sala?')) {
        leaveRoom();
      }
    });
  }

  updateRoomInfo();
}

export function updateRoomInfo() {
  if (!el.roomInfoWidget) return;

  // GM
  const gmClient = Store.playersInRoom.find(p => p.role === 'gm');
  if (el.roomInfoGmName) {
    el.roomInfoGmName.textContent = gmClient ? gmClient.name : 'Desconocido';
  }

  // Lista de jugadores
  if (el.roomInfoPlayersList) {
    el.roomInfoPlayersList.innerHTML = '';
    Store.playersInRoom.forEach(player => {
      if (player.role === 'player') {
        const playerItem = document.createElement('div');
        playerItem.className = 'player-item';
        playerItem.innerHTML = `
          <span class="player-status-dot"></span>
          <span>${player.name}</span>
        `;
        el.roomInfoPlayersList.appendChild(playerItem);
      }
    });
  }

  // Estado de conexión
  if (el.roomInfoStatus && el.roomInfoStatusDot) {
    const isOnline = Store.isOnline;
    const statusText = isOnline ? 'Conectado' : 'Desconectado';
    el.roomInfoStatus.textContent = statusText;
    el.roomInfoStatusDot.textContent = isOnline ? '●' : '○';
    const statusRow = el.roomInfoStatus.parentElement;
    if (isOnline) {
      statusRow.classList.remove('offline');
    } else {
      statusRow.classList.add('offline');
    }
  }

  // Enlace para unirse como jugador
  if (el.roomInfoJoinLink) {
    const link = getJoinLink();
    if (link) {
      el.roomInfoJoinLink.href = link;
      el.roomInfoJoinLink.classList.remove('hidden');
    } else {
      el.roomInfoJoinLink.removeAttribute('href');
      el.roomInfoJoinLink.classList.add('hidden');
    }
  }
}
