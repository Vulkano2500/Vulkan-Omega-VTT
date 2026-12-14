// ============================================================
// music.js — Reproductor de música del GM (YouTube)
//
// El GM arma una cola de enlaces de YouTube, decide el volumen y
// puede saltar de una pista a otra; ese estado se retransmite a
// todos los conectados (ver netSendMusic en services/network.js y
// el caso 'sync_music' en server.js) y CADA cliente —GM y
// jugadores por igual— reproduce su propio reproductor de YouTube
// oculto (invisible, solo audio) en paralelo. No hay streaming de
// audio real desde el servidor: lo que viaja es el estado (qué
// pista, en qué segundo, reproduciendo o en pausa, a qué volumen) y
// cada navegador sintoniza su copia del video de YouTube a ese mismo
// punto (ver applyMusicStateToPlayer más abajo).
//
// Solo el GM ve la ventana "Música" (gmMenu.js/gmWindows.js ya la
// ocultan para jugadores, igual que Mapa/Objetos/Niebla), así que
// las funciones de esta sección no necesitan comprobar el rol: si se
// llaman es porque quien las llama es el GM. El reproductor oculto en
// sí, en cambio, se inicializa para CUALQUIER rol, porque todos deben
// poder escuchar.
// ============================================================

import { Store } from '../../core/state.js';
import { el } from '../../core/dom.js';
import { escapeHtml, clamp } from '../../utils/helpers.js';
import { bindSizeTriple } from '../../utils/uiControls.js';
import { netSendMusic } from '../../services/network.js';

// ---------- Extraer el ID de video de un enlace de YouTube ----------
// Soporta youtube.com/watch?v=, youtu.be/, /shorts/, /embed/ y
// music.youtube.com, con o sin parámetros extra (?t=, &list=, etc.).
export function extractYoutubeId(rawUrl) {
  const s = String(rawUrl || '').trim();
  if (!s) return null;

  const patterns = [
    /(?:youtube\.com|music\.youtube\.com)\/watch\?(?:.*&)?v=([\w-]{11})/,
    /youtu\.be\/([\w-]{11})/,
    /youtube\.com\/shorts\/([\w-]{11})/,
    /youtube\.com\/embed\/([\w-]{11})/,
    /youtube\.com\/live\/([\w-]{11})/,
  ];
  for (const p of patterns) {
    const m = s.match(p);
    if (m) return m[1];
  }
  // Alguien puede pegar directamente el ID de 11 caracteres, sin URL.
  if (/^[\w-]{11}$/.test(s)) return s;
  return null;
}

// Título vía oEmbed público de YouTube: no requiere API key. Si falla
// (sin conexión, video privado/eliminado, bloqueo de red), se usa el
// propio ID como título de respaldo — la pista sigue siendo
// funcional, solo se ve menos prolija en la lista.
async function fetchYoutubeTitle(videoId) {
  try {
    const oembedUrl = `https://www.youtube.com/oembed?url=${encodeURIComponent('https://www.youtube.com/watch?v=' + videoId)}&format=json`;
    const res = await fetch(oembedUrl);
    if (!res.ok) throw new Error('oEmbed no disponible');
    const data = await res.json();
    return (data && data.title) ? String(data.title).slice(0, 200) : videoId;
  } catch (e) {
    return videoId;
  }
}

function clampVol(v) {
  const n = Math.round(Number(v));
  return isNaN(n) ? 70 : clamp(n, 0, 100);
}

function setMusicStatus(text, isError) {
  if (!el.musicStatus) return;
  el.musicStatus.textContent = text || '';
  el.musicStatus.style.color = isError ? 'var(--danger)' : '';
}

function currentTrack() {
  if (Store.musicCurrentIndex < 0 || Store.musicCurrentIndex >= Store.musicQueue.length) return null;
  return Store.musicQueue[Store.musicCurrentIndex];
}

// Segundo estimado en el que debería estar la pista actual AHORA,
// según el último estado conocido (propio o recibido por red).
function computeExpectedPositionSec() {
  if (!Store.musicPlaying || !Store.musicStartedAt) return Store.musicPositionSec;
  const elapsed = (Date.now() - Store.musicStartedAt) / 1000;
  return Math.max(0, Store.musicPositionSec + elapsed);
}

// ============================================================
// Player de YouTube oculto (uno por pestaña, compartido por todos
// los roles)
// ============================================================
let ytPlayer = null;
let ytReady = false;
let lastLoadedVideoId = null;
let ytApiPromise = null;
let unmuteTimer = null;

function loadYoutubeApi() {
  if (window.YT && window.YT.Player) return Promise.resolve(window.YT);
  if (ytApiPromise) return ytApiPromise;
  ytApiPromise = new Promise((resolve) => {
    let poll = null;
    const finish = (YT) => { if (poll) clearInterval(poll); resolve(YT); };
    const prevReady = window.onYouTubeIframeAPIReady;
    window.onYouTubeIframeAPIReady = function () {
      if (typeof prevReady === 'function') prevReady();
      finish(window.YT);
    };
    // El <script src="https://www.youtube.com/iframe_api"> ya está en
    // board.html (estático, a propósito — ver comentario ahí). Si por
    // lo que sea no llegó a estar (por ejemplo alguien corre este
    // módulo fuera de ese HTML), se agrega dinámicamente como
    // respaldo, aunque un bloqueador que filtre youtube.com también
    // va a filtrar esto.
    if (!document.querySelector('script[src="https://www.youtube.com/iframe_api"]')) {
      const tag = document.createElement('script');
      tag.src = 'https://www.youtube.com/iframe_api';
      document.head.appendChild(tag);
    }
    // Sondeo de respaldo: algunos bloqueadores dejan pasar el script
    // pero interfieren con el callback global `onYouTubeIframeAPIReady`
    // (lo despojan, o lo pisan). Si `window.YT` aparece igual, no hace
    // falta esperar a que se dispare ese callback.
    poll = setInterval(() => {
      if (window.YT && window.YT.Player) finish(window.YT);
    }, 300);
    // Si de verdad está bloqueado, no tiene sentido sondear para
    // siempre: se corta a los 60s (el aviso de "no se pudo cargar" ya
    // se muestra a los 8s, esto es solo para no dejar un timer colgado).
    setTimeout(() => { if (poll) clearInterval(poll); }, 60000);
  });
  return ytApiPromise;
}

function safeGetCurrentTime() {
  try { return ytPlayer.getCurrentTime() || 0; } catch (e) { return 0; }
}

function safeIsMuted() {
  try { return !!ytPlayer.isMuted(); } catch (e) { return false; }
}

function showUnmuteButton() {
  if (el.musicUnmuteBtn) el.musicUnmuteBtn.classList.remove('hidden');
}
function hideUnmuteButton() {
  if (el.musicUnmuteBtn) el.musicUnmuteBtn.classList.add('hidden');
}

// Fuerza sonido audible: pisa cualquier mute que haya puesto el propio
// navegador para permitir el autoplay silencioso.
function forceUnmuteAndPlay() {
  if (!ytPlayer) return;
  try {
    ytPlayer.unMute();
    ytPlayer.setVolume(clampVol(Store.musicVolume));
    if (Store.musicPlaying) ytPlayer.playVideo();
  } catch (e) { /* ignore */ }
  hideUnmuteButton();
}

// Los navegadores bloquean el AUDIO del autoplay si la pestaña no tuvo
// todavía una interacción directa del usuario — pero en muchos casos
// no bloquean el video en sí, sino que lo dejan sonar MUTEADO
// automáticamente (con lo cual el player queda en estado "reproduciendo"
// igual, y por eso no alcanza con mirar solo el estado de play/pausa:
// hay que revisar también si está muteado). Si detecta cualquiera de
// los dos casos, muestra un botón para que cualquiera (GM o jugador)
// lo destrabe con un click real.
function armUnmuteFallback() {
  if (unmuteTimer) clearTimeout(unmuteTimer);
  unmuteTimer = setTimeout(() => {
    if (!ytPlayer) return;
    let state;
    try { state = ytPlayer.getPlayerState(); } catch (e) { state = -1; }
    if (state !== 1 /* YT.PlayerState.PLAYING */ || safeIsMuted()) showUnmuteButton();
    else hideUnmuteButton();
  }, 1200);
}

// Primer click/tecla en CUALQUIER parte de la página: si para ese
// momento la música debería estar sonando y el navegador la dejó
// muteada, aprovecha ese gesto real del usuario para destrabarla sin
// que haga falta que encuentre el botón flotante. Se deja el listener
// puesto (no "once") porque es inofensivo y actúa como red de
// seguridad ante cualquier cambio de pista futuro.
let audioUnlockAttached = false;
function attachAudioUnlockListener() {
  if (audioUnlockAttached) return;
  audioUnlockAttached = true;
  const tryUnlock = () => {
    if (ytPlayer && Store.musicPlaying && safeIsMuted()) forceUnmuteAndPlay();
  };
  ['pointerdown', 'keydown'].forEach(evt => document.addEventListener(evt, tryUnlock, { passive: true }));
}

// Traduce "no arrancó" al motivo concreto, usando las marcas que deja
// el <script> de board.html. Son tres situaciones muy distintas y
// cada una se arregla de una forma diferente, así que decir solo
// "no se pudo cargar" obliga al usuario a adivinar.
function describeYtFailure() {
  if (window.__ytScriptBlocked) {
    return 'El archivo de YouTube fue bloqueado antes de descargarse. Es un bloqueador o un filtro de red: en Brave, tocá el ícono del león junto a la barra de direcciones y poné los Shields en "abajo" para este sitio; si usás uBlock/AdBlock, permití youtube.com acá. Si estás en una red de trabajo o con DNS filtrado, puede estar bloqueado a ese nivel.';
  }
  if (!window.__ytScriptLoaded) {
    return 'No se pudo descargar el reproductor de YouTube (la petición no llegó a completarse). Revisá la conexión a internet, o si hay un proxy/VPN/DNS filtrando youtube.com.';
  }
  // El script sí se descargó, pero la API nunca terminó de
  // inicializarse: típicamente el bloqueador dejó pasar el primer
  // archivo y frenó el segundo (www-widgetapi.js), o el navegador
  // está bloqueando el almacenamiento que la API necesita.
  return 'El reproductor de YouTube se descargó pero no terminó de iniciarse. Suele pasar cuando el bloqueador deja pasar el primer archivo y frena el resto, o cuando el navegador bloquea cookies/almacenamiento de youtube.com. Probá bajando los Shields de Brave para este sitio y recargá la página.';
}

function ensurePlayer() {
  if (ytPlayer || !el.musicPlayerContainer) return;
  attachAudioUnlockListener();

  // Si la API de YouTube tarda demasiado (o directamente no carga
  // porque algo la está bloqueando: firewall, adblocker, sin
  // conexión), que quede un aviso visible en vez de fallar en
  // silencio sin dar ninguna pista de qué pasó.
  const apiTimeout = setTimeout(() => {
    if (!ytReady) setMusicStatus(describeYtFailure(), true);
  }, 8000);

  loadYoutubeApi().then((YT) => {
    if (ytPlayer || !el.musicPlayerContainer) return; // por si se llamó dos veces mientras cargaba
    ytPlayer = new YT.Player(el.musicPlayerContainer, {
      // Medidas reales (no 1x1): con un tamaño degenerado el
      // reproductor de YouTube a veces no llega a inicializarse ni a
      // disparar onReady. Lo que lo mantiene fuera de la vista es el
      // contenedor (#musicPlayerWrap en board.html), no el tamaño.
      height: '180',
      width: '320',
      playerVars: {
        autoplay: 0, controls: 0, disablekb: 1, fs: 0,
        modestbranding: 1, rel: 0, playsinline: 1,
        enablejsapi: 1, origin: window.location.origin,
      },
      events: {
        onReady: () => { clearTimeout(apiTimeout); ytReady = true; applyMusicStateToPlayer(); },
        onStateChange: (ev) => {
          if (ev.data === 1 /* PLAYING */) {
            if (safeIsMuted()) showUnmuteButton(); else hideUnmuteButton();
          }
          // El auto-avance de fin de pista lo decide SOLO el GM (si lo
          // decidiera cada cliente por su cuenta, cada uno saltaría de
          // pista en un momento distinto y la cola se desincronizaría).
          if (ev.data === 0 /* ENDED */ && Store.myRole === 'gm') nextTrack();
        },
        onError: (ev) => {
          console.error('[música] Error del reproductor de YouTube:', ev && ev.data);
          setMusicStatus('No se pudo reproducir ese video (puede estar bloqueado, ser privado o haber sido eliminado).', true);
          if (Store.myRole === 'gm') nextTrack();
        },
      },
    });
  }).catch((err) => {
    clearTimeout(apiTimeout);
    console.error('[música] No se pudo cargar la API de YouTube:', err);
    setMusicStatus(describeYtFailure(), true);
  });
}

// Aplica el estado actual de Store (propio o recién recibido por red)
// al player de YouTube real: qué pista, en qué segundo, sonando o en
// pausa, a qué volumen. Es el único lugar que toca el player, así que
// tanto las acciones locales del GM como los mensajes remotos pasan
// por acá (ver applyRemoteAction en network.js).
export function applyMusicStateToPlayer() {
  updateNowPlayingUI();
  if (!ytPlayer || !ytReady) return; // se aplicará solo en onReady

  const track = currentTrack();
  if (!track) {
    try { ytPlayer.stopVideo(); } catch (e) { /* ignore */ }
    lastLoadedVideoId = null;
    hideUnmuteButton();
    return;
  }

  try { ytPlayer.setVolume(clampVol(Store.musicVolume)); } catch (e) { /* ignore */ }
  const targetSec = computeExpectedPositionSec();

  if (track.videoId !== lastLoadedVideoId) {
    lastLoadedVideoId = track.videoId;
    if (Store.musicPlaying) {
      try { ytPlayer.unMute(); } catch (e) { /* ignore */ }
      // A propósito NO se usa la forma "objeto" ({videoId, startSeconds}):
      // en este reproductor terminaba armando la URL de embed con el
      // objeto entero convertido a texto ("[object Object]") en vez de
      // extraerle el videoId, así que nunca cargaba un video real. La
      // forma de argumentos posicionales es la que de verdad funciona.
      try { ytPlayer.loadVideoById(track.videoId, targetSec); } catch (e) { /* ignore */ }
      armUnmuteFallback();
    } else {
      try { ytPlayer.cueVideoById(track.videoId, targetSec); } catch (e) { /* ignore */ }
    }
    return;
  }

  // Misma pista que ya estaba cargada: solo corregir play/pausa y
  // el desvío de posición si se acumuló demasiado (drift).
  if (Store.musicPlaying) {
    if (Math.abs(safeGetCurrentTime() - targetSec) > 2.5) {
      try { ytPlayer.seekTo(targetSec, true); } catch (e) { /* ignore */ }
    }
    try { ytPlayer.unMute(); } catch (e) { /* ignore */ }
    try { ytPlayer.playVideo(); } catch (e) { /* ignore */ }
    armUnmuteFallback();
  } else {
    try { ytPlayer.pauseVideo(); } catch (e) { /* ignore */ }
    hideUnmuteButton();
  }
}

// ============================================================
// Acciones del GM (mutan Store, aplican al player local y avisan
// al resto por red — mismo patrón que setFogType/netSendFog).
// ============================================================
export async function addTrackToQueue(rawUrl) {
  const videoId = extractYoutubeId(rawUrl);
  if (!videoId) {
    setMusicStatus('Ese enlace no parece ser un video de YouTube válido.', true);
    return;
  }
  const track = { id: 'm' + (Store.musicIdSeq++), videoId, title: videoId };
  Store.musicQueue.push(track);

  // Si la cola estaba vacía, la nueva pista arranca a sonar de una;
  // si ya había algo sonando o en pausa, solo se suma al final.
  if (Store.musicQueue.length === 1) {
    Store.musicCurrentIndex = 0;
    Store.musicPositionSec = 0;
    Store.musicStartedAt = Date.now();
    Store.musicPlaying = true;
  }

  renderMusicQueue();
  applyMusicStateToPlayer();
  netSendMusic();
  setMusicStatus('Agregada. Buscando el título…', false);

  const title = await fetchYoutubeTitle(videoId);
  track.title = title;
  renderMusicQueue();
  netSendMusic(); // reenvía la cola ya con el título resuelto
  setMusicStatus('', false);
}

export function removeTrackFromQueue(id) {
  const idx = Store.musicQueue.findIndex(t => t.id === id);
  if (idx === -1) return;
  const wasCurrent = idx === Store.musicCurrentIndex;
  Store.musicQueue.splice(idx, 1);

  if (Store.musicQueue.length === 0) {
    Store.musicCurrentIndex = -1;
    Store.musicPlaying = false;
    Store.musicPositionSec = 0;
    Store.musicStartedAt = null;
  } else if (wasCurrent) {
    // La pista que ocupaba ese lugar en la cola pasa a ser la actual
    // (o, si era la última, retrocede una); arranca desde el principio.
    Store.musicCurrentIndex = Math.min(idx, Store.musicQueue.length - 1);
    Store.musicPositionSec = 0;
    Store.musicStartedAt = Store.musicPlaying ? Date.now() : null;
  } else if (idx < Store.musicCurrentIndex) {
    Store.musicCurrentIndex -= 1;
  }

  renderMusicQueue();
  applyMusicStateToPlayer();
  netSendMusic();
}

export function moveTrack(id, dir) {
  const idx = Store.musicQueue.findIndex(t => t.id === id);
  if (idx === -1) return;
  const swapWith = idx + dir;
  if (swapWith < 0 || swapWith >= Store.musicQueue.length) return;

  const currentId = currentTrack() ? currentTrack().id : null;
  const [item] = Store.musicQueue.splice(idx, 1);
  Store.musicQueue.splice(swapWith, 0, item);
  if (currentId) Store.musicCurrentIndex = Store.musicQueue.findIndex(t => t.id === currentId);

  renderMusicQueue();
  netSendMusic();
}

export function playTrackAt(index) {
  if (index < 0 || index >= Store.musicQueue.length) return;
  Store.musicCurrentIndex = index;
  Store.musicPositionSec = 0;
  Store.musicStartedAt = Date.now();
  Store.musicPlaying = true;
  renderMusicQueue();
  applyMusicStateToPlayer();
  netSendMusic();
}

export function togglePlayPause() {
  if (Store.musicCurrentIndex === -1) {
    if (Store.musicQueue.length > 0) playTrackAt(0);
    return;
  }
  if (Store.musicPlaying) {
    Store.musicPositionSec = computeExpectedPositionSec();
    Store.musicStartedAt = null;
    Store.musicPlaying = false;
  } else {
    Store.musicStartedAt = Date.now();
    Store.musicPlaying = true;
  }
  renderMusicQueue();
  applyMusicStateToPlayer();
  netSendMusic();
}

export function nextTrack() {
  if (Store.musicQueue.length === 0) return;
  const next = Store.musicCurrentIndex + 1;
  if (next >= Store.musicQueue.length) {
    // Fin de la cola: se detiene en vez de volver al principio, para
    // no sorprender repitiendo la música sin que el GM lo haya pedido.
    Store.musicCurrentIndex = -1;
    Store.musicPlaying = false;
    Store.musicPositionSec = 0;
    Store.musicStartedAt = null;
    renderMusicQueue();
    applyMusicStateToPlayer();
    netSendMusic();
    return;
  }
  playTrackAt(next);
}

export function prevTrack() {
  if (Store.musicQueue.length === 0) return;
  const prev = Store.musicCurrentIndex - 1;
  if (prev < 0) return;
  playTrackAt(prev);
}

export function setMusicVolume(vol) {
  Store.musicVolume = clampVol(vol);
  applyMusicStateToPlayer();
  netSendMusic();
}

// ============================================================
// UI (ventana "Música", solo visible para el GM)
// ============================================================
function updateNowPlayingUI() {
  if (el.musicPlayPauseBtn) el.musicPlayPauseBtn.textContent = Store.musicPlaying ? '⏸️' : '▶️';
  if (!el.musicNowPlaying) return;
  const track = currentTrack();
  el.musicNowPlaying.textContent = track
    ? (Store.musicPlaying ? '▶️ Sonando: ' : '⏸️ En pausa: ') + track.title
    : 'Sin reproducción';
}

export function renderMusicQueue() {
  updateNowPlayingUI();
  const list = el.musicQueueList;
  if (!list) return;
  list.innerHTML = '';
  if (Store.musicQueue.length === 0) {
    list.innerHTML = '<div class="empty-msg">La cola está vacía. Pegá un enlace de YouTube arriba para empezar.</div>';
    return;
  }
  Store.musicQueue.forEach((t, i) => {
    const item = document.createElement('div');
    item.className = 'music-queue-item' + (i === Store.musicCurrentIndex ? ' active' : '');
    item.innerHTML = `
      <span class="music-queue-index">${i + 1}</span>
      <span class="name" title="${escapeHtml(t.title)}">${escapeHtml(t.title)}</span>
      <span class="music-queue-btns">
        <button type="button" class="mq-btn" data-act="up" title="Subir en la cola" aria-label="Subir en la cola">▲</button>
        <button type="button" class="mq-btn" data-act="down" title="Bajar en la cola" aria-label="Bajar en la cola">▼</button>
        <button type="button" class="mq-btn del" data-act="del" title="Quitar de la cola" aria-label="Quitar de la cola">✕</button>
      </span>`;
    item.querySelector('[data-act="up"]').addEventListener('click', (e) => { e.stopPropagation(); moveTrack(t.id, -1); });
    item.querySelector('[data-act="down"]').addEventListener('click', (e) => { e.stopPropagation(); moveTrack(t.id, 1); });
    item.querySelector('[data-act="del"]').addEventListener('click', (e) => { e.stopPropagation(); removeTrackFromQueue(t.id); });
    item.addEventListener('click', () => playTrackAt(i));
    list.appendChild(item);
  });
}

export function initMusicControls() {
  // El player oculto existe para cualquier rol: todos deben escuchar.
  ensurePlayer();

  if (el.musicAddBtn) {
    el.musicAddBtn.addEventListener('click', () => {
      const val = (el.musicUrlInput && el.musicUrlInput.value || '').trim();
      if (!val) return;
      addTrackToQueue(val);
      if (el.musicUrlInput) el.musicUrlInput.value = '';
    });
  }
  if (el.musicUrlInput) {
    el.musicUrlInput.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') { e.preventDefault(); if (el.musicAddBtn) el.musicAddBtn.click(); }
    });
  }
  if (el.musicPlayPauseBtn) el.musicPlayPauseBtn.addEventListener('click', togglePlayPause);
  if (el.musicNextBtn) el.musicNextBtn.addEventListener('click', nextTrack);
  if (el.musicPrevBtn) el.musicPrevBtn.addEventListener('click', prevTrack);

  if (el.musicDiagBtn) {
    el.musicDiagBtn.addEventListener('click', () => {
      if (ytReady && ytPlayer) {
        setMusicStatus('El reproductor está cargado y listo. Si no se escucha nada, el problema es el volumen o el bloqueo de audio del navegador, no la carga.', false);
        return;
      }
      // Reintentar sin recargar la página: si el usuario acaba de
      // bajar los Shields o de permitir youtube.com, esto lo prueba
      // en el acto. Se resetea el estado de carga para que el
      // reintento sea real y no devuelva la promesa ya fallada.
      setMusicStatus('Probando…', false);
      ytApiPromise = null;
      ensurePlayer();
      setTimeout(() => {
        if (ytReady) setMusicStatus('Listo: el reproductor cargó correctamente.', false);
        else setMusicStatus(describeYtFailure(), true);
      }, 6000);
    });
  }

  const volCtl = bindSizeTriple({
    numberEl: el.musicVolumeInput,
    rangeEl: el.musicVolumeRange,
    minusEl: el.musicVolumeMinus,
    plusEl: el.musicVolumePlus,
    min: 0, max: 100, step: 5,
    onChange(value) { setMusicVolume(value); },
  });
  el._musicVolumeCtl = volCtl;
  volCtl.setSilently(Store.musicVolume);

  if (el.musicUnmuteBtn) {
    el.musicUnmuteBtn.addEventListener('click', forceUnmuteAndPlay);
  }

  renderMusicQueue();
}
