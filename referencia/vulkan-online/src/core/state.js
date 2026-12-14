// ============================================================
// state.js — Estado centralizado de la aplicación
// Un único objeto mutable que todos los módulos leen/escriben.
// Mantenerlo aquí evita variables globales dispersas y hace que
// cada módulo dependa de una única fuente de verdad.
// ============================================================

export const Store = {
  // ---- Cámara / viewport ----
  zoom: 1,
  panX: 0,
  panY: 0,
  MIN_ZOOM: 0.1,
  MAX_ZOOM: 6,
  mode: 'move', // 'move' | 'ruler' | 'draw'

  // ---- Mundo / mapa ----
  gridPx: 70,
  metersPerSquare: 1.52,
  gridVisible: true,
  gridColor: '#3EEDE7',
  worldW: 2000,
  worldH: 1400,
  naturalMapW: 2000,
  naturalMapH: 1400,

  // ---- Fichas ----
  tokens: [],
  selectedTokenId: null,
  tokenIdSeq: 1,

  // ---- Objetos ----
  objects: [],
  selectedObjectId: null,
  objectIdSeq: 1,

  // ---- Dibujo libre ----
  drawnLines: [],

  // ---- Formas tácticas (círculo/cuadrado/rectángulo/triángulo) ----
  shapes: [],
  selectedShapeId: null,
  shapeIdSeq: 1,

  // ---- Niebla de guerra (fog of war) ----
  // El GM "pinta" con un pincel circular qué zonas del mapa pueden ver
  // los jugadores. fogRegions es la secuencia de trazos (en el orden
  // en que se pintaron): cada uno revela ('reveal') o vuelve a tapar
  // ('cover') un círculo del mapa; se renderizan en ese mismo orden,
  // así que un "cover" pintado después puede volver a ocultar una
  // zona revelada antes (ver fog.js).
  fogEnabled: false,
  fogRegions: [], // { id, op: 'reveal' | 'cover', cx, cy, r } — coords de mundo
  fogBrushSize: 90, // radio del pincel, en px de mundo
  fogRegionIdSeq: 1,
  fogOpacity: 1, // 0..1 — opacidad de la niebla "Oculta" (ver fog.js)

  // Tipo de niebla visual asociado al mapa actual (ver fog.js).
  // 'none'    -> sin ningún efecto de niebla.
  // 'hidden'  -> capa opaca (textura "Niebla Oculta") que oculta lo no
  //              descubierto; usa la misma lógica de fogRegions de arriba.
  // 'ambient' -> capa semitransparente (textura "Niebla Ambiente") de
  //              solo ambientación, no oculta información a nadie.
  // fogEnabled se mantiene en paralelo (= fogType === 'hidden') solo
  // por compatibilidad con mesas/guardados antiguos.
  fogType: 'none',

  // ---- Dados ----
  diceSelection: {},

  // ---- Pantalla (panel de presentación del GM, ver screen.js) ----
  // El GM sube una imagen + un título y la muestra a toda la sala.
  // `screenVisible` es lo que decidió el GM; `screenDismissedRev`
  // guarda qué revisión cerró este jugador por su cuenta, para que el
  // cierre local no se deshaga con cada resincronización pero SÍ
  // vuelva a abrirse si el GM muestra algo nuevo.
  screenVisible: false,
  screenImage: null,
  screenTitle: '',
  screenText: '',
  screenRev: 0,
  screenDismissedRev: -1,

  // ---- Música (reproductor del GM, YouTube — ver music.js) ----
  // Cola compartida: el GM la controla, todos los conectados la
  // escuchan. `musicStartedAt` es el timestamp (reloj del servidor,
  // ver server.js) desde el que se cuenta `musicPositionSec` mientras
  // `musicPlaying` es true; con ambos, cualquier cliente puede
  // calcular en qué segundo de la pista actual debería estar sonando
  // en este instante, sin depender de un stream de audio del server
  // (cada cliente reproduce su propio player de YouTube en paralelo).
  musicQueue: [], // { id, videoId, title }
  musicCurrentIndex: -1,
  musicPlaying: false,
  musicVolume: 70, // 0-100, lo decide el GM para todos
  musicPositionSec: 0,
  musicStartedAt: null,
  musicIdSeq: 1,

  // ---- Paneles (layout) ----
  leftOpen: true,
  rightOpen: true,

  // ---- Multijugador ----
  ws: null,
  isOnline: false,
  myRole: 'offline', // 'offline' | 'gm' | 'player'
  myClientId: null,
  myName: '',
  currentRoomCode: null,
  playersInRoom: [],

  // ---- Reconexión automática (ver services/network.js) ----
  _reconnectPayload: null,
  _reconnectAttempts: 0,
  _reconnectSince: null,
  _reconnectTimer: null,
  _manualLeave: false,
  _fatalError: false,
};

// Colores fijos por tipo de ficha. Se mantienen semánticamente
// distintos (funcionales, no solo decorativos) para que el tipo de
// ficha siga siendo reconocible de un vistazo sobre la paleta nueva.
export const TYPE_COLORS = {
  pc: '#3EEDE7',
  npc: '#B592F2',
  enemy: '#FF5C7A',
};

export function isMobile() {
  return window.matchMedia('(max-width: 860px)').matches;
}

export function canEditToken(t) {
  if (Store.myRole === 'offline' || Store.myRole === 'gm') return true;
  return t.owner === Store.myClientId;
}
