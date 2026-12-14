// ============================================================
// playerBar.js — Barra inferior de la vista de jugador
//
// Sustituye a los paneles laterales cuando Store.myRole === 'player'
// (ver applyRoleUI() en network.js, que agrega la clase "player-mode"
// a .app y muestra/oculta esta barra a través de updatePlayerBar()).
//
// Muestra la ficha propia del jugador (se asume UNA ficha por
// jugador: la primera con owner === Store.myClientId) con su imagen
// y puntos de golpe. Los 3 accesos rápidos (ocultar/mostrar,
// importar y eliminar la ficha) están OCULTOS por defecto y solo se
// revelan al tocar/hacer click sobre el panel (nombre + orbe de PG),
// para que el diseño del orbe se aprecie sin botones permanentes
// encima — ver toggleBarExpanded() más abajo y la clase "expanded"
// en components.css. El acceso a dados se movió al menú plegable del
// header (ver playerMenu.js, opción "Dados"), ya no vive en esta barra.
//
// IMPORTANTE — formato del .json de personaje: lo genera
// character.html (el creador de fichas del propio proyecto, botón
// "Exportar para el tablero"). Ver parseCharacterFile() más abajo
// para el esquema exacto; se mantienen algunos alias de campo por si
// alguien arma el archivo a mano.
//
// No importa nada de tokens.js a propósito (para evitar un import
// circular, ya que tokens.js sí importa updatePlayerBar() de aquí).
// La función para re-renderizar el tablero tras un cambio propio se
// inyecta desde board.js vía initPlayerBar(renderTokensFn).
// ============================================================

import { Store } from '../../core/state.js';
import { el } from '../../core/dom.js';
import { netSendUpdateToken, netSendDeleteToken, netSendAddToken } from '../../services/network.js';
import { PLAYER_BAR_FRAMES, NEUTRAL_FRAME, detectClassKey } from '../../config/constants.js';
import { showCharacterSheet } from './characterSheet.js';

let _renderTokens = null;

function getMyToken() {
  return Store.tokens.find(t => t.owner === Store.myClientId) || null;
}

// Formato exportado por la herramienta de creación de personajes del
// propio proyecto (character.html / src/pages/character/character.js):
//   { name, image, hp: { current, max, temp }, ..., sheet: {...} }
// Se mantienen alias sueltos (currentHp, hpActual, etc.) por si alguien
// arma el .json a mano o con otra herramienta. Además de los campos
// resumen (para la barra), se conserva el volcado COMPLETO de "sheet"
// para poblar el panel de ficha completa (ver characterSheet.js).
function parseCharacterFile(raw) {
  let data;
  try { data = JSON.parse(raw); } catch (e) { return null; }
  if (!data || typeof data !== 'object') return null;

  const toNum = (v) => { const n = parseFloat(v); return isNaN(n) ? null : n; };
  const sheet = (data.sheet && typeof data.sheet === 'object') ? data.sheet : null;

  const name = data.name || data.characterName || data.nombre || (sheet && sheet.char_name) || null;
  const image = data.image || data.portrait || data.avatar || data.img || (sheet && sheet.appearance_image) || null;
  const classText = data.class_level || data.className || data.clase
    || (sheet && sheet.class_level) || null;
  const classKey = detectClassKey(classText);
  const hpSrc = (data.hp && typeof data.hp === 'object') ? data.hp
    : (data.hitPoints && typeof data.hitPoints === 'object') ? data.hitPoints
    : data;
  const hpCurrent = toNum(
    hpSrc.current ?? data.currentHp ?? data.hpCurrent ?? (sheet && sheet.hp_current)
  );
  const hpMax = toNum(
    hpSrc.max ?? data.maxHp ?? data.hpMax ?? (sheet && sheet.hp_max)
  );

  if (!name && !image && hpCurrent === null && hpMax === null && !sheet) return null;
  return { name, image, hpCurrent, hpMax, classKey, sheet };
}

// Caja de la franja de gema dentro de hp-orb-full.png / hp-orb-empty.png,
// medida en fracción del lienzo (0–1): [arriba, derecha, abajo, izquierda].
// No cambiar sin volver a medir sobre las imágenes reales en public/hp-orb/
// (las dos comparten esta misma geometría, comprobado con la muestra
// "a la mitad" que el proyecto original usó como referencia, y luego
// contrastado con muestras reales al 90%, 75% y 25% — el recorte lineal
// ya las reproduce con menos de 2 puntos porcentuales de diferencia, así
// que esas tres imágenes NO se incorporan como archivos: sumarían peso
// sin cambiar el resultado visual).
const HP_ORB_BAR_BOX = { top: 0.3934, left: 0.2466, right: 0.9062, bottom: 0.5296 };

// Umbral de "estado crítico": por debajo de este % de PG, el color del
// relleno se oscurece/desatura progresivamente (según la muestra real
// "critic_state" que se usó como referencia) en vez de mantenerse rojo
// vivo hasta llegar a 0. Se logra con un filtro CSS sobre la MISMA
// imagen (hp-orb-full.png), sin necesitar un tercer archivo de imagen.
const HP_CRITICAL_THRESHOLD = 30;

// Actualiza el orbe/barra de PG ornamentado a partir de un % (0–100):
// - "glow" (opacidad, no lineal — ver comentario abajo) da el brillo
//   difuso del orbe.
// - "fill" se recorta con un borde nítido para que la franja de gema
//   roja se vea llena solo hasta ese punto, y en la franja crítica se
//   oscurece/desatura vía CSS filter para transmitir "vida agonizante"
//   (igual que la referencia real "critic_state", que no es solo un
//   recorte más corto sino un color distinto).
function setHpBarPct(pct) {
  if (!el.playerBarHpGlow || !el.playerBarHpFill) return;
  const p = Math.max(0, Math.min(100, pct)) / 100;
  const { top, left, right, bottom } = HP_ORB_BAR_BOX;
  const revealRight = left + (right - left) * p;

  // Curva no lineal (p^2.2): el brillo del orbe se apaga mucho más
  // rápido que el propio HP a medida que baja — una caída lineal se
  // veía todavía bastante "encendida" incluso a 10% de PG, mientras
  // que en la referencia real el orbe está casi completamente apagado
  // en la zona crítica.
  el.playerBarHpGlow.style.opacity = String(Math.pow(p, 2.2));

  el.playerBarHpFill.style.clipPath =
    `inset(${top * 100}% ${(1 - revealRight) * 100}% ${(1 - bottom) * 100}% ${left * 100}%)`;

  if (pct <= HP_CRITICAL_THRESHOLD) {
    const k = Math.max(0, pct) / HP_CRITICAL_THRESHOLD; // 0 (vacío) .. 1 (justo en el umbral)
    const brightness = 0.45 + 0.55 * k;
    const saturation = 0.35 + 0.65 * k;
    el.playerBarHpFill.style.filter = `brightness(${brightness}) saturate(${saturation})`;
  } else {
    el.playerBarHpFill.style.filter = 'none';
  }
}

export function updatePlayerBar() {
  if (!el.playerBar) return;
  if (Store.myRole !== 'player') {
    el.playerBar.classList.add('hidden');
    return;
  }
  el.playerBar.classList.remove('hidden');

  const t = getMyToken();

  if (!t) {
    el.playerBarName.textContent = 'Sin personaje — importa tu ficha';
    el.playerBarPortrait.style.backgroundImage = '';
    el.playerBarPortrait.textContent = '👤';
    // Sin ficha cargada todavía: marco neutral (nunca un marco de
    // clase al azar).
    el.playerBarPortrait.classList.add('has-frame');
    el.playerBarPortrait.style.setProperty('--class-frame', `url(${NEUTRAL_FRAME})`);
    setHpBarPct(0);
    el.playerBarHpText.textContent = '—';
    el.playerBarHideBtn.disabled = true;
    el.playerBarDeleteBtn.disabled = true;
    el.playerBarHideBtn.classList.remove('active');
    return;
  }

  el.playerBarHideBtn.disabled = false;
  el.playerBarDeleteBtn.disabled = false;
  el.playerBarName.textContent = t.name || 'Personaje';

  if (t.image) {
    el.playerBarPortrait.style.backgroundImage = `url(${t.image})`;
    el.playerBarPortrait.textContent = '';
  } else {
    el.playerBarPortrait.style.backgroundImage = '';
    el.playerBarPortrait.textContent = (t.name || '?').trim().charAt(0).toUpperCase();
  }

  // Marco según la clase del personaje; si la clase no se pudo
  // determinar o todavía no tiene marco registrado, se usa el marco
  // neutral como respaldo seguro (nunca se elige uno de clase al azar).
  const frame = t.classKey ? PLAYER_BAR_FRAMES[t.classKey] : null;
  el.playerBarPortrait.classList.add('has-frame');
  el.playerBarPortrait.style.setProperty('--class-frame', `url(${frame ? frame.frame : NEUTRAL_FRAME})`);

  const hasHp = typeof t.hpMax === 'number' && t.hpMax > 0;
  if (hasHp) {
    const current = typeof t.hpCurrent === 'number' ? t.hpCurrent : t.hpMax;
    const pct = Math.max(0, Math.min(100, (current / t.hpMax) * 100));
    setHpBarPct(pct);
    el.playerBarHpText.textContent = `${current} / ${t.hpMax} PG`;
  } else {
    setHpBarPct(0);
    el.playerBarHpText.textContent = 'Sin datos de PG';
  }

  el.playerBarHideBtn.classList.toggle('active', !!t.hidden);
  el.playerBarHideBtn.title = t.hidden ? 'Mostrar mi ficha' : 'Ocultar mi ficha';
}

function refresh() {
  if (_renderTokens) _renderTokens();
  else updatePlayerBar();
}

// Muestra/oculta los botones de ocultar/importar/eliminar (ver
// .player-bar-actions en components.css, oculto por defecto y
// revelado con la clase "expanded" en el contenedor .player-bar).
function setBarExpanded(expand) {
  if (!el.playerBar) return;
  el.playerBar.classList.toggle('expanded', expand);
}
function toggleBarExpanded() {
  if (!el.playerBar) return;
  setBarExpanded(!el.playerBar.classList.contains('expanded'));
}

export function initPlayerBar(renderTokensFn) {
  _renderTokens = renderTokensFn;

  // Doble click en la imagen del personaje para ver/editar la ficha completa
  el.playerBarPortrait.addEventListener('dblclick', function () {
    const t = getMyToken();
    if (t) showCharacterSheet(t.id);
  });

  // Tocar/hacer click sobre el panel (nombre + orbe de PG) revela los
  // botones de acción; volver a tocarlo, o hacer click fuera de la
  // barra, los oculta de nuevo.
  if (el.playerBarPanel) {
    el.playerBarPanel.addEventListener('click', function () {
      toggleBarExpanded();
    });
  }
  // Los clicks dentro de los botones no deben "rebotar" hacia el
  // listener de arriba (que alternaría el estado justo al usarlos).
  if (el.playerBarActions) {
    el.playerBarActions.addEventListener('click', function (e) {
      e.stopPropagation();
    });
  }
  // Click en cualquier otro lugar de la página cierra los botones
  // revelados, para que no queden abiertos tapando el tablero.
  document.addEventListener('click', function (e) {
    if (!el.playerBar || !el.playerBar.classList.contains('expanded')) return;
    if (el.playerBar.contains(e.target)) return;
    setBarExpanded(false);
  });

  el.playerBarHideBtn.addEventListener('click', function () {
    const t = getMyToken();
    if (!t) return;
    t.hidden = !t.hidden;
    netSendUpdateToken(t.id, { hidden: t.hidden });
    refresh();
  });

  el.playerBarDeleteBtn.addEventListener('click', function () {
    const t = getMyToken();
    if (!t) return;
    Store.tokens = Store.tokens.filter(tk => tk.id !== t.id);
    if (Store.selectedTokenId === t.id) Store.selectedTokenId = null;
    netSendDeleteToken(t.id);
    refresh();
  });

  el.playerCharacterInput.addEventListener('change', function (e) {
    const file = e.target.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = function (ev) {
      const parsed = parseCharacterFile(ev.target.result);
      if (!parsed) {
        alert('No se pudo leer ese archivo de personaje (.json no reconocido).');
        el.playerCharacterInput.value = '';
        return;
      }

      let t = getMyToken();
      if (!t) {
        // Todavía no tiene ficha en la mesa: se crea una nueva a partir
        // del import, igual que hacía antes el botón "+ Añadir ficha".
        const rect = el.viewport.getBoundingClientRect();
        const center = window.__vulkanViewport
          ? window.__vulkanViewport.screenToWorld(rect.left + rect.width / 2, rect.top + rect.height / 2)
          : { x: Store.worldW / 2, y: Store.worldH / 2 };
        t = {
          id: 't' + (Store.tokenIdSeq++),
          name: parsed.name || 'Personaje',
          type: 'pc',
          color: '#3EEDE7',
          x: center.x - Store.gridPx / 2,
          y: center.y - Store.gridPx / 2,
          size: Store.gridPx,
          image: parsed.image || null,
          hpCurrent: parsed.hpCurrent,
          hpMax: parsed.hpMax,
          classKey: parsed.classKey || null,
          sheet: parsed.sheet || null,
          owner: Store.myClientId,
        };
        Store.tokens.push(t);
        netSendAddToken(t);
      } else {
        if (parsed.name) t.name = parsed.name;
        if (parsed.image) t.image = parsed.image;
        if (parsed.hpCurrent !== null) t.hpCurrent = parsed.hpCurrent;
        if (parsed.hpMax !== null) t.hpMax = parsed.hpMax;
        // Siempre asignar classKey, incluso si es null (para actualizar la clase)
        t.classKey = parsed.classKey || null;
        if (parsed.sheet) t.sheet = parsed.sheet;
        netSendUpdateToken(t.id, {
          name: t.name, image: t.image, hpCurrent: t.hpCurrent, hpMax: t.hpMax,
          classKey: t.classKey, sheet: t.sheet,
        });
      }

      el.playerCharacterInput.value = '';
      refresh();
    };
    reader.readAsText(file);
  });

  updatePlayerBar();
}
