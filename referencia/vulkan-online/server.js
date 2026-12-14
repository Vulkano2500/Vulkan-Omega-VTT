// Vulkan Virtual Tabletop — servidor multijugador (versión simple,
// "para jugar entre amigos"): sin cuentas, sin login, sin fichas de
// personaje persistentes. Solo sirve el cliente estático (dist/, ver
// vite.config.js) y retransmite en tiempo real lo que pasa en el
// tablero (mapa, cuadrícula, dibujo, fichas, objetos, dados) entre el
// GM y los jugadores conectados a una sala.
//
// Identidad sin cuentas:
// - Al entrar, cada quien elige un nombre (GM o jugador). El servidor
//   solo exige que el nombre no esté ya en uso *en esa sala*.
// - Cada pestaña genera un `clientSecret` aleatorio (ver
//   src/services/network.js) que nunca se muestra a nadie más. Sirve
//   para reconocer "esta misma pestaña volviendo a conectar" (recarga,
//   reconexión tras perder la red, cambio de wifi...) sin necesitar
//   contraseña ni cuenta: si el secreto coincide con una conexión que
//   ya estaba en la sala, se reemplaza esa conexión (evita jugadores
//   duplicados/fantasma) en vez de exigir un nombre distinto.
// - La sala "recuerda" quién es su GM guardando el `clientSecret` con
//   el que se creó (`room.gmSecret`); solo esa pestaña puede
//   reconectarse como GM. Cualquier otro secreto que se una a la sala
//   entra como jugador.
//
// Modelo de visibilidad:
// - Los tokens y objetos tienen un flag `hidden`. El GM siempre puede
//   activarlo/desactivarlo sobre cualquier ficha; un jugador puede
//   hacerlo sobre la suya propia. Lo oculto nunca se envía a OTROS
//   jugadores — pero si la ficha oculta es tuya, tú (su dueño) la
//   sigues recibiendo con normalidad: visibilidad y propiedad/control
//   son estados independientes, ocultar una ficha nunca le quita a su
//   dueño el control sobre ella (ver filterStateForRole/applyAction).
// - Los "objetos" solo pueden ser creados/editados/eliminados/movidos
//   por el GM.

const express = require('express');
const http = require('http');
const path = require('path');
const { WebSocketServer } = require('ws');

const app = express();
// dist/ = build de Vite (index.html = landing, board.html = tablero).
app.use(express.static(path.join(__dirname, 'dist')));

const server = http.createServer(app);
const wss = new WebSocketServer({ server });

// ============================================================
// Salas en tiempo real
// ============================================================

// roomId -> { state, clients: Map(clientId -> {ws, name, role, id, secret}), gmSecret, deleteTimer }
const rooms = new Map();

// Cuando la sala se queda sin clientes no se borra al instante: cubre
// el hueco normal de una reconexión (se cierra el socket viejo un
// instante antes de que el nuevo termine de abrir).
const ROOM_EMPTY_GRACE_MS = 20000;

const ROOM_CODE_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
function makeRoomId() {
  let id = '';
  for (let i = 0; i < 5; i++) {
    id += ROOM_CODE_CHARS[Math.floor(Math.random() * ROOM_CODE_CHARS.length)];
  }
  return id;
}

function makeClientId() {
  return Math.random().toString(36).slice(2, 10);
}

function normalizeName(n) {
  return String(n || '').trim().slice(0, 24);
}

function defaultState() {
  return {
    map: null,
    worldW: 2000,
    worldH: 1400,
    naturalMapW: 2000,
    naturalMapH: 1400,
    gridPx: 70,
    metersPerSquare: 1.52,
    gridVisible: true,
    gridColor: '#3EEDE7',
    tokens: [],
    objects: [],
    drawnLines: [],
    shapes: [],
    fogType: 'none', // 'none' | 'hidden' | 'ambient' (ver fog.js en el cliente)
    fogEnabled: false,
    fogRegions: [],
    fogOpacity: 1,
    // Reproductor de música del GM (ver music.js en el cliente). Solo
    // el GM puede modificarlo (ver GM_ONLY más abajo); el servidor lo
    // retransmite tal cual a todos (GM y jugadores) porque no hay
    // ninguna razón para ocultarle la música a nadie en la sala.
    // `startedAt` lo pone SIEMPRE el servidor (no lo que mande el GM)
    // en el instante de retransmitir: es la referencia de reloj común
    // que usa cada cliente para calcular en qué segundo debería estar
    // sonando la pista ahora mismo (ver applyMusicStateToPlayer en
    // music.js) — una sincronización aproximada, no exacta al frame,
    // pero de sobra para música de ambiente compartida.
    music: { queue: [], currentIndex: -1, playing: false, volume: 70, positionSec: 0, startedAt: null },
    // Panel "Pantalla" (ver screen.js en el cliente): una imagen a
    // pantalla grande que el GM muestra a toda la sala — el retrato de
    // un PNJ que acaba de aparecer, la ilustración de un lugar, un
    // mapa de ciudad. `visible` es lo que el GM decidió para la sala;
    // cada jugador puede además cerrar el panel solo para sí mismo
    // (eso es decisión local del cliente y NO se guarda acá, ver
    // hideScreenLocally). Se conserva en el estado de la sala para
    // que quien entre tarde vea lo que ya está en pantalla.
    screen: { visible: false, image: null, title: '', text: '', rev: 0 }
  };
}

const FOG_TYPES = new Set(['none', 'hidden', 'ambient']);

function send(ws, msg) {
  if (ws.readyState === ws.OPEN) ws.send(JSON.stringify(msg));
}

// Si esta misma pestaña (mismo `clientSecret`) ya tenía una conexión
// abierta en la sala —recargó la página, se reconectó tras perder la
// red, etc.— se cierra esa conexión vieja y se elimina de
// `room.clients` ANTES de admitir la nueva. Sin esto, cada reconexión
// sumaba una entrada más → jugadores duplicados/fantasma en la lista.
//
// Devuelve el `clientId` que tenía esa conexión anterior (o null si
// no había ninguna) para que quien reconecta pueda REUTILIZAR el
// mismo clientId en vez de recibir uno nuevo. Esto es necesario para
// que la propiedad de las fichas (t.owner === clientId) sobreviva a
// una recarga de página: el propio network.js ya guarda el
// `clientSecret` en sessionStorage con ese propósito explícito ("para
// que una reconexión... reclame su propio lugar en la sala"), pero
// "su lugar" incluye seguir siendo dueño de sus propias fichas, no
// solo evitar duplicados en la lista de jugadores.
function dropExistingConnection(room, secret) {
  for (const [id, c] of room.clients) {
    if (c.secret === secret) {
      room.clients.delete(id);
      try { c.ws.close(4000, 'Reemplazado por una nueva conexión'); } catch (e) {}
      return id;
    }
  }
  return null;
}

// Devuelve una copia del estado de la sala apta para el rol/cliente
// indicado: el GM ve todo (incluido lo oculto). Un jugador nunca
// recibe lo marcado como hidden que pertenezca a OTRO — pero su
// propia ficha oculta (t.owner === clientId) sigue siendo "suya":
// visibilidad y propiedad/control son dos estados independientes
// (ver applyAction/update_token más abajo), así que ocultarla no debe
// hacer que el propio dueño la pierda de su tablero al reconectar.
function filterStateForRole(state, role, clientId) {
  if (role === 'gm') return state;
  return {
    ...state,
    tokens: state.tokens.filter(t => !t.hidden || t.owner === clientId),
    objects: (state.objects || []).filter(o => !o.hidden)
  };
}

function playersList(room) {
  return Array.from(room.clients.values()).map(c => ({ name: c.name, role: c.role }));
}

function broadcastPlayers(room) {
  const list = playersList(room);
  room.clients.forEach(c => send(c.ws, { type: 'players', players: list }));
}

// Acciones que solo el GM puede ejecutar.
// sync_draw y sync_shapes quedan fuera de esta lista a propósito: la
// herramienta de dibujo (trazo libre y formas tácticas) también está
// disponible para los jugadores (ver panel flotante en playerDrawTool.js),
// así que cualquier rol conectado puede sincronizarlas.
const GM_ONLY = new Set([
  'update_map', 'update_grid', 'sync_fog',
  'add_object', 'update_object', 'delete_object', 'move_object', 'sync_objects',
  'sync_music', 'sync_screen'
]);

// Límites defensivos sobre lo que manda el cliente para sync_music:
// nunca confiar en tamaños/tipos que vengan de la red.
const MUSIC_QUEUE_MAX = 200;

function sanitizeIncomingMusicTrack(t) {
  if (!t || typeof t !== 'object') return null;
  const id = String(t.id || '').slice(0, 40);
  const videoId = String(t.videoId || '').slice(0, 20);
  if (!id || !videoId) return null;
  return { id, videoId, title: String(t.title || videoId).slice(0, 200) };
}

function sanitizeIncomingToken(token, sender) {
  const owner = sender.role === 'gm' ? (token.owner || 'gm') : sender.id;
  let type = token.type || 'pc';
  // Solo el GM puede crear fichas de tipo "enemigo".
  if (sender.role !== 'gm' && type === 'enemy') type = 'pc';
  // La visibilidad inicial la elige quien crea la ficha (ver el modal
  // de creación en el cliente). Ocultarla/mostrarla después sigue
  // siendo una acción normal vía update_token para cualquiera sobre
  // su propia ficha, o del GM sobre cualquiera.
  return { ...token, owner, type, hidden: !!token.hidden };
}

function sanitizeIncomingObject(object) {
  return { ...object, hidden: false };
}

// Aplica una acción al estado autoritativo de la sala.
// Devuelve:
//   null                          -> acción rechazada, no se retransmite
//   { gm, player, echo }          -> payloads a retransmitir
function applyAction(state, action, sender) {
  switch (action.type) {
    case 'update_map':
      state.map = action.map || null;
      state.worldW = action.worldW;
      state.worldH = action.worldH;
      state.naturalMapW = action.naturalMapW;
      state.naturalMapH = action.naturalMapH;
      return { gm: action, player: action, echo: false };

    case 'update_grid':
      state.gridPx = action.gridPx;
      state.metersPerSquare = action.metersPerSquare;
      state.gridVisible = action.gridVisible;
      state.gridColor = action.gridColor;
      return { gm: action, player: action, echo: false };

    case 'sync_draw':
      state.drawnLines = action.drawnLines || [];
      return { gm: action, player: action, echo: false };

    case 'sync_shapes':
      state.shapes = action.shapes || [];
      return { gm: action, player: action, echo: false };

    case 'sync_fog':
      state.fogType = FOG_TYPES.has(action.fogType) ? action.fogType : (action.fogEnabled ? 'hidden' : 'none');
      state.fogEnabled = !!action.fogEnabled;
      state.fogRegions = Array.isArray(action.fogRegions) ? action.fogRegions : [];
      state.fogOpacity = (typeof action.fogOpacity === 'number' && action.fogOpacity >= 0 && action.fogOpacity <= 1) ? action.fogOpacity : 1;
      return { gm: { ...action, fogType: state.fogType, fogOpacity: state.fogOpacity }, player: { ...action, fogType: state.fogType, fogOpacity: state.fogOpacity }, echo: false };

    case 'sync_tokens': {
      if (sender.role !== 'gm') return null;
      const incoming = Array.isArray(action.tokens) ? action.tokens : [];
      state.tokens = incoming.map(t => ({ ...t, owner: t.owner || 'gm', hidden: !!t.hidden }));
      const forGm = { type: 'sync_tokens', tokens: state.tokens };
      // Cada jugador conserva su(s) propia(s) ficha(s) aunque estén
      // ocultas para el resto (ver filterStateForRole) — por eso el
      // filtro de "player" se calcula por destinatario, no una sola
      // vez para todos.
      const forPlayer = (recipientId) => ({
        type: 'sync_tokens',
        tokens: state.tokens.filter(t => !t.hidden || t.owner === recipientId),
      });
      return { gm: forGm, player: forPlayer, echo: false };
    }

    case 'sync_objects': {
      if (sender.role !== 'gm') return null;
      const incoming = Array.isArray(action.objects) ? action.objects : [];
      state.objects = incoming.map(o => ({ ...o, hidden: !!o.hidden }));
      const forPlayers = { type: 'sync_objects', objects: state.objects.filter(o => !o.hidden) };
      const forGm = { type: 'sync_objects', objects: state.objects };
      return { gm: forGm, player: forPlayers, echo: false };
    }

    case 'add_token': {
      const token = action.token;
      if (!token || !token.id) return null;
      if (state.tokens.some(t => t.id === token.id)) return null;
      const canonical = sanitizeIncomingToken(token, sender);
      state.tokens.push(canonical);
      const gmOut = { type: 'add_token', token: canonical };
      // Para el resto de jugadores, una ficha creada oculta no existe
      // todavía; pero para su propio dueño (si la creó ya oculta) sí
      // existe desde el primer instante — la visibilidad nunca decide
      // si el dueño tiene o no su ficha.
      const playerOut = (recipientId) => (canonical.hidden && recipientId !== canonical.owner) ? null : gmOut;
      return { gm: gmOut, player: playerOut, echo: true };
    }

    case 'update_token': {
      const t = state.tokens.find(tk => tk.id === action.id);
      if (!t) return null;
      if (sender.role === 'player' && t.owner !== sender.id) return null;
      const patch = { ...(action.patch || {}) };
      delete patch.id;
      if (sender.role !== 'gm') {
        delete patch.owner;
        // `hidden` SÍ se permite aquí para jugadores: ya se validó arriba
        // que solo pueden tocar su propia ficha (t.owner === sender.id),
        // así que un jugador puede ocultar/mostrar su propio personaje
        // (p. ej. para representar sigilo), pero nunca el de otro.
        if (patch.type === 'enemy') patch.type = 'pc';
      }
      const wasHidden = !!t.hidden;
      Object.assign(t, patch);
      const nowHidden = !!t.hidden;
      const owner = t.owner;

      const gmOut = { type: 'update_token', id: action.id, patch };

      // IMPORTANTE (bug de control al ocultar fichas): visibilidad y
      // propiedad/control son dos estados independientes. Para
      // cualquier jugador que NO sea el dueño, ocultar/mostrar sigue
      // representándose como delete_token/add_token (su cliente nunca
      // debe tener en Store.tokens una ficha ajena oculta, y como
      // nunca la tuvo mientras estaba oculta, un simple update_token
      // no le serviría de nada si vuelve a mostrarse: necesita el
      // token completo vía add_token). Pero para el DUEÑO, su propia
      // ficha nunca "deja de existir" en su tablero por ocultarla (ver
      // tokens.js: se sigue viendo, atenuada, como recordatorio) — así
      // que siempre recibe un update_token normal, nunca un
      // delete_token/add_token que se llevaría por delante t.owner (y
      // con él, canEditToken) de su lado del cliente. Esto es lo que
      // garantiza que, al volver a mostrarla, el dueño recupere el
      // control de inmediato: su copia local nunca perdió el token ni
      // su `owner`.
      let otherPlayerOut;
      if (wasHidden && !nowHidden) otherPlayerOut = { type: 'add_token', token: { ...t } };
      else if (!wasHidden && nowHidden) otherPlayerOut = { type: 'delete_token', id: action.id };
      else if (nowHidden) otherPlayerOut = null; // ya estaba oculta y sigue oculta: el no-dueño nunca la tuvo, nada que enviarle
      else otherPlayerOut = { type: 'update_token', id: action.id, patch };
      const ownerOut = { type: 'update_token', id: action.id, patch };

      const playerOut = (recipientId) => (recipientId === owner ? ownerOut : otherPlayerOut);
      return { gm: gmOut, player: playerOut, echo: true };
    }

    case 'delete_token': {
      const idx = state.tokens.findIndex(tk => tk.id === action.id);
      if (idx === -1) return null;
      const t = state.tokens[idx];
      if (sender.role === 'player' && t.owner !== sender.id) return null;
      const owner = t.owner;
      state.tokens.splice(idx, 1);
      const gmOut = { type: 'delete_token', id: action.id };
      // El dueño siempre debe enterarse de que su ficha fue borrada
      // (p.ej. si es el GM quien la elimina) esté oculta o no; otros
      // jugadores solo si ya la veían.
      const playerOut = (recipientId) => (recipientId === owner ? gmOut : (t.hidden ? null : gmOut));
      return { gm: gmOut, player: playerOut, echo: true };
    }

    case 'move_token': {
      const t = state.tokens.find(tk => tk.id === action.id);
      if (!t) return null;
      if (sender.role === 'player' && t.owner !== sender.id) return null;
      t.x = action.x;
      t.y = action.y;
      const owner = t.owner;
      // El dueño sigue viendo (y por tanto necesita seguir
      // sincronizando la posición de) su propia ficha aunque esté
      // oculta para los demás.
      const playerOut = (recipientId) => (t.hidden && recipientId !== owner) ? null : action;
      return { gm: action, player: playerOut, echo: false };
    }

    case 'add_object': {
      const object = action.object;
      if (!object || !object.id) return null;
      if (state.objects.some(o => o.id === object.id)) return null;
      const canonical = sanitizeIncomingObject(object);
      state.objects.push(canonical);
      const out = { type: 'add_object', object: canonical };
      return { gm: out, player: out, echo: true };
    }

    case 'update_object': {
      const o = state.objects.find(ob => ob.id === action.id);
      if (!o) return null;
      const patch = { ...(action.patch || {}) };
      delete patch.id;
      const wasHidden = !!o.hidden;
      Object.assign(o, patch);
      const nowHidden = !!o.hidden;

      const gmOut = { type: 'update_object', id: action.id, patch };
      let playerOut;
      if (wasHidden && !nowHidden) {
        playerOut = { type: 'add_object', object: { ...o } };
      } else if (!wasHidden && nowHidden) {
        playerOut = { type: 'delete_object', id: action.id };
      } else if (nowHidden) {
        playerOut = null;
      } else {
        playerOut = { type: 'update_object', id: action.id, patch };
      }
      return { gm: gmOut, player: playerOut, echo: true };
    }

    case 'delete_object': {
      const idx = state.objects.findIndex(ob => ob.id === action.id);
      if (idx === -1) return null;
      const o = state.objects[idx];
      const wasHidden = !!o.hidden;
      state.objects.splice(idx, 1);
      const gmOut = { type: 'delete_object', id: action.id };
      const playerOut = wasHidden ? null : gmOut;
      return { gm: gmOut, player: playerOut, echo: true };
    }

    case 'move_object': {
      const o = state.objects.find(ob => ob.id === action.id);
      if (!o) return null;
      o.x = action.x;
      o.y = action.y;
      const playerOut = o.hidden ? null : action;
      return { gm: action, player: playerOut, echo: false };
    }

    case 'roll_dice':
      return { gm: action, player: action, echo: false };

    case 'sync_screen': {
      // `rev` sube en cada emisión: le permite al cliente distinguir
      // "el GM volvió a mostrar lo mismo" de "esto es el mismo estado
      // que ya tenía", que es lo que hace que un panel cerrado a mano
      // por un jugador vuelva a abrirse cuando el GM lo muestra de
      // nuevo (ver applyScreenState en screen.js).
      const prevRev = (state.screen && state.screen.rev) || 0;
      state.screen = {
        visible: !!action.visible,
        image: typeof action.image === 'string' ? action.image : null,
        title: String(action.title || '').slice(0, 200),
        text: String(action.text || '').slice(0, 2000),
        rev: prevRev + 1,
      };
      const outScreen = { type: 'sync_screen', ...state.screen };
      return { gm: outScreen, player: outScreen, echo: false };
    }

    case 'sync_music': {
      const queue = Array.isArray(action.queue)
        ? action.queue.slice(0, MUSIC_QUEUE_MAX).map(sanitizeIncomingMusicTrack).filter(Boolean)
        : [];
      const currentIndex = Number.isInteger(action.currentIndex) && action.currentIndex >= -1 && action.currentIndex < queue.length
        ? action.currentIndex : -1;
      const volume = (typeof action.volume === 'number' && isFinite(action.volume))
        ? Math.max(0, Math.min(100, Math.round(action.volume))) : 70;
      const playing = !!action.playing && currentIndex !== -1;
      const positionSec = (typeof action.positionSec === 'number' && action.positionSec >= 0) ? action.positionSec : 0;
      state.music = {
        queue, currentIndex, volume, playing, positionSec,
        // Siempre el reloj del servidor, no el del GM (ver defaultState arriba).
        startedAt: playing ? Date.now() : null,
      };
      const out = { type: 'sync_music', ...state.music };
      return { gm: out, player: out, echo: false };
    }

    default:
      return null;
  }
}

// Heartbeat: en móviles (backgrounding de la pestaña/app, cambio de
// wifi a datos, etc.) el socket puede quedar "zombi" -- el navegador
// no siempre dispara 'close' cuando la red realmente muere. Cada
// conexión debe responder a un 'ping' con un 'pong' (esto lo hace el
// navegador automáticamente a nivel de protocolo, no requiere código
// en el cliente).
//
// A propósito, la tolerancia es MUY alta (15 minutos sin un solo
// pong): mientras alguien narra y nadie toca nada, o el teléfono se
// queda en segundo plano throttleado por el sistema operativo, no
// debe pasar nada. La única forma de salir de la sala es el botón
// "Salir" o pasarse de verdad más de 15 minutos sin que el navegador
// responda un solo ping — lo que en la práctica es "esta conexión ya
// no existe".
const HEARTBEAT_INTERVAL_MS = 30000;
const HEARTBEAT_TIMEOUT_MS = 15 * 60 * 1000;
const heartbeatInterval = setInterval(() => {
  const now = Date.now();
  wss.clients.forEach(ws => {
    if (now - (ws.lastPongAt || 0) > HEARTBEAT_TIMEOUT_MS) {
      ws.terminate();
      return;
    }
    try { ws.ping(); } catch (e) {}
  });
}, HEARTBEAT_INTERVAL_MS);
wss.on('close', () => clearInterval(heartbeatInterval));

wss.on('connection', ws => {
  let roomId = null;
  let clientId = null;

  ws.lastPongAt = Date.now();
  ws.on('pong', () => { ws.lastPongAt = Date.now(); });

  ws.on('message', raw => {
    let msg;
    try {
      msg = JSON.parse(raw);
    } catch (e) {
      return;
    }

    if (msg.type === 'create_room') {
      const name = normalizeName(msg.name);
      const secret = String(msg.clientSecret || '').slice(0, 100);
      if (!secret) { send(ws, { type: 'error', message: 'Error interno, recarga la página.' }); return; }
      if (!name) { send(ws, { type: 'error', message: 'Ingresa un nombre para el GM.' }); return; }

      roomId = makeRoomId();
      clientId = makeClientId();
      const room = { state: defaultState(), clients: new Map(), gmSecret: secret };
      room.clients.set(clientId, { ws, name, role: 'gm', id: clientId, secret });
      rooms.set(roomId, room);
      send(ws, {
        type: 'joined',
        roomId,
        role: 'gm',
        clientId,
        myName: name,
        state: room.state,
        players: playersList(room),
      });
      return;
    }

    // Une (o reconecta) a la sala. El rol no lo elige quien se conecta:
    // si el `clientSecret` coincide con el de la creación de la sala,
    // es el GM reclamando su lugar; si no, entra como jugador (y su
    // nombre debe ser único en la sala, salvo que sea esta misma
    // pestaña reconectando).
    if (msg.type === 'join_room') {
      const requestedId = String(msg.roomId || '').toUpperCase();
      const room = rooms.get(requestedId);
      if (!room) { send(ws, { type: 'error', message: 'Sala no encontrada. Verifica el código.' }); return; }

      const secret = String(msg.clientSecret || '').slice(0, 100);
      if (!secret) { send(ws, { type: 'error', message: 'Error interno, recarga la página.' }); return; }
      const name = normalizeName(msg.name);
      if (!name) { send(ws, { type: 'error', message: 'Ingresa un nombre.' }); return; }

      const isGm = room.gmSecret === secret;
      const nameLower = name.toLowerCase();
      const nameTaken = Array.from(room.clients.values())
        .some(c => c.secret !== secret && c.name.trim().toLowerCase() === nameLower);
      if (nameTaken) {
        send(ws, { type: 'error', message: 'Ese nombre ya está en uso en esta sala. Elige otro.' });
        return;
      }

      if (room.deleteTimer) { clearTimeout(room.deleteTimer); room.deleteTimer = null; }
      const reusedClientId = dropExistingConnection(room, secret);

      clientId = reusedClientId || makeClientId();
      roomId = requestedId;
      const role = isGm ? 'gm' : 'player';
      room.clients.set(clientId, { ws, name, role, id: clientId, secret });
      send(ws, {
        type: 'joined',
        roomId,
        role,
        clientId,
        myName: name,
        state: filterStateForRole(room.state, role, clientId),
        players: playersList(room),
      });
      broadcastPlayers(room);
      return;
    }

    if (msg.type === 'action') {
      if (!roomId || !clientId) return;
      const room = rooms.get(roomId);
      if (!room) return;
      const sender = room.clients.get(clientId);
      if (!sender) return;
      const actionType = msg.action && msg.action.type;
      if (sender.role === 'player' && GM_ONLY.has(actionType)) return;

      const result = applyAction(room.state, msg.action, sender);
      if (!result) return;

      room.clients.forEach((c, id) => {
        const isSender = id === clientId;
        if (isSender && !result.echo) return;
        // result.player puede ser un payload fijo (igual para todos
        // los jugadores) o una función (recipientId) => payload,
        // cuando la respuesta depende de quién es el dueño de la
        // ficha afectada (ver casos de tokens más arriba).
        let payload;
        if (c.role === 'gm') payload = result.gm;
        else payload = typeof result.player === 'function' ? result.player(id) : result.player;
        if (!payload) return;
        send(c.ws, { type: 'action', action: payload, from: sender.name });
      });
      return;
    }
  });

  ws.on('close', () => {
    if (!roomId || !clientId) return;
    const room = rooms.get(roomId);
    if (!room) return;
    room.clients.delete(clientId);
    if (room.clients.size === 0) {
      if (room.deleteTimer) clearTimeout(room.deleteTimer);
      room.deleteTimer = setTimeout(() => {
        const r = rooms.get(roomId);
        if (r && r.clients.size === 0) rooms.delete(roomId);
      }, ROOM_EMPTY_GRACE_MS);
    } else {
      broadcastPlayers(room);
    }
  });
});

const PORT = process.env.PORT || 3000;
server.listen(PORT, () => {
  console.log('Vulkan Virtual Tabletop (online) escuchando en el puerto ' + PORT);
});
