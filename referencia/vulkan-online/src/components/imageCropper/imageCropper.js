// ============================================================
// imageCropper.js — Editor de recorte cuadrado de imágenes
//
// Componente autónomo y reutilizable: no depende de Store ni de
// ningún HTML preexistente, arma su propio modal en <body> la
// primera vez que se usa y lo reutiliza en llamadas siguientes.
//
// Uso:
//   import { openImageCropper } from '.../imageCropper.js';
//   const cropped = await openImageCropper(dataUrlOrObjectUrl);
//   if (cropped) { /* cropped es un dataURL cuadrado, listo para usar */ }
//   // cropped === null si el usuario canceló (se descarta la imagen nueva)
//
// Funciona con mouse (arrastrar) y con pantallas táctiles (Pointer
// Events cubre ambos con el mismo código) más un control deslizante
// de zoom (también operable con el dedo). El resultado siempre es
// cuadrado, para que encaje con el resto de elementos visuales que
// usan la apariencia del personaje (retrato de la barra, ficha, etc).
// ============================================================

const OUTPUT_SIZE = 512;   // resolución final del recorte (cuadrado)
const VIEWPORT_SIZE = 300; // tamaño del área de recorte en pantalla (CSS px)
const PREVIEW_SIZE = 84;   // tamaño de la miniatura de vista previa
const MIN_ZOOM = 1;
const MAX_ZOOM = 4;

let modalEl = null;
let refs = null;
let state = null; // { img, naturalW, naturalH, zoom, offX, offY }
let resolveFn = null;

function buildModal() {
  const backdrop = document.createElement('div');
  backdrop.className = 'crop-modal-backdrop hidden';
  backdrop.innerHTML = `
    <div class="crop-modal" role="dialog" aria-modal="true" aria-label="Recortar imagen">
      <div class="crop-modal-header">
        <h3>Ajustar imagen</h3>
      </div>
      <div class="crop-modal-body">
        <div class="crop-viewport" id="cropViewport">
          <img class="crop-drag-img" id="cropDragImg" draggable="false" alt="">
        </div>
        <div class="crop-side">
          <div class="crop-preview-label">Vista previa</div>
          <div class="crop-preview" id="cropPreview"></div>
          <div class="crop-zoom-row">
            <button type="button" class="crop-zoom-btn" id="cropZoomOut" aria-label="Alejar">−</button>
            <input type="range" id="cropZoomRange" min="${MIN_ZOOM}" max="${MAX_ZOOM}" step="0.01" value="${MIN_ZOOM}" aria-label="Zoom">
            <button type="button" class="crop-zoom-btn" id="cropZoomIn" aria-label="Acercar">+</button>
          </div>
          <div class="crop-hint">Arrastrá la imagen para moverla. Usá el control para hacer zoom.</div>
        </div>
      </div>
      <div class="crop-modal-footer">
        <button type="button" class="btn" id="cropCancelBtn">Cancelar</button>
        <button type="button" class="btn primary" id="cropConfirmBtn">Aplicar</button>
      </div>
    </div>`;
  document.body.appendChild(backdrop);

  refs = {
    backdrop,
    viewport: backdrop.querySelector('#cropViewport'),
    img: backdrop.querySelector('#cropDragImg'),
    preview: backdrop.querySelector('#cropPreview'),
    zoomRange: backdrop.querySelector('#cropZoomRange'),
    zoomIn: backdrop.querySelector('#cropZoomIn'),
    zoomOut: backdrop.querySelector('#cropZoomOut'),
    cancelBtn: backdrop.querySelector('#cropCancelBtn'),
    confirmBtn: backdrop.querySelector('#cropConfirmBtn'),
  };

  // ---- arrastrar (mouse + touch, vía Pointer Events) ----
  let dragging = false;
  let lastX = 0, lastY = 0;
  refs.viewport.addEventListener('pointerdown', (e) => {
    dragging = true;
    lastX = e.clientX; lastY = e.clientY;
    try { refs.viewport.setPointerCapture(e.pointerId); } catch (err) {}
  });
  refs.viewport.addEventListener('pointermove', (e) => {
    if (!dragging || !state) return;
    const dx = e.clientX - lastX;
    const dy = e.clientY - lastY;
    lastX = e.clientX; lastY = e.clientY;
    pan(dx, dy);
  });
  const stopDrag = () => { dragging = false; };
  refs.viewport.addEventListener('pointerup', stopDrag);
  refs.viewport.addEventListener('pointercancel', stopDrag);
  refs.viewport.addEventListener('pointerleave', stopDrag);

  // ---- zoom: slider, botones +/-, rueda del mouse ----
  refs.zoomRange.addEventListener('input', () => setZoom(parseFloat(refs.zoomRange.value)));
  refs.zoomIn.addEventListener('click', () => setZoom((state ? state.zoom : MIN_ZOOM) + 0.15));
  refs.zoomOut.addEventListener('click', () => setZoom((state ? state.zoom : MIN_ZOOM) - 0.15));
  refs.viewport.addEventListener('wheel', (e) => {
    if (!state) return;
    e.preventDefault();
    setZoom(state.zoom - Math.sign(e.deltaY) * 0.08);
  }, { passive: false });

  refs.cancelBtn.addEventListener('click', () => finish(null));
  refs.confirmBtn.addEventListener('click', () => finish(confirmCrop()));
  // Clic fuera del modal = cancelar (igual que el botón Cancelar).
  backdrop.addEventListener('click', (e) => { if (e.target === backdrop) finish(null); });

  return backdrop;
}

function clamp(v, min, max) { return Math.max(min, Math.min(max, v)); }

function layout() {
  if (!state) return;
  const dispW = state.naturalW * state.baseScale * state.zoom;
  const dispH = state.naturalH * state.baseScale * state.zoom;
  state.offX = clamp(state.offX, VIEWPORT_SIZE - dispW, 0);
  state.offY = clamp(state.offY, VIEWPORT_SIZE - dispH, 0);
  refs.img.style.width = dispW + 'px';
  refs.img.style.height = dispH + 'px';
  refs.img.style.left = state.offX + 'px';
  refs.img.style.top = state.offY + 'px';
  renderPreview();
}

function pan(dx, dy) {
  state.offX += dx;
  state.offY += dy;
  layout();
}

function setZoom(z) {
  if (!state) return;
  const prevDispW = state.naturalW * state.baseScale * state.zoom;
  const prevDispH = state.naturalH * state.baseScale * state.zoom;
  // Mantener el centro del recorte fijo mientras cambia el zoom, en
  // vez de reanclar todo en la esquina superior izquierda.
  const centerX = (VIEWPORT_SIZE / 2 - state.offX) / prevDispW;
  const centerY = (VIEWPORT_SIZE / 2 - state.offY) / prevDispH;

  state.zoom = clamp(z, MIN_ZOOM, MAX_ZOOM);
  refs.zoomRange.value = String(state.zoom);

  const dispW = state.naturalW * state.baseScale * state.zoom;
  const dispH = state.naturalH * state.baseScale * state.zoom;
  state.offX = VIEWPORT_SIZE / 2 - centerX * dispW;
  state.offY = VIEWPORT_SIZE / 2 - centerY * dispH;
  layout();
}

function renderPreview() {
  const canvas = document.createElement('canvas');
  canvas.width = PREVIEW_SIZE;
  canvas.height = PREVIEW_SIZE;
  drawCrop(canvas);
  refs.preview.style.backgroundImage = `url(${canvas.toDataURL('image/jpeg', 0.85)})`;
}

// Dibuja el recorte actual (según offset/zoom) en el canvas recibido,
// del tamaño que este tenga. La reutilizan tanto la vista previa
// (chica) como la exportación final (OUTPUT_SIZE).
function drawCrop(canvas) {
  const ctx = canvas.getContext('2d');
  const out = canvas.width; // canvas siempre cuadrado
  const dispW = state.naturalW * state.baseScale * state.zoom;
  const dispH = state.naturalH * state.baseScale * state.zoom;
  const scaleOutToDisp = out / VIEWPORT_SIZE;
  // Región visible del recorte (0,0,VIEWPORT_SIZE,VIEWPORT_SIZE) en
  // coordenadas de la imagen mostrada (dispW x dispH) -> a coordenadas
  // de la imagen ORIGINAL, dividiendo por (baseScale*zoom).
  const factor = state.baseScale * state.zoom;
  const sx = (-state.offX) / factor;
  const sy = (-state.offY) / factor;
  const sSize = VIEWPORT_SIZE / factor;
  ctx.clearRect(0, 0, out, out);
  ctx.drawImage(state.img, sx, sy, sSize, sSize, 0, 0, out, out);
  return scaleOutToDisp;
}

function confirmCrop() {
  const canvas = document.createElement('canvas');
  canvas.width = OUTPUT_SIZE;
  canvas.height = OUTPUT_SIZE;
  drawCrop(canvas);
  return canvas.toDataURL('image/jpeg', 0.92);
}

function finish(result) {
  refs.backdrop.classList.add('hidden');
  refs.img.src = '';
  state = null;
  const r = resolveFn;
  resolveFn = null;
  if (r) r(result);
}

/**
 * Abre el editor de recorte para la imagen dada.
 * @param {string} srcUrl dataURL u object URL de la imagen original.
 * @returns {Promise<string|null>} dataURL cuadrado (JPEG) al confirmar,
 *          o null si el usuario canceló (no debe reemplazarse la imagen anterior).
 */
export function openImageCropper(srcUrl) {
  if (!modalEl) modalEl = buildModal();

  return new Promise((resolve) => {
    resolveFn = resolve;
    const img = new Image();
    img.onload = () => {
      state = {
        img,
        naturalW: img.naturalWidth || img.width,
        naturalH: img.naturalHeight || img.height,
        zoom: MIN_ZOOM,
        offX: 0,
        offY: 0,
      };
      // "cover": la imagen cubre todo el cuadrado de recorte sin dejar huecos.
      state.baseScale = Math.max(VIEWPORT_SIZE / state.naturalW, VIEWPORT_SIZE / state.naturalH);
      const dispW = state.naturalW * state.baseScale;
      const dispH = state.naturalH * state.baseScale;
      state.offX = (VIEWPORT_SIZE - dispW) / 2;
      state.offY = (VIEWPORT_SIZE - dispH) / 2;
      refs.img.src = srcUrl;
      refs.zoomRange.value = String(MIN_ZOOM);
      layout();
      refs.backdrop.classList.remove('hidden');
    };
    img.onerror = () => resolve(null);
    img.src = srcUrl;
  });
}
