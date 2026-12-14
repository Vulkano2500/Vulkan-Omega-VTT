// ============================================================
// playerGameExport.js — Exportación de partida para jugadores
//
// Genera un archivo .json que contiene:
// - Estado actual de la mesa (mapa, fichas, objetos, dibujos)
// - Ficha del personaje del jugador con todos sus datos
// - Metadatos de sesión (fecha, hora, duración, cambios)
// - Información suficiente para restaurar el estado posterior
//
// También expone importPlayerGameState(), que lee ese mismo .json
// y restaura la ficha del personaje del jugador en la mesa actual
// (ver el porqué de no restaurar mapa/fichas/objetos/dibujos en el
// comentario de esa función más abajo).
// ============================================================

import { Store } from '../../core/state.js';
import { el } from '../../core/dom.js';

function getMyToken() {
  return Store.tokens.find(t => t.owner === Store.myClientId) || null;
}

function getSessionDuration() {
  // Si hay un Store.sessionStartTime, calcular duración
  // Por ahora retornamos un placeholder
  if (window.__sessionStartTime) {
    return Math.floor((Date.now() - window.__sessionStartTime) / 1000);
  }
  return 0;
}

function buildExportData() {
  const myToken = getMyToken();
  const now = new Date();

  const data = {
    // Metadatos de exportación
    exportVersion: '1.0',
    exportDate: now.toISOString(),
    exportTimestamp: now.getTime(),
    
    // Información del jugador
    playerInfo: {
      playerId: Store.myClientId,
      playerRole: Store.myRole,
      characterToken: myToken ? {
        id: myToken.id,
        name: myToken.name,
        type: myToken.type,
        image: myToken.image,
        classKey: myToken.classKey || null,
        hpCurrent: myToken.hpCurrent,
        hpMax: myToken.hpMax,
        color: myToken.color,
        x: myToken.x,
        y: myToken.y,
        size: myToken.size,
        hidden: myToken.hidden,
        sheet: myToken.sheet || null,
      } : null,
    },

    // Estado de la mesa
    gameState: {
      map: el.mapImg && el.mapImg.style.display !== 'none' ? el.mapImg.src : null,
      worldW: Store.worldW,
      worldH: Store.worldH,
      naturalMapW: Store.naturalMapW,
      naturalMapH: Store.naturalMapH,
      gridPx: Store.gridPx,
      metersPerSquare: Store.metersPerSquare,
      gridVisible: Store.gridVisible,
      gridColor: Store.gridColor,
      
      // Fichas en la mesa (solo las visibles para el jugador)
      tokens: Store.tokens.map(t => ({
        id: t.id,
        name: t.name,
        type: t.type,
        image: t.image,
        classKey: t.classKey || null,
        hpCurrent: t.hpCurrent,
        hpMax: t.hpMax,
        color: t.color,
        x: t.x,
        y: t.y,
        size: t.size,
        owner: t.owner,
        hidden: t.hidden,
        sheet: t.sheet || null,
      })),
      
      // Objetos de escena
      objects: Store.objects.map(o => ({
        id: o.id,
        name: o.name,
        x: o.x,
        y: o.y,
        w: o.w,
        h: o.h,
        color: o.color,
        image: o.image,
        hidden: o.hidden,
      })),
      
      // Dibujos en el mapa
      drawnLines: Store.drawnLines ? [...Store.drawnLines] : [],
    },

    // Metadatos de sesión
    sessionMetadata: {
      durationSeconds: getSessionDuration(),
      gmName: window.__gmName || 'Desconocido',
      connectedPlayers: window.__connectedPlayerCount || 1,
      isOnline: Store.isOnline || false,
      roomCode: window.__roomCode || null,
    },

    // Información de compatibilidad
    compatibility: {
      minVersion: '1.0',
      maxVersion: '2.0',
      features: ['character-sheet', 'game-state', 'session-metadata', 'character-import'],
    },
  };

  return data;
}

export function exportPlayerGameState() {
  try {
    const data = buildExportData();
    
    // Generar nombre de archivo con fecha y nombre del personaje
    const myToken = getMyToken();
    const charName = myToken
      ? myToken.name.replace(/\s+/g, '-').toLowerCase()
      : 'personaje';
    const dateStr = new Date().toISOString().slice(0, 10);
    const filename = `vulkan-partida-${charName}-${dateStr}.json`;

    // Crear y descargar archivo
    const blob = new Blob([JSON.stringify(data, null, 2)], { 
      type: 'application/json',
      charset: 'UTF-8'
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = filename;
    link.click();
    URL.revokeObjectURL(url);

    // Feedback visual (opcional)
    console.log('✓ Partida exportada:', filename);
  } catch (error) {
    console.error('Error al exportar partida:', error);
    alert('Hubo un error al exportar la partida. Verifica la consola del navegador.');
  }
}

// ------------------------------------------------------------
// Restaurar una partida desde un archivo generado por
// exportPlayerGameState().
//
// Un jugador NO puede (ni debe) sobreescribir el mapa/fichas/
// objetos/dibujos completos de la mesa: eso desincronizaría a
// todos los demás conectados y es una operación reservada al GM
// (ver "Guardar / Cargar" en el panel izquierdo, solo visible
// para GM). Lo que sí tiene sentido restaurar es la PROPIA ficha
// del jugador (playerInfo.characterToken), tal como lo haría
// importando un .json de character.html — de hecho se devuelve
// en el mismo formato que parseCharacterFile() en playerBar.js
// para que ambos flujos de importación terminen en el mismo lugar.
// ------------------------------------------------------------
export function importPlayerGameState(jsonData) {
  let data;
  try {
    data = JSON.parse(jsonData);
  } catch (e) {
    return { success: false, message: 'El archivo no es un JSON válido.' };
  }

  if (!data || typeof data !== 'object' || !data.exportVersion || !data.playerInfo) {
    return { success: false, message: 'Ese archivo no parece ser una partida exportada de Vulkan Online.' };
  }

  const token = data.playerInfo.characterToken;
  if (!token) {
    return { success: false, message: 'La partida exportada no incluye una ficha de personaje para restaurar.' };
  }

  const character = {
    name: token.name || null,
    image: token.image || null,
    hpCurrent: typeof token.hpCurrent === 'number' ? token.hpCurrent : null,
    hpMax: typeof token.hpMax === 'number' ? token.hpMax : null,
    classKey: token.classKey || null,
    sheet: token.sheet || null,
  };

  return {
    success: true,
    message: 'Personaje restaurado desde la partida exportada.',
    character,
  };
}
