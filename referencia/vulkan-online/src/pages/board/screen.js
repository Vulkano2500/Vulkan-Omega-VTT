// ============================================================
// screen.js — Panel "Pantalla" (presentación del GM a la sala)
//
// El GM sube una imagen (el retrato de un PNJ que acaba de aparecer,
// la ilustración de un lugar, un mapa de ciudad), le pone un título
// y un texto opcional, y con "Mostrar" el panel aparece en el
// tablero de TODOS los conectados, encima del mapa.
//
// Sobre cerrar el panel hay dos cierres distintos, a propósito:
//   - El JUGADOR puede cerrarlo solo para sí mismo (por ejemplo para
//     seguir mirando el mapa). Eso no toca a nadie más: es una
//     decisión local que ni siquiera viaja al servidor.
//   - El GM, al cerrarlo en su tablero, lo cierra para TODOS: es él
//     quien decide cuándo la sala deja de estar mirando eso.
// El campo `rev` (lo incrementa el servidor en cada emisión, ver
// server.js) es lo que permite que un jugador que cerró el panel
// vuelva a verlo cuando el GM muestra algo nuevo: el cierre local se
// recuerda atado a esa revisión concreta, no "para siempre".
//
// La imagen viaja como data URL dentro de la acción, igual que ya lo
// hace el mapa (ver map.js / 'update_map' en server.js), así que no
// hace falta almacenamiento de archivos en el servidor.
// ============================================================

import { Store } from '../../core/state.js';
import { el } from '../../core/dom.js';
import { netSendScreen } from '../../services/network.js';

// La imagen se manda por WebSocket como data URL; una foto de celular
// sin procesar puede pesar 8-12 MB y hace que la sala entera espere.
// Se reescala a un ancho razonable para mostrar en pantalla y se
// recomprime a JPEG, que para ilustraciones y retratos da un tamaño
// muy inferior sin diferencia visible a este tamaño.
const MAX_SCREEN_IMAGE_PX = 1600;
const SCREEN_IMAGE_QUALITY = 0.85;

function downscaleImage(dataUrl) {
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => {
      const scale = Math.min(1, MAX_SCREEN_IMAGE_PX / Math.max(img.naturalWidth, img.naturalHeight));
      if (scale >= 1) { resolve(dataUrl); return; }
      try {
        const canvas = document.createElement('canvas');
        canvas.width = Math.round(img.naturalWidth * scale);
        canvas.height = Math.round(img.naturalHeight * scale);
        const ctx = canvas.getContext('2d');
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        resolve(canvas.toDataURL('image/jpeg', SCREEN_IMAGE_QUALITY));
      } catch (e) {
        // Si el navegador bloquea el canvas por lo que sea, mandar el
        // original es preferible a no mostrar nada.
        resolve(dataUrl);
      }
    };
    img.onerror = () => resolve(dataUrl);
    img.src = dataUrl;
  });
}

function setScreenStatus(text, isError) {
  if (!el.screenStatus) return;
  el.screenStatus.textContent = text || '';
  el.screenStatus.style.color = isError ? 'var(--danger)' : '';
}

// ---------- Estado local del GM (lo que está preparando) ----------
let pendingImage = null; // data URL de la imagen elegida pero todavía no mostrada

function updateGmPreview() {
  if (!el.screenPreview) return;
  if (pendingImage) {
    el.screenPreview.innerHTML = `<img src="${pendingImage}" alt="Vista previa">`;
    el.screenPreview.classList.remove('is-empty');
  } else {
    el.screenPreview.innerHTML = 'Sin imagen seleccionada';
    el.screenPreview.classList.add('is-empty');
  }
  if (el.screenHideBtn) el.screenHideBtn.classList.toggle('hidden', !Store.screenVisible);
}

// ---------- Mostrar / ocultar ----------

// Dibuja el panel según el estado actual de Store. Lo llaman tanto
// las acciones locales del GM como los mensajes remotos.
export function renderScreenOverlay() {
  if (!el.screenOverlay) return;

  // Un jugador (o el propio GM) que cerró ESTA revisión a mano no la
  // vuelve a ver hasta que el GM muestre algo nuevo.
  const dismissed = Store.screenDismissedRev === Store.screenRev;
  const shouldShow = Store.screenVisible && !dismissed;

  el.screenOverlay.classList.toggle('hidden', !shouldShow);
  if (!shouldShow) return;

  if (el.screenOverlayImg) {
    if (Store.screenImage) {
      el.screenOverlayImg.src = Store.screenImage;
      el.screenOverlayImg.classList.remove('hidden');
    } else {
      el.screenOverlayImg.removeAttribute('src');
      el.screenOverlayImg.classList.add('hidden');
    }
  }
  if (el.screenOverlayTitle) {
    el.screenOverlayTitle.textContent = Store.screenTitle || '';
    el.screenOverlayTitle.classList.toggle('hidden', !Store.screenTitle);
  }
  if (el.screenOverlayText) {
    el.screenOverlayText.textContent = Store.screenText || '';
    el.screenOverlayText.classList.toggle('hidden', !Store.screenText);
  }
  // El texto del botón de cerrar dice cosas distintas según el rol
  // porque hace cosas distintas: el jugador lo cierra solo para sí,
  // el GM lo cierra para toda la sala. Conviene que eso se vea antes
  // de apretarlo, no después.
  if (el.screenOverlayClose) {
    el.screenOverlayClose.title = Store.myRole === 'gm'
      ? 'Cerrar para todos los jugadores'
      : 'Cerrar solo en tu tablero';
  }
}

// Aplica un estado recibido del servidor (o el propio, tras emitir).
export function applyScreenState(s) {
  const prevRev = Store.screenRev;
  Store.screenVisible = !!s.visible;
  Store.screenImage = s.image || null;
  Store.screenTitle = s.title || '';
  Store.screenText = s.text || '';
  Store.screenRev = typeof s.rev === 'number' ? s.rev : prevRev;
  renderScreenOverlay();
  updateGmPreview();
}

function emitScreen(visible) {
  Store.screenVisible = visible;
  // La revisión real la asigna el servidor; localmente se adelanta
  // para que el propio GM vea el cambio al instante aunque esté
  // jugando sin conexión (modo local, sin sala).
  Store.screenRev = Store.screenRev + 1;
  Store.screenDismissedRev = -1;
  renderScreenOverlay();
  updateGmPreview();
  netSendScreen();
}

export function showScreenToRoom() {
  if (!pendingImage && !(el.screenTitleInput && el.screenTitleInput.value.trim())) {
    setScreenStatus('Elegí una imagen o escribí un título antes de mostrar.', true);
    return;
  }
  Store.screenImage = pendingImage;
  Store.screenTitle = el.screenTitleInput ? el.screenTitleInput.value.trim() : '';
  Store.screenText = el.screenTextInput ? el.screenTextInput.value.trim() : '';
  emitScreen(true);
  setScreenStatus('Mostrando en todos los tableros.', false);
}

export function hideScreenForRoom() {
  emitScreen(false);
  setScreenStatus('Panel oculto para todos.', false);
}

// Cierre local: solo afecta a este cliente. Se recuerda atado a la
// revisión actual, así una resincronización (o un jugador que se
// reconecta) no lo reabre, pero sí lo hace un "Mostrar" nuevo del GM.
function hideScreenLocally() {
  Store.screenDismissedRev = Store.screenRev;
  renderScreenOverlay();
}

export function initScreenControls() {
  // --- Controles del GM (ventana "Pantalla") ---
  if (el.screenImageInput) {
    el.screenImageInput.addEventListener('change', (e) => {
      const file = e.target.files[0];
      if (!file) return;
      setScreenStatus('Procesando imagen…', false);
      const reader = new FileReader();
      reader.onload = async (ev) => {
        pendingImage = await downscaleImage(ev.target.result);
        updateGmPreview();
        setScreenStatus('Imagen lista. Pulsá "Mostrar" para enviarla a la sala.', false);
      };
      reader.onerror = () => setScreenStatus('No se pudo leer ese archivo.', true);
      reader.readAsDataURL(file);
    });
  }

  if (el.screenClearBtn) {
    el.screenClearBtn.addEventListener('click', () => {
      pendingImage = null;
      if (el.screenImageInput) el.screenImageInput.value = '';
      updateGmPreview();
      setScreenStatus('', false);
    });
  }

  if (el.screenShowBtn) el.screenShowBtn.addEventListener('click', showScreenToRoom);
  if (el.screenHideBtn) el.screenHideBtn.addEventListener('click', hideScreenForRoom);

  // --- Panel visible (para todos los roles) ---
  if (el.screenOverlayClose) {
    el.screenOverlayClose.addEventListener('click', () => {
      // El GM cierra para toda la sala; el jugador, solo para sí mismo.
      if (Store.myRole === 'gm') hideScreenForRoom();
      else hideScreenLocally();
    });
  }

  renderScreenOverlay();
  updateGmPreview();
}
