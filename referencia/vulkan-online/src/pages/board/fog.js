// ============================================================
// fog.js — Niebla de guerra (fog of war) + tipos de niebla
//
// El GM pinta con un pincel circular qué partes del mapa pueden ver
// los jugadores. Técnicamente es una capa SVG (#fogLayer) con un
// <rect> recortado por una <mask>: la máscara arranca blanca
// (niebla visible en todo el mapa) y cada trazo del GM agrega un
// círculo negro ("reveal", agujero = se ve el mapa) o blanco
// ("cover", vuelve a tapar) EN EL ORDEN en que se pintó — así se
// puede tapar de nuevo una zona ya revelada sin perder el resto.
// Esta lógica de descubrimiento (fogRegions) NO se modifica.
//
// Lo que sí cambia es el TIPO de niebla asociado al mapa
// (Store.fogType), que decide qué se dibuja en esa capa:
//   'none'    -> capa oculta, no se dibuja nada.
//   'hidden'  -> el <rect> recortado por la máscara de arriba, con la
//                textura "Niebla Oculta" como una única imagen que
//                cubre todo el mapa (antes era un color sólido; no es
//                un patrón repetido). Para el GM se dibuja
//                semitransparente (necesita ver todo el tablero para
//                narrar); para el jugador es opaca. Es un límite
//                puramente visual: el mapa y las fichas ya viajan
//                completos a todos los clientes (igual que el resto
//                del proyecto, ver server.js), la niebla no los oculta
//                a nivel de red.
//   'ambient' -> la textura "Niebla Ambiente" como una única imagen
//                cubriendo todo el mapa, semitransparente, IGUAL para
//                GM y jugadores (no usa fogRegions: es solo
//                ambientación, no un sistema de descubrimiento).
// ============================================================

import { Store } from '../../core/state.js';
import { el } from '../../core/dom.js';
import { clamp } from '../../utils/helpers.js';
import { bindSizeTriple } from '../../utils/uiControls.js';
import { netSendFog } from '../../services/network.js';
import nieblaOcultaUrl from '../../assets/images/fog/niebla-oculta.webp';
import nieblaAmbienteUrl from '../../assets/images/fog/niebla-ambiente.webp';

const NS = 'http://www.w3.org/2000/svg';
const XLINK = 'http://www.w3.org/1999/xlink';

export const FOG_TYPES = ['none', 'hidden', 'ambient'];

export function normalizeFogType(t) {
  return FOG_TYPES.includes(t) ? t : 'none';
}

// Compatibilidad: mesas/guardados viejos solo tenían `fogEnabled`
// (booleano). Si no traen `fogType`, lo inferimos a partir de
// fogEnabled para no romper el comportamiento que ya tenían.
export function inferFogType(data) {
  if (data && FOG_TYPES.includes(data.fogType)) return data.fogType;
  return (data && data.fogEnabled) ? 'hidden' : 'none';
}

// Punto (en coords de mundo) donde mostrar el círculo-guía del
// pincel mientras el GM está en modo "fog-reveal"/"fog-hide". Se
// actualiza desde viewport.js en cada pointermove.
let brushCursor = null;

export function setFogBrushCursor(pt) {
  brushCursor = pt;
  renderFog();
}

export function clearFogBrushCursor() {
  if (!brushCursor) return;
  brushCursor = null;
  renderFog();
}

// Una sola <image>, escalada para cubrir todo el mapa (como
// background-size:cover — recorta lo que sobra en vez de deformar la
// imagen), NO un patrón repetido. `mask`/`opacity` son opcionales.
function buildCoverImage(href, { maskId, opacity } = {}) {
  const img = document.createElementNS(NS, 'image');
  img.setAttributeNS(XLINK, 'href', href);
  img.setAttribute('href', href);
  img.setAttribute('x', '0');
  img.setAttribute('y', '0');
  img.setAttribute('width', Store.worldW);
  img.setAttribute('height', Store.worldH);
  img.setAttribute('preserveAspectRatio', 'xMidYMid slice');
  if (maskId) img.setAttribute('mask', `url(#${maskId})`);
  if (opacity !== undefined) img.setAttribute('opacity', opacity);
  img.setAttribute('pointer-events', 'none');
  return img;
}

export function renderFog() {
  const layer = el.fogLayer;
  if (!layer) return;
  layer.innerHTML = '';

  const type = Store.fogType;
  if (type === 'none') { layer.style.display = 'none'; return; }
  layer.style.display = 'block';

  const isGm = Store.myRole === 'offline' || Store.myRole === 'gm';

  if (type === 'ambient') {
    // Solo ambientación: la textura completa cubriendo el mapa, en una
    // única capa semitransparente, igual para GM y jugadores, sin
    // tocar fogRegions/máscara — no es un sistema de descubrimiento,
    // no oculta nada.
    layer.appendChild(buildCoverImage(nieblaAmbienteUrl, { opacity: 0.6 }));
    return;
  }

  // type === 'hidden' -> misma lógica de siempre (máscara + fogRegions
  // pintados por el GM), solo cambia qué se dibuja donde antes iba un
  // color sólido: ahora la textura "Niebla Oculta", como una única
  // imagen que cubre todo el mapa (no un patrón repetido).
  const maskId = 'fogMask';
  const defs = document.createElementNS(NS, 'defs');
  const mask = document.createElementNS(NS, 'mask');
  mask.setAttribute('id', maskId);
  mask.setAttribute('maskUnits', 'userSpaceOnUse');
  mask.setAttribute('x', '0'); mask.setAttribute('y', '0');
  mask.setAttribute('width', Store.worldW); mask.setAttribute('height', Store.worldH);

  // Base: todo blanco = toda la niebla visible (mapa cubierto).
  const base = document.createElementNS(NS, 'rect');
  base.setAttribute('width', '100%');
  base.setAttribute('height', '100%');
  base.setAttribute('fill', 'white');
  mask.appendChild(base);

  Store.fogRegions.forEach(r => {
    const c = document.createElementNS(NS, 'circle');
    c.setAttribute('cx', r.cx);
    c.setAttribute('cy', r.cy);
    c.setAttribute('r', r.r);
    // negro = agujero en la niebla (revela); blanco = vuelve a taparla
    c.setAttribute('fill', r.op === 'reveal' ? 'black' : 'white');
    mask.appendChild(c);
  });

  defs.appendChild(mask);
  layer.appendChild(defs);

  // Capa de respaldo: un color sólido DEBAJO de la imagen, recortado
  // por la misma máscara — no reemplaza la textura (que es lo que se
  // ve), solo garantiza que no haya fugas de información a través de
  // los bordes semitransparentes del PNG en la niebla "oculta".
  const backing = document.createElementNS(NS, 'rect');
  backing.setAttribute('width', Store.worldW);
  backing.setAttribute('height', Store.worldH);
  backing.setAttribute('mask', `url(#${maskId})`);
  backing.setAttribute('fill', isGm ? '#0a1015' : '#04060a');
  backing.setAttribute('fill-opacity', isGm ? Store.fogOpacity * 0.5 : Store.fogOpacity);
  backing.setAttribute('pointer-events', 'none');
  layer.appendChild(backing);

  const cover = buildCoverImage(nieblaOcultaUrl, { maskId, opacity: isGm ? Store.fogOpacity * 0.5 : Store.fogOpacity });
  layer.appendChild(cover);

  // Guía del pincel: solo la ve el GM, mientras pinta.
  if (isGm && brushCursor && (Store.mode === 'fog-reveal' || Store.mode === 'fog-hide')) {
    const guide = document.createElementNS(NS, 'circle');
    guide.setAttribute('cx', brushCursor.x);
    guide.setAttribute('cy', brushCursor.y);
    guide.setAttribute('r', Store.fogBrushSize);
    guide.setAttribute('fill', Store.mode === 'fog-reveal' ? 'rgba(62,237,231,0.12)' : 'rgba(255,92,122,0.12)');
    guide.setAttribute('stroke', Store.mode === 'fog-reveal' ? '#3EEDE7' : '#FF5C7A');
    guide.setAttribute('stroke-width', Math.max(1, 2 / Store.zoom));
    guide.setAttribute('stroke-dasharray', `${6 / Store.zoom} ${4 / Store.zoom}`);
    guide.setAttribute('pointer-events', 'none');
    layer.appendChild(guide);
  }
}

// ---------- Pintar (llamado desde viewport.js durante el arrastre) ----------
export function fogStamp(worldX, worldY, op) {
  Store.fogRegions.push({
    id: 'f' + (Store.fogRegionIdSeq++),
    op,
    cx: worldX, cy: worldY,
    r: Store.fogBrushSize,
  });
  renderFog();
}

// ---------- Tipo de niebla (ventana Mapa + ventana Niebla) ----------
// Los botones viven en dos lugares del markup (se puede elegir el
// tipo de niebla al cargar el mapa, y también reabrirlo después desde
// la ventana "Niebla de guerra"), pero comparten Store.fogType como
// única fuente de verdad: todos los botones con [data-fog-type] se
// mantienen sincronizados entre sí vía updateFogTypeUI().
const FOG_TYPE_HINTS = {
  none: 'El mapa se muestra normalmente, sin ningún efecto de niebla.',
  hidden: 'Con "Oculta" seleccionada, el mapa aparece cubierto para los jugadores salvo en las zonas que reveles con el pincel. Vos (GM) siempre ves todo, marcado en semitransparencia.',
  ambient: 'Niebla ambiente: un efecto visual sobre todo el mapa. Todos siguen viendo el mapa parcialmente a través de ella — no oculta información ni requiere pintar zonas.',
};

export function updateFogTypeUI() {
  document.querySelectorAll('[data-fog-type]').forEach(btn => {
    btn.classList.toggle('active', btn.dataset.fogType === Store.fogType);
  });
  document.querySelectorAll('[data-fog-type-hint]').forEach(hintEl => {
    hintEl.textContent = FOG_TYPE_HINTS[Store.fogType] || FOG_TYPE_HINTS.none;
  });
  // El pincel de revelar/ocultar y "revelar/tapar todo" solo tienen
  // sentido cuando el tipo activo es "Oculta" (la niebla ambiente no
  // usa fogRegions, y sin niebla no hay nada que pintar).
  document.querySelectorAll('[data-fog-hidden-only]').forEach(section => {
    section.style.display = Store.fogType === 'hidden' ? '' : 'none';
  });
}

export function setFogType(rawType, opts) {
  const type = normalizeFogType(rawType);
  if (Store.fogType === type) { updateFogTypeUI(); return; }
  Store.fogType = type;
  Store.fogEnabled = (type === 'hidden'); // compat con guardados viejos
  updateFogTypeUI();
  renderFog();
  if (!opts || !opts.silent) netSendFog();
}

// Aplica una opacidad recibida por red o cargada de un archivo, sin
// volver a emitirla al servidor (evita eco) — actualiza también el
// slider si la ventana está abierta.
export function setFogOpacitySilently(value) {
  const n = Number(value);
  Store.fogOpacity = isNaN(n) ? 1 : clamp(n, 0, 1);
  if (el._fogOpacityCtl) el._fogOpacityCtl.setSilently(Math.round(Store.fogOpacity * 100));
}

// ---------- Controles (ventana del GM) ----------
export function initFogControls() {
  document.querySelectorAll('[data-fog-type]').forEach(btn => {
    btn.addEventListener('click', () => setFogType(btn.dataset.fogType));
  });
  updateFogTypeUI();

  const brushCtl = bindSizeTriple({
    numberEl: el.fogBrushSizeInput,
    rangeEl: el.fogBrushSizeRange,
    minusEl: el.fogBrushSizeMinus,
    plusEl: el.fogBrushSizePlus,
    min: 15, max: 500, step: 5,
    onChange(value) { Store.fogBrushSize = clamp(value, 15, 500); },
  });
  el._fogBrushCtl = brushCtl;

  const opacityCtl = bindSizeTriple({
    numberEl: el.fogOpacityInput,
    rangeEl: el.fogOpacityRange,
    minusEl: el.fogOpacityMinus,
    plusEl: el.fogOpacityPlus,
    min: 0, max: 100, step: 5,
    onChange(value) {
      Store.fogOpacity = clamp(value, 0, 100) / 100;
      renderFog();
      netSendFog();
    },
  });
  el._fogOpacityCtl = opacityCtl;
  opacityCtl.setSilently(Math.round(Store.fogOpacity * 100));

  if (el.fogToolReveal) {
    el.fogToolReveal.addEventListener('click', function () {
      if (window.__vulkanViewport) window.__vulkanViewport.setMode('fog-reveal');
    });
  }
  if (el.fogToolHide) {
    el.fogToolHide.addEventListener('click', function () {
      if (window.__vulkanViewport) window.__vulkanViewport.setMode('fog-hide');
    });
  }

  if (el.fogRevealAll) {
    el.fogRevealAll.addEventListener('click', function () {
      const bigR = Math.hypot(Store.worldW, Store.worldH);
      Store.fogRegions = [{ id: 'f' + (Store.fogRegionIdSeq++), op: 'reveal', cx: Store.worldW / 2, cy: Store.worldH / 2, r: bigR }];
      renderFog();
      netSendFog();
    });
  }
  if (el.fogCoverAll) {
    el.fogCoverAll.addEventListener('click', function () {
      Store.fogRegions = [];
      renderFog();
      netSendFog();
    });
  }
}

// Refleja en los botones de herramienta cuál está activa; llamado
// desde setMode() en viewport.js igual que updateToolButtonStates().
export function updateFogToolButtonStates(mode) {
  if (el.fogToolReveal) el.fogToolReveal.classList.toggle('active', mode === 'fog-reveal');
  if (el.fogToolHide) el.fogToolHide.classList.toggle('active', mode === 'fog-hide');
}
