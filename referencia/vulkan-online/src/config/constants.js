// ============================================================
// constants.js — Configuración central de entorno.
//
// Ningún otro módulo debe construir una URL de WebSocket a mano:
// todos pasan por aquí. Así, cambiar de puerto, dominio o esquema de
// despliegue es un cambio en un único archivo.
// ============================================================

// En desarrollo, Vite sirve el frontend (puerto 5173 por defecto) y
// el servidor Express/WS corre aparte (puerto 3000, ver server.js).
export const IS_DEV = import.meta.env.DEV;

export const BACKEND_PORT = 3000;

export function getWsUrl() {
  const proto = location.protocol === 'https:' ? 'wss' : 'ws';
  if (IS_DEV) return `${proto}://${location.hostname}:${BACKEND_PORT}`;
  return `${proto}://${location.host}`;
}

// Rutas de páginas: landing (elegir sala), pantalla de carga, tablero
// y creador de hoja de personaje. Centralizado igual que antes para
// no repetir strings.
export const ROUTES = {
  home: '/index.html',
  loading: '/loading.html',
  board: '/board.html',
  character: '/character.html',
};

// ============================================================
// Clases de D&D 5e con marco decorativo propio.
//
// Cada clase tiene un PNG transparente en /public/class-frames/
// (arte tipo "moldura" que se superpone sobre el retrato).
//
// Estos marcos son EXCLUSIVOS del retrato de la barra de personajes
// (ver playerBar.js / PLAYER_BAR_FRAMES). Las fichas/tokens del
// tablero (tokens.js) nunca los usan — solo muestran su imagen, sin
// ningún marco de clase.
// ============================================================
export const CLASS_FRAMES = {
  guerrero: { label: 'Guerrero', frame: '/class-frames/guerrero.png' },
  brujo: { label: 'Brujo', frame: '/class-frames/brujo.png' },
  barbaro: { label: 'Bárbaro', frame: '/class-frames/barbaro.png' },
  paladin: { label: 'Paladín', frame: '/class-frames/paladin.png' },
  bardo: { label: 'Bardo', frame: '/class-frames/bardo.png' },
  druida: { label: 'Druida', frame: '/class-frames/druida.png' },
  explorador: { label: 'Explorador', frame: '/class-frames/explorador.png' },
  mago: { label: 'Mago', frame: '/class-frames/mago.png' },
  picaro: { label: 'Pícaro', frame: '/class-frames/picaro.png' },
  hechicero: { label: 'Hechicero', frame: '/class-frames/hechicero.png' },
  clerigo: { label: 'Clérigo', frame: '/class-frames/clerigo.png' },
  monje: { label: 'Monje', frame: '/class-frames/monje.png' },
};

// Todas las clases reconocidas por la app (para detectar la clase a
// partir de texto libre y para mostrar su nombre). Coincide con
// CLASS_FRAMES ya que, desde esta actualización, todas las clases
// con marco lo usan únicamente en la barra de jugador.
export const ALL_CLASSES = CLASS_FRAMES;

// Marcos disponibles para la barra de jugador: todas las clases de
// CLASS_FRAMES. Los tokens del tablero (tokens.js) NO importan esto
// ni ningún otro objeto de marcos — no aplican marco de clase.
export const PLAYER_BAR_FRAMES = CLASS_FRAMES;

// Marco neutral/base de la barra de jugador: se usa como estado
// predeterminado cuando no hay personaje cargado, todavía no se
// pudo determinar su clase, o la clase no tiene marco registrado.
// Nunca se elige un marco de clase al azar como alternativa.
export const NEUTRAL_FRAME = '/class-frames/neutral.png';

// Intenta reconocer una clase a partir de texto libre (p.ej. el
// campo "Clase y Nivel" de la hoja de personaje: "Mago 3"). Devuelve
// la clave de ALL_CLASSES o null si no reconoce ninguna.
export function detectClassKey(text) {
  if (!text) return null;
  const norm = text.toString()
    .toLowerCase()
    .normalize('NFD').replace(/[\u0300-\u036f]/g, ''); // quita acentos
  for (const key of Object.keys(ALL_CLASSES)) {
    const plain = key.normalize('NFD').replace(/[\u0300-\u036f]/g, '');
    if (norm.includes(plain)) return key;
  }
  return null;
}
