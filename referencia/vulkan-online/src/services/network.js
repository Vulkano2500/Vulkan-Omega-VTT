// ============================================================
// network.js — Comunicación en tiempo real con el servidor (WS)
// Envío de acciones locales y aplicación de acciones remotas.
//
// Versión "para jugar entre amigos": sin cuentas ni fichas de
// personaje. Cada pestaña entra a una sala con un nombre y un
// `clientSecret` aleatorio (ver getClientSecret) que identifica a esa
// pestaña ante el servidor sin necesitar login — sirve para que una
// reconexión (recarga, red intermitente...) reclame su propio lugar
// en la sala en vez de crear un jugador duplicado, y para que el GM
// pueda recuperar su rol al reconectar.
// ============================================================

import { Store } from '../core/state.js';
import { el } from '../core/dom.js';
import { escapeHtml } from '../utils/helpers.js';
import { getWsUrl, ROUTES } from '../config/constants.js';
import { goViaLoading } from '../utils/pageTransition.js';

// Los siguientes imports crean dependencias circulares "sanas": los
// módulos de render (tokens/objects/map/draw) también importan
// funciones netSend* de este archivo. Con ES modules esto funciona
// porque las funciones solo se invocan dentro de manejadores de
// eventos, nunca durante la carga inicial del módulo.
import { drawGrid, setMapDisplaySizeLocal, centerView } from '../pages/board/map.js';
import { renderDrawings } from '../pages/board/draw.js';
import { renderTokens, positionTokenElements, openInspector } from '../pages/board/tokens.js';
import { refreshCharacterSheetIfOpen } from '../pages/board/characterSheet.js';
import { renderObjects, positionObjectElement, openObjectInspector } from '../pages/board/objects.js';
import { renderShapes } from '../pages/board/shapes.js';
import { renderFog, inferFogType, updateFogTypeUI, setFogOpacitySilently } from '../pages/board/fog.js';
import { logDiceRoll, exprFromRolls } from '../components/dice/dice.js';
import { rollDice3D } from '../components/dice/dice3d.js';
import { renderMusicQueue, applyMusicStateToPlayer } from '../pages/board/music.js';
import { applyScreenState } from '../pages/board/screen.js';

// ---------- Identidad de esta pestaña (sin cuentas) ----------
// Un secreto aleatorio por pestaña, guardado en sessionStorage para
// sobrevivir a una recarga de la página (pero no a una pestaña nueva:
// cada pestaña/dispositivo es una "persona" distinta en la sala).
export function getClientSecret() {
  let secret = null;
  try { secret = sessionStorage.getItem('vulkanClientSecret'); } catch (e) { /* ignore */ }
  if (!secret) {
    secret = (window.crypto && crypto.randomUUID) ? crypto.randomUUID() : ('c' + Math.random().toString(36).slice(2) + Date.now().toString(36));
    try { sessionStorage.setItem('vulkanClientSecret', secret); } catch (e) { /* ignore */ }
  }
  return secret;
}

// ---------- Envío de acciones (solo GM cuando aplica) ----------
export function netSendMap() {
  if (!Store.isOnline || Store.myRole !== 'gm') return;
  Store.ws.send(JSON.stringify({
    type: 'action',
    action: {
      type: 'update_map',
      map: el.mapImg.style.display !== 'none' ? el.mapImg.src : null,
      worldW: Store.worldW, worldH: Store.worldH,
      naturalMapW: Store.naturalMapW, naturalMapH: Store.naturalMapH,
    },
  }));
}

export function netSendGrid() {
  if (!Store.isOnline || Store.myRole !== 'gm') return;
  Store.ws.send(JSON.stringify({
    type: 'action',
    action: { type: 'update_grid', gridPx: Store.gridPx, metersPerSquare: Store.metersPerSquare, gridVisible: Store.gridVisible, gridColor: Store.gridColor },
  }));
}

export function netSendDraw() {
  // Cualquier rol puede sincronizar el dibujo libre: el trazo lo origina
  // quien dibuja (GM o jugador, ver requisito 5) y cada línea guarda su
  // "owner" para poder filtrarla localmente (ver playerDrawTool.js).
  if (!Store.isOnline) return;
  Store.ws.send(JSON.stringify({ type: 'action', action: { type: 'sync_draw', drawnLines: Store.drawnLines } }));
}

export function netSendShapes() {
  // Mismo criterio que netSendDraw: la herramienta de formas también está
  // disponible para los jugadores, así que cualquier rol puede sincronizar.
  if (!Store.isOnline) return;
  Store.ws.send(JSON.stringify({ type: 'action', action: { type: 'sync_shapes', shapes: Store.shapes } }));
}

export function netSendFog() {
  // Solo el GM controla la niebla, igual criterio que update_map/update_grid.
  if (!Store.isOnline || Store.myRole !== 'gm') return;
  Store.ws.send(JSON.stringify({
    type: 'action',
    action: { type: 'sync_fog', fogType: Store.fogType, fogEnabled: Store.fogEnabled, fogRegions: Store.fogRegions, fogOpacity: Store.fogOpacity },
  }));
}

export function netSendTokens() {
  if (!Store.isOnline || Store.myRole !== 'gm') return;
  Store.ws.send(JSON.stringify({ type: 'action', action: { type: 'sync_tokens', tokens: Store.tokens } }));
}

export function netSendAddToken(t) {
  if (!Store.isOnline) return;
  Store.ws.send(JSON.stringify({ type: 'action', action: { type: 'add_token', token: t } }));
}

export function netSendUpdateToken(id, patch) {
  if (!Store.isOnline) return;
  Store.ws.send(JSON.stringify({ type: 'action', action: { type: 'update_token', id, patch } }));
}

export function netSendDeleteToken(id) {
  if (!Store.isOnline) return;
  Store.ws.send(JSON.stringify({ type: 'action', action: { type: 'delete_token', id } }));
}

export function netSendTokenMove(t) {
  if (!Store.isOnline) return;
  Store.ws.send(JSON.stringify({ type: 'action', action: { type: 'move_token', id: t.id, x: t.x, y: t.y } }));
}

export function netSendObjects() {
  if (!Store.isOnline || Store.myRole !== 'gm') return;
  Store.ws.send(JSON.stringify({ type: 'action', action: { type: 'sync_objects', objects: Store.objects } }));
}

export function netSendAddObject(o) {
  if (!Store.isOnline || Store.myRole !== 'gm') return;
  Store.ws.send(JSON.stringify({ type: 'action', action: { type: 'add_object', object: o } }));
}

export function netSendUpdateObject(id, patch) {
  if (!Store.isOnline || Store.myRole !== 'gm') return;
  Store.ws.send(JSON.stringify({ type: 'action', action: { type: 'update_object', id, patch } }));
}

export function netSendDeleteObject(id) {
  if (!Store.isOnline || Store.myRole !== 'gm') return;
  Store.ws.send(JSON.stringify({ type: 'action', action: { type: 'delete_object', id } }));
}

export function netSendMoveObject(o) {
  if (!Store.isOnline || Store.myRole !== 'gm') return;
  Store.ws.send(JSON.stringify({ type: 'action', action: { type: 'move_object', id: o.id, x: o.x, y: o.y } }));
}

// Panel "Pantalla": solo el GM lo muestra/oculta para la sala (ver
// screen.js). El cierre que hace un jugador en su propio tablero es
// puramente local y no pasa por acá a propósito.
export function netSendScreen() {
  if (!Store.isOnline || Store.myRole !== 'gm') return;
  Store.ws.send(JSON.stringify({
    type: 'action',
    action: {
      type: 'sync_screen',
      visible: Store.screenVisible,
      image: Store.screenImage,
      title: Store.screenTitle,
      text: Store.screenText,
    },
  }));
}

// Solo el GM controla el reproductor de música (cola, pista actual,
// play/pausa, volumen); el servidor la retransmite tal cual a todos
// los conectados, GM incluido en su próxima reconexión (ver
// pushLocalStateToServer). `startedAt` no se manda: lo pone el
// servidor con su propio reloj al retransmitir (ver server.js).
export function netSendMusic() {
  if (!Store.isOnline || Store.myRole !== 'gm') return;
  Store.ws.send(JSON.stringify({
    type: 'action',
    action: {
      type: 'sync_music',
      queue: Store.musicQueue,
      currentIndex: Store.musicCurrentIndex,
      playing: Store.musicPlaying,
      volume: Store.musicVolume,
      positionSec: Store.musicPositionSec,
    },
  }));
}

// ---------- Conexión ----------
function wsUrl() { return getWsUrl(); }

// El estado de conexión (creando sala, error, conexión perdida...) se
// muestra en el sitio que corresponda según la página activa. Cada
// página registra su propio manejador (index.html, board.html...) en
// vez de depender de un global implícito.
let statusHandler = null;
export function setNetStatusHandler(fn) { statusHandler = fn; }
export function setNetStatus(text, isError) {
  if (statusHandler) statusHandler(text, isError);
}

// ---------- Reconexión automática ----------
// Un socket puede morir sin avisar (móvil en segundo plano, cambio de
// wifi a datos, la pestaña "congelada" por el sistema operativo...).
// Guardamos el último payload de conexión para poder reabrir la sesión
// sola, sin que el usuario tenga que recargar la página manualmente.
//
// El límite es por TIEMPO transcurrido, no por número de intentos: se
// sigue reintentando durante ~6 minutos (un poco más que la
// tolerancia de 5 minutos del servidor, ver server.js) antes de
// rendirse. Así, la única forma real de salir de la sala es el botón
// "Salir" o quedarse desconectado de verdad más de esos ~5-6 minutos
// — nunca por estar un rato en silencio narrando o con la pantalla
// apagada.
const RECONNECT_GIVEUP_MS = 6 * 60 * 1000;

function clearReconnectTimer() {
  if (Store._reconnectTimer) { clearTimeout(Store._reconnectTimer); Store._reconnectTimer = null; }
}

function resetReconnectBookkeeping() {
  Store._reconnectAttempts = 0;
  Store._reconnectSince = null;
  clearReconnectTimer();
}

function attemptReconnect() {
  if (!Store._reconnectPayload) return;
  setNetStatus('Reconectando...', false);
  connectAndSendInternal(Store._reconnectPayload, true);
}

function scheduleReconnect() {
  if (Store._manualLeave || Store._fatalError || !Store._reconnectPayload) return;
  clearReconnectTimer();
  const now = Date.now();
  if (!Store._reconnectSince) Store._reconnectSince = now;
  if (now - Store._reconnectSince > RECONNECT_GIVEUP_MS) {
    setNetStatus('Se perdió la conexión por varios minutos. Recarga la página para volver a entrar a la sala.', true);
    return;
  }
  Store._reconnectAttempts = (Store._reconnectAttempts || 0) + 1;
  const delaySec = Math.min(1.2 * Math.pow(1.6, Store._reconnectAttempts - 1), 15);
  setNetStatus(`Conexión perdida. Reconectando en ${Math.ceil(delaySec)}s...`, true);
  Store._reconnectTimer = setTimeout(() => {
    // Si la pestaña/app sigue en segundo plano, no tiene sentido seguir
    // reintentando a ciegas (muchos móviles ni siquiera ejecutan este
    // timer hasta volver a primer plano). initConnectionResilience()
    // se encarga de reconectar de inmediato al recuperar el foco, y en
    // ese momento se reinicia este contador — el tiempo en segundo
    // plano nunca cuenta contra el límite de ~6 minutos.
    if (typeof document !== 'undefined' && document.visibilityState === 'hidden') return;
    attemptReconnect();
  }, delaySec * 1000);
}

// Detecta el caso típico en móvil: el usuario vuelve a la pestaña/app
// y el socket ya está muerto (o congelado) aunque nunca se disparó
// 'close'. En vez de esperar a que el navegador se dé cuenta, se
// verifica el estado real y se reconecta al instante.
let resilienceInitialized = false;
export function initConnectionResilience() {
  if (resilienceInitialized || typeof document === 'undefined') return;
  resilienceInitialized = true;

  const recheckConnection = () => {
    if (!Store._reconnectPayload || Store._manualLeave || Store._fatalError) return;
    const ws = Store.ws;
    const isDead = !ws || ws.readyState === WebSocket.CLOSED || ws.readyState === WebSocket.CLOSING;
    if (isDead) {
      resetReconnectBookkeeping();
      attemptReconnect();
    }
  };

  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') recheckConnection();
  });
  // Cubre el caso de bfcache (Safari/Chrome iOS suelen restaurar la
  // página así al volver atrás/adelante en vez de recargarla).
  window.addEventListener('pageshow', (ev) => { if (ev.persisted) recheckConnection(); });
  window.addEventListener('online', recheckConnection);
}

// Guarda los datos para volver a entrar a la sala de forma duradera
// (sessionStorage), no solo en memoria: si el navegador/SO descarta la
// pestaña en segundo plano y la recarga desde cero al volver (esto SÍ
// borra el estado en memoria), board.js puede leer esto y volver a
// entrar solo a la sala sin pasar por el landing de nuevo.
function persistRoomEntry(payload) {
  if (!payload || !payload.roomId) return;
  try {
    sessionStorage.setItem('vulkanRoom', JSON.stringify({
      roomId: payload.roomId,
      name: payload.name,
    }));
  } catch (e) { /* sessionStorage no disponible (modo privado, etc.) */ }
}

export function connectAndSend(payload) {
  Store._reconnectPayload = payload;
  Store._manualLeave = false;
  Store._fatalError = false;
  resetReconnectBookkeeping();
  persistRoomEntry(payload.type === 'join_room' ? payload : null);
  connectAndSendInternal(payload, false);
}

function connectAndSendInternal(payload, isReconnect) {
  setNetStatus(isReconnect ? 'Reconectando...' : 'Conectando...', false);
  let socket;
  try {
    socket = new WebSocket(wsUrl());
  } catch (e) {
    setNetStatus('No se pudo conectar al servidor.', true);
    scheduleReconnect();
    return;
  }
  Store.ws = socket;
  socket.onopen = function () { socket.send(JSON.stringify(payload)); };
  socket.onerror = function () { setNetStatus('Error de conexión con el servidor.', true); };
  socket.onclose = function () {
    if (Store.ws !== socket) return; // ya fue reemplazado por una conexión más nueva
    Store.isOnline = false;
    if (!Store._manualLeave && !Store._fatalError) scheduleReconnect();
  };
  socket.onmessage = function (ev) {
    let msg;
    try { msg = JSON.parse(ev.data); } catch (e) { return; }
    handleServerMessage(msg);
  };
}

function handleServerMessage(msg) {
  if (msg.type === 'joined') {
    resetReconnectBookkeeping();
    Store.isOnline = true;
    Store.myRole = msg.role;
    Store.myClientId = msg.clientId;
    Store.myName = msg.myName || Store.myName;
    Store.currentRoomCode = msg.roomId;
    Store.playersInRoom = msg.players || [];

    // A partir de aquí, cualquier reconexión (automática o tras una
    // recarga dura) debe unirse a ESTA sala ya existente, con el mismo
    // nombre y el mismo clientSecret (que ya identifica el rol de GM
    // ante el servidor) — nunca volver a "crear" una sala nueva.
    const rejoinPayload = { type: 'join_room', roomId: Store.currentRoomCode, name: Store.myName, clientSecret: getClientSecret() };
    Store._reconnectPayload = rejoinPayload;
    persistRoomEntry(rejoinPayload);

    // Si se creó la sala desde el landing, la URL de board.html aún no
    // trae el código; lo añadimos para que copiar el enlace del
    // navegador o recargar la página siga funcionando.
    const params = new URLSearchParams(location.search);
    if (params.get('room') !== Store.currentRoomCode) {
      params.set('room', Store.currentRoomCode);
      history.replaceState(null, '', `${location.pathname}?${params.toString()}`);
    }

    if (Store.myRole === 'gm') {
      pushLocalStateToServer();
    } else {
      applyFullRemoteState(msg.state);
    }

    el.mpRoomLabel.textContent = Store.currentRoomCode;
    el.mpRoleLabel.textContent = Store.myRole === 'gm' ? 'GM (control total)' : 'Jugador';
    setNetStatus('', false);
    renderPlayerList();
    if (window.__updateRoomInfo) window.__updateRoomInfo();
    applyRoleUI();
    return;
  }

  if (msg.type === 'error') {
    // Errores de negocio (sala no encontrada, nombre en uso...) no se
    // arreglan reintentando solos: hay que dejar que el usuario actúe
    // (elegir otro nombre, verificar el código, volver al inicio).
    Store._fatalError = true;
    setNetStatus(msg.message, true);
    return;
  }

  if (msg.type === 'players') {
    Store.playersInRoom = msg.players || [];
    renderPlayerList();
    if (window.__updateRoomInfo) window.__updateRoomInfo();
    return;
  }

  if (msg.type === 'action') {
    applyRemoteAction(msg.action, msg.from);
    return;
  }
}

function renderPlayerList() {
  const listEl = el.mpPlayerList;
  if (!listEl) return;
  listEl.innerHTML = '';
  Store.playersInRoom.forEach(p => {
    const row = document.createElement('div');
    row.className = 'mp-player';
    row.innerHTML = `<span class="role-badge ${p.role}">${p.role === 'gm' ? 'GM' : 'J'}</span><span>${escapeHtml(p.name)}</span>`;
    listEl.appendChild(row);
  });
}

export function pushLocalStateToServer() {
  // Se envían siempre (incluso listas vacías) para que una mesa importada
  // sobrescriba correctamente lo que hubiera antes en la sala.
  if (el.mapImg.style.display !== 'none' && el.mapImg.src) netSendMap();
  netSendGrid();
  netSendTokens();
  netSendObjects();
  netSendDraw();
  netSendShapes();
  netSendFog();
  netSendMusic();
  netSendScreen();
}

function applyFullRemoteState(state) {
  if (state.map) {
    el.mapImg.src = state.map;
    el.mapImg.style.display = 'block';
  } else {
    el.mapImg.style.display = 'none';
  }
  Store.naturalMapW = state.naturalMapW || 2000;
  Store.naturalMapH = state.naturalMapH || 1400;
  setMapDisplaySizeLocal(state.worldW || Store.naturalMapW, state.worldH || Store.naturalMapH);

  Store.gridPx = state.gridPx || 70;
  Store.metersPerSquare = state.metersPerSquare || 1.52;
  Store.gridVisible = state.gridVisible !== undefined ? state.gridVisible : true;
  Store.gridColor = state.gridColor || '#3EEDE7';
  el.gridSize.value = Store.gridPx;
  if (el._gridSizeCtl) el._gridSizeCtl.setSilently(Store.gridPx);
  el.metersPerSquare.value = Store.metersPerSquare;
  el.gridColor.value = Store.gridColor;
  el.gridToggle.classList.toggle('active', Store.gridVisible);
  el.gridToggle.textContent = Store.gridVisible ? 'Sí' : 'No';

  Store.tokens = state.tokens || [];
  Store.objects = state.objects || [];
  Store.drawnLines = state.drawnLines || [];
  Store.shapes = state.shapes || [];
  Store.selectedShapeId = null;
  Store.fogType = inferFogType(state);
  Store.fogEnabled = Store.fogType === 'hidden';
  Store.fogRegions = state.fogRegions || [];
  setFogOpacitySilently(state.fogOpacity !== undefined ? state.fogOpacity : 1);
  updateFogTypeUI();
  Store.tokenIdSeq = Store.tokens.reduce((m, t) => Math.max(m, (parseInt(String(t.id).replace('t', '')) || 0) + 1), 1);
  Store.objectIdSeq = Store.objects.reduce((m, o) => Math.max(m, (parseInt(String(o.id).replace('o', '')) || 0) + 1), 1);
  Store.shapeIdSeq = Store.shapes.reduce((m, s) => Math.max(m, (parseInt(String(s.id).replace('sh', '')) || 0) + 1), 1);
  Store.fogRegionIdSeq = Store.fogRegions.reduce((m, r) => Math.max(m, (parseInt(String(r.id).replace('f', '')) || 0) + 1), 1);

  const music = state.music || {};
  Store.musicQueue = Array.isArray(music.queue) ? music.queue : [];
  Store.musicCurrentIndex = typeof music.currentIndex === 'number' ? music.currentIndex : -1;
  Store.musicPlaying = !!music.playing;
  Store.musicVolume = typeof music.volume === 'number' ? music.volume : 70;
  Store.musicPositionSec = typeof music.positionSec === 'number' ? music.positionSec : 0;
  Store.musicStartedAt = music.startedAt || null;
  Store.musicIdSeq = Store.musicQueue.reduce((m, t) => Math.max(m, (parseInt(String(t.id).replace('m', '')) || 0) + 1), 1);

  drawGrid();
  renderDrawings();
  renderShapes();
  renderFog();
  renderTokens();
  renderObjects();
  centerView();
  renderMusicQueue();
  applyMusicStateToPlayer();

  // Panel "Pantalla": quien entra tarde a la sala ve lo que el GM ya
  // tenía en pantalla. El cierre local de este cliente se descarta
  // acá a propósito (es un estado nuevo, no el que había cerrado).
  Store.screenDismissedRev = -1;
  applyScreenState(state.screen || { visible: false, image: null, title: '', text: '', rev: 0 });
}

function applyRemoteAction(action, from) {
  switch (action.type) {
    case 'update_map':
      if (action.map) { el.mapImg.src = action.map; el.mapImg.style.display = 'block'; }
      else { el.mapImg.style.display = 'none'; }
      Store.naturalMapW = action.naturalMapW;
      Store.naturalMapH = action.naturalMapH;
      setMapDisplaySizeLocal(action.worldW, action.worldH);
      centerView();
      break;

    case 'update_grid':
      Store.gridPx = action.gridPx;
      Store.metersPerSquare = action.metersPerSquare;
      Store.gridVisible = action.gridVisible;
      Store.gridColor = action.gridColor;
      el.gridSize.value = Store.gridPx;
      if (el._gridSizeCtl) el._gridSizeCtl.setSilently(Store.gridPx);
      el.metersPerSquare.value = Store.metersPerSquare;
      el.gridColor.value = Store.gridColor;
      el.gridToggle.classList.toggle('active', Store.gridVisible);
      el.gridToggle.textContent = Store.gridVisible ? 'Sí' : 'No';
      drawGrid();
      break;

    case 'sync_draw':
      Store.drawnLines = action.drawnLines || [];
      renderDrawings();
      break;

    case 'sync_shapes':
      Store.shapes = action.shapes || [];
      if (Store.selectedShapeId && !Store.shapes.find(s => s.id === Store.selectedShapeId)) {
        Store.selectedShapeId = null;
      }
      renderShapes();
      break;

    case 'sync_fog':
      Store.fogType = inferFogType(action);
      Store.fogEnabled = Store.fogType === 'hidden';
      Store.fogRegions = action.fogRegions || [];
      setFogOpacitySilently(action.fogOpacity !== undefined ? action.fogOpacity : 1);
      updateFogTypeUI();
      renderFog();
      break;

    case 'sync_tokens':
      Store.tokens = action.tokens || [];
      if (Store.selectedTokenId && !Store.tokens.find(t => t.id === Store.selectedTokenId)) {
        Store.selectedTokenId = null;
        el.inspector.classList.add('hidden');
      }
      renderTokens();
      if (Store.selectedTokenId) openInspector(Store.selectedTokenId);
      break;

    case 'add_token': {
      const token = action.token;
      if (!token) break;
      const existing = Store.tokens.find(tk => tk.id === token.id);
      if (existing) Object.assign(existing, token);
      else {
        Store.tokens.push(token);
        if (token.id.match(/^t(\d+)$/)) Store.tokenIdSeq = Math.max(Store.tokenIdSeq, parseInt(RegExp.$1) + 1);
      }
      renderTokens();
      break;
    }

    case 'update_token': {
      const t = Store.tokens.find(tk => tk.id === action.id);
      if (t) {
        Object.assign(t, action.patch || {});
        renderTokens();
        if (Store.selectedTokenId === action.id) openInspector(action.id);
        // Si alguien más tiene esta misma ficha abierta en el panel de
        // detalles (p.ej. el jugador viendo su propia ficha mientras el
        // GM le cambia los PG, o viceversa), refrescarla al instante.
        refreshCharacterSheetIfOpen(action.id);
      }
      break;
    }

    case 'delete_token':
      Store.tokens = Store.tokens.filter(tk => tk.id !== action.id);
      if (Store.selectedTokenId === action.id) { Store.selectedTokenId = null; el.inspector.classList.add('hidden'); }
      renderTokens();
      break;

    case 'move_token': {
      const t = Store.tokens.find(tk => tk.id === action.id);
      if (t) { t.x = action.x; t.y = action.y; positionTokenElements(t); }
      break;
    }

    case 'sync_objects':
      Store.objects = action.objects || [];
      if (Store.selectedObjectId && !Store.objects.find(o => o.id === Store.selectedObjectId)) {
        Store.selectedObjectId = null;
        el.objectInspector.classList.add('hidden');
      }
      renderObjects();
      if (Store.selectedObjectId) openObjectInspector(Store.selectedObjectId);
      break;

    case 'add_object': {
      const object = action.object;
      if (!object) break;
      const existing = Store.objects.find(ob => ob.id === object.id);
      if (existing) Object.assign(existing, object);
      else {
        Store.objects.push(object);
        if (object.id.match(/^o(\d+)$/)) Store.objectIdSeq = Math.max(Store.objectIdSeq, parseInt(RegExp.$1) + 1);
      }
      renderObjects();
      break;
    }

    case 'update_object': {
      const o = Store.objects.find(ob => ob.id === action.id);
      if (o) {
        Object.assign(o, action.patch || {});
        renderObjects();
        if (Store.selectedObjectId === action.id) openObjectInspector(action.id);
      }
      break;
    }

    case 'delete_object':
      Store.objects = Store.objects.filter(ob => ob.id !== action.id);
      if (Store.selectedObjectId === action.id) { Store.selectedObjectId = null; el.objectInspector.classList.add('hidden'); }
      renderObjects();
      break;

    case 'move_object': {
      const o = Store.objects.find(ob => ob.id === action.id);
      if (o) { o.x = action.x; o.y = action.y; positionObjectElement(o); }
      break;
    }

    case 'roll_dice':
      logDiceRoll(action.total, action.rolls, action.mod, from || 'jugador', action.label);
      // Antes esto solo dejaba el número en el log; ahora, igual que
      // en una mesa física (o en rollmydice.app), TODOS los
      // conectados ven físicamente los dados de esta tirada caer y
      // asentarse en tiempo real — no solo quien la lanzó. La tirada
      // en sí ya venía calculada por el servidor (ver server.js),
      // así que esto es puramente la animación: no recalcula nada.
      rollDice3D({
        rolls: action.rolls, mod: action.mod, sum: action.total,
        expr: exprFromRolls(action.rolls, action.mod),
        label: action.label, who: from || 'Alguien',
      });
      break;

    case 'sync_music':
      Store.musicQueue = Array.isArray(action.queue) ? action.queue : [];
      Store.musicCurrentIndex = typeof action.currentIndex === 'number' ? action.currentIndex : -1;
      Store.musicPlaying = !!action.playing;
      Store.musicVolume = typeof action.volume === 'number' ? action.volume : 70;
      Store.musicPositionSec = typeof action.positionSec === 'number' ? action.positionSec : 0;
      Store.musicStartedAt = action.startedAt || null;
      renderMusicQueue();
      applyMusicStateToPlayer();
      break;

    case 'sync_screen':
      applyScreenState(action);
      break;
  }
}

export function applyRoleUI() {
  const isPlayer = Store.myRole === 'player';

  // Vista inmersiva de jugador: activa la barra de personaje (ver
  // components.css ".app.player-mode" y playerBar.js). El menú y las
  // ventanas del GM se ocultan/cierran solas vía updateGmMenu().
  const appEl = document.querySelector('.app');
  if (appEl) appEl.classList.toggle('player-mode', isPlayer);

  el.modeDraw.style.display = isPlayer ? 'none' : '';
  if (isPlayer && Store.mode === 'draw') window.__vulkanViewport.setMode('move');

  document.querySelectorAll('.sw[data-type="enemy"]').forEach(elx => { elx.style.display = isPlayer ? 'none' : ''; });

  // Importar una mesa está permitido en cualquier momento para el GM
  // (se vuelve a publicar a la sala tras importar). Los jugadores nunca
  // pueden importar, para no desincronizar la mesa que gestiona el GM.
  const importDisabled = Store.isOnline && Store.myRole !== 'gm';
  if (el.importInput) el.importInput.disabled = importDisabled;

  renderTokens();
  renderObjects();

  // Actualizar visibilidad y estado del menú lateral de jugador
  if (window.__updatePlayerMenu) {
    window.__updatePlayerMenu();
  }
  // Actualizar visibilidad del menú y ventanas del GM (gmMenu.js)
  if (window.__updateGmMenu) {
    window.__updateGmMenu();
  }
}

// Sale de la sala actual y vuelve al inicio. Es la única puerta de
// salida de la mesa (usada desde el botón "Salir de la sala" del
// panel fijo de información de sala, ver roomInfo.js) — unificada
// aquí para GM y jugador.
export function leaveRoom() {
  Store._manualLeave = true;
  Store._reconnectPayload = null;
  clearReconnectTimer();
  try { sessionStorage.removeItem('vulkanRoom'); } catch (e) { /* ignore */ }
  if (Store.ws) { try { Store.ws.close(); } catch (e) { /* ignore */ } }
  Store.ws = null;
  Store.isOnline = false;
  Store.myRole = 'offline';
  Store.myClientId = null;
  Store.currentRoomCode = null;
  Store.playersInRoom = [];
  goViaLoading(ROUTES.home);
}

export function initNetworkUI() {
  initConnectionResilience();
}

