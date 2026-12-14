// ============================================================
// tokens.js — Fichas: creación, render, selección, inspector
// ============================================================

import { Store, TYPE_COLORS, canEditToken } from '../../core/state.js';
import { el } from '../../core/dom.js';
import { escapeHtml, initials, clamp } from '../../utils/helpers.js';
import { bindSizeTriple, setSizeTripleDisabled } from '../../utils/uiControls.js';
import {
  netSendAddToken, netSendUpdateToken, netSendDeleteToken, netSendTokenMove,
} from '../../services/network.js';
// Solo en este sentido (tokens.js -> playerBar.js) para evitar un import
// circular: playerBar.js no importa nada de este archivo, recibe
// renderTokens inyectado desde board.js.
import { updatePlayerBar } from './playerBar.js';
import { showCharacterSheet } from './characterSheet.js';
import { initTokenCreateModal } from './tokenCreateModal.js';

let sizeCtl = null;

// ---------- Barra de HP flotante (al pasar el cursor por una ficha) ----------
// Fuente de datos: la MISMA que ya usa el resto del proyecto para PG
// (t.hpCurrent / t.hpMax — ver playerBar.js y characterSheet.js), con
// t.sheet.hp_current / hp_max como respaldo para fichas de PC
// importadas cuyo resumen aún no se copió a esos campos planos. No es
// un sistema de HP nuevo, solo una lectura más de esos mismos datos.
function tokenHpData(t) {
  let max = typeof t.hpMax === 'number' ? t.hpMax : parseFloat(t.sheet && t.sheet.hp_max);
  if (!(max > 0)) return null; // sin PG máximos válidos: no hay barra que mostrar
  let cur = typeof t.hpCurrent === 'number' ? t.hpCurrent : parseFloat(t.sheet && t.sheet.hp_current);
  if (isNaN(cur)) cur = max;
  cur = Math.max(0, Math.min(max, cur));
  return { cur, max };
}

function renderHpBarContent(barEl, t) {
  const hp = tokenHpData(t);
  if (!hp) { barEl.classList.add('empty'); return; }
  barEl.classList.remove('empty');
  const pct = Math.max(0, Math.min(100, (hp.cur / hp.max) * 100));
  const fill = barEl.querySelector('.token-hpbar-fill');
  const text = barEl.querySelector('.token-hpbar-text');
  fill.style.width = pct + '%';
  fill.style.background = pct <= 25 ? 'var(--error)' : pct <= 50 ? 'var(--warning)' : 'var(--gradient-primary)';
  text.textContent = `${Math.round(hp.cur)} / ${Math.round(hp.max)}`;
}

// Actualiza solo la barra de UNA ficha sin reconstruir todo el
// tablero — usado por ediciones puntuales de PG (p.ej. el campo
// rápido de PG de enemigo en el inspector) que no disparan un
// renderTokens() completo por sí mismas.
export function refreshTokenHpBar(t) {
  const barEl = el.tokenLayer.querySelector(`.token-hpbar[data-hpbar-id="${t.id}"]`);
  if (barEl) renderHpBarContent(barEl, t);
}

export function renderTokens() {
  el.tokenLayer.innerHTML = '';
  Store.tokens.forEach(t => {
    const tokenEl = document.createElement('div');
    tokenEl.className = 'token'
      + (t.id === Store.selectedTokenId ? ' selected' : '')
      // Antes esto solo aplicaba para el GM (los jugadores nunca recibían
      // fichas ocultas de terceros). Ahora un jugador también puede
      // ocultar SU PROPIA ficha (ver playerBar.js) y sigue viéndola en
      // su tablero, atenuada, como recordatorio de que está oculta para
      // los demás — de ahí que ya no dependa del rol.
      + (t.hidden ? ' hidden-flag' : '');
    tokenEl.dataset.id = t.id;
    tokenEl.style.borderColor = TYPE_COLORS[t.type] || TYPE_COLORS.pc;
    tokenEl.style.width = t.size + 'px';
    tokenEl.style.height = t.size + 'px';
    tokenEl.style.left = t.x + 'px';
    tokenEl.style.top = t.y + 'px';
    tokenEl.style.fontSize = Math.max(10, t.size * 0.32) + 'px';
    if (t.image) {
      tokenEl.style.backgroundImage = `url(${t.image})`;
      tokenEl.style.backgroundColor = 'transparent';
      tokenEl.textContent = '';
    } else {
      tokenEl.style.backgroundImage = '';
      tokenEl.style.backgroundColor = t.color || '#3EEDE7';
      tokenEl.textContent = initials(t.name);
    }
    // Los marcos de clase son exclusivos del retrato en la barra de
    // personajes (ver playerBar.js / CLASS_FRAMES en constants.js);
    // las fichas del tablero nunca los muestran, sea cual sea su
    // clase, para no confundir un marco decorativo con información
    // de juego sobre el tablero.
    tokenEl.classList.remove('has-frame');
    tokenEl.style.removeProperty('--class-frame');
    if (!canEditToken(t)) tokenEl.classList.add('locked');

    tokenEl.addEventListener('pointerdown', function (e) {
      if (Store.mode !== 'move') return;
      if (!canEditToken(t)) return; // fichas ajenas: solo lectura
      e.stopPropagation();
      try { tokenEl.setPointerCapture(e.pointerId); } catch (err) {}
      document.body.classList.add('no-select');
      window.__vulkanDrag.draggingToken = t;
      window.__vulkanDrag.tokenMoved = false;
      const p = window.__vulkanViewport.screenToWorld(e.clientX, e.clientY);
      window.__vulkanDrag.dragOffset = { x: p.x - t.x, y: p.y - t.y };
    });
    // Doble clic sobre cualquier ficha de tipo PC abre su hoja de
    // personaje completa (solo lectura si no es propia ni eres GM;
    // ver canEditToken() dentro de characterSheet.js).
    tokenEl.addEventListener('dblclick', function (e) {
      if (t.type !== 'pc') return;
      e.stopPropagation();
      showCharacterSheet(t.id);
    });
    tokenEl.addEventListener('pointerenter', function () {
      const label = el.tokenLayer.querySelector(`.token-label[data-label-id="${t.id}"]`);
      if (label) label.classList.add('visible');
      const hpBar = el.tokenLayer.querySelector(`.token-hpbar[data-hpbar-id="${t.id}"]`);
      if (hpBar) hpBar.classList.add('visible');
    });
    tokenEl.addEventListener('pointerleave', function () {
      if (window.__vulkanDrag.draggingToken === t) return;
      const label = el.tokenLayer.querySelector(`.token-label[data-label-id="${t.id}"]`);
      if (label) label.classList.remove('visible');
      const hpBar = el.tokenLayer.querySelector(`.token-hpbar[data-hpbar-id="${t.id}"]`);
      if (hpBar) hpBar.classList.remove('visible');
    });
    el.tokenLayer.appendChild(tokenEl);

    const label = document.createElement('div');
    label.className = 'token-label' + (t.id === Store.selectedTokenId ? ' visible' : '');
    label.dataset.labelId = t.id;
    label.style.color = TYPE_COLORS[t.type] || TYPE_COLORS.pc;
    label.textContent = t.name;
    el.tokenLayer.appendChild(label);

    // Barra de HP flotante: compacta, solo visible al pasar el cursor
    // (misma mecánica que la etiqueta de nombre) y por encima de la
    // ficha para no chocar con la etiqueta, que va debajo. Si la
    // ficha no tiene PG (p.ej. un NPC sin PG asignados) queda oculta
    // por completo vía la clase "empty" — nunca aparece una barra
    // vacía o fantasma.
    const hpBar = document.createElement('div');
    hpBar.className = 'token-hpbar';
    hpBar.dataset.hpbarId = t.id;
    hpBar.innerHTML = '<div class="token-hpbar-text"></div><div class="token-hpbar-track"><div class="token-hpbar-fill"></div></div>';
    el.tokenLayer.appendChild(hpBar);
    renderHpBarContent(hpBar, t);
  });
  positionAllTokenElements();
  renderTokenList();
  updatePlayerBar();
}

export function positionTokenElements(t) {
  const tokenEl = el.tokenLayer.querySelector(`.token[data-id="${t.id}"]`);
  const label = el.tokenLayer.querySelector(`.token-label[data-label-id="${t.id}"]`);
  const hpBar = el.tokenLayer.querySelector(`.token-hpbar[data-hpbar-id="${t.id}"]`);
  if (tokenEl) { tokenEl.style.left = t.x + 'px'; tokenEl.style.top = t.y + 'px'; }
  if (label) {
    label.style.left = (t.x + t.size / 2) + 'px';
    label.style.top = (t.y + t.size + 4) + 'px';
  }
  if (hpBar) {
    hpBar.style.left = (t.x + t.size / 2) + 'px';
    hpBar.style.top = (t.y - 6) + 'px';
  }
}

export function positionAllTokenElements() {
  Store.tokens.forEach(positionTokenElements);
}

function renderTokenList() {
  const list = el.tokenList;
  list.innerHTML = '';
  if (Store.tokens.length === 0) {
    list.innerHTML = '<div class="empty-msg">Aún no hay fichas.</div>';
    return;
  }
  Store.tokens.forEach(t => {
    const item = document.createElement('div');
    item.className = 'token-list-item' + (t.id === Store.selectedTokenId ? ' active' : '');
    const dotStyle = `background:${t.color || '#3EEDE7'};border-color:${TYPE_COLORS[t.type] || TYPE_COLORS.pc}`;
    const delHtml = canEditToken(t) ? '<span class="del" title="Eliminar">✕</span>' : '';
    const eyeHtml = Store.myRole !== 'player'
      ? `<span class="del eye-toggle" title="${t.hidden ? 'Mostrar' : 'Ocultar'}">${t.hidden ? '🙈' : '👁️'}</span>`
      : '';
    item.innerHTML = `<span class="dot" style="${dotStyle}"></span><span class="name">${escapeHtml(t.name)}</span>${eyeHtml}${delHtml}`;
    if (!canEditToken(t)) item.style.opacity = '0.55';
    const eyeEl = item.querySelector('.eye-toggle');
    if (eyeEl) {
      eyeEl.addEventListener('click', function (e) {
        e.stopPropagation();
        t.hidden = !t.hidden;
        renderTokens();
        if (Store.selectedTokenId === t.id) openInspector(t.id);
        netSendUpdateToken(t.id, { hidden: t.hidden });
      });
    }
    item.addEventListener('click', function (e) {
      if (e.target.classList.contains('eye-toggle')) return;
      if (!canEditToken(t)) return;
      if (e.target.classList.contains('del')) { deleteToken(t.id); return; }
      selectToken(t.id);
    });
    list.appendChild(item);
  });
}

export function selectToken(id) {
  Store.selectedTokenId = id;
  renderTokens();
  openInspector(id);
}

export function deleteToken(id) {
  const t = Store.tokens.find(tk => tk.id === id);
  if (!t || !canEditToken(t)) return;
  Store.tokens = Store.tokens.filter(tk => tk.id !== id);
  if (Store.selectedTokenId === id) {
    Store.selectedTokenId = null;
    el.inspector.classList.add('hidden');
  }
  renderTokens();
  netSendDeleteToken(id);
}

// ---------- Inspector ----------
export function openInspector(id) {
  const t = Store.tokens.find(tk => tk.id === id);
  if (!t) return;
  el.inspector.classList.remove('hidden');
  el.insName.value = t.name;
  el.insColor.value = t.color || '#3EEDE7';
  sizeCtl.setSilently(t.size);
  el.inspector.querySelectorAll('#insTypePick .sw').forEach(s => {
    s.classList.toggle('selected', s.dataset.type === t.type);
  });
  el.insClassRow.style.display = t.type === 'pc' ? '' : 'none';
  el.insClass.value = t.classKey || '';
  // Ver/editar la ficha completa (PG, características, equipo,
  // ataques, conjuros...) — disponible para cualquier ficha de tipo
  // PC, tanto al GM como al dueño (y en solo lectura para el resto).
  el.insSheetRow.style.display = t.type === 'pc' ? '' : 'none';

  // PG de Enemigo: edición rápida exclusiva del GM. Nunca se muestra
  // a jugadores (aunque no deberían poder ni seleccionar esta ficha,
  // ver canEditToken) y los NPC no llevan PG por defecto, así que
  // tampoco aplica para ellos.
  if (t.type === 'enemy' && Store.myRole !== 'player') {
    el.insEnemyHpRow.style.display = '';
    el.insEnemyHpCurrent.value = t.hpCurrent ?? '';
    el.insEnemyHpMax.value = t.hpMax ?? '';
  } else {
    el.insEnemyHpRow.style.display = 'none';
  }
  const editable = canEditToken(t);
  ['insName', 'insColor', 'insImage'].forEach(id2 => { el[id2].disabled = !editable; });
  el.insClass.disabled = !editable;
  setSizeTripleDisabled({ numberEl: el.insSizePx, rangeEl: el.insSize, minusEl: el.insSizeMinus, plusEl: el.insSizePlus }, !editable);
  el.insTypePick.style.pointerEvents = editable ? 'auto' : 'none';
  el.insTypePick.style.opacity = editable ? '1' : '0.5';
  el.insClearImage.style.display = editable ? '' : 'none';
  el.insDelete.style.display = editable ? '' : 'none';

  // Ocultar/mostrar fichas es exclusivo del GM.
  if (Store.myRole !== 'player') {
    el.insVisibilityRow.style.display = '';
    el.insVisibilityBtn.textContent = t.hidden ? '🙈 Oculta (clic para mostrar)' : '👁️ Visible (clic para ocultar)';
    el.insVisibilityBtn.classList.toggle('active', !!t.hidden);
  } else {
    el.insVisibilityRow.style.display = 'none';
  }

  let lockNote = document.getElementById('insLockNote');
  if (!editable) {
    if (!lockNote) {
      lockNote = document.createElement('div');
      lockNote.id = 'insLockNote';
      lockNote.className = 'locked-note';
      lockNote.textContent = '🔒 Esta ficha pertenece a otro jugador o al GM — solo puedes verla.';
      el.inspector.appendChild(lockNote);
    }
  } else if (lockNote) {
    lockNote.remove();
  }
}

// Construye y coloca en el tablero una ficha ya configurada por el
// GM en el modal de creación (ver tokenCreateModal.js). Solo a partir
// de aquí la ficha existe de verdad: se agrega a Store, se renderiza
// y se sincroniza con el resto de la sala — antes de confirmar el
// modal no hay ningún efecto sobre el tablero ni la red.
function createTokenFromDraft(draft) {
  const rect = el.viewport.getBoundingClientRect();
  const center = window.__vulkanViewport.screenToWorld(rect.left + rect.width / 2, rect.top + rect.height / 2);
  const hasHp = draft.hpMax != null;
  const token = {
    id: 't' + (Store.tokenIdSeq++),
    name: draft.name,
    type: draft.type,
    color: draft.color,
    x: center.x - Store.gridPx / 2,
    y: center.y - Store.gridPx / 2,
    size: Store.gridPx,
    image: draft.image || null,
    classKey: null,
    hidden: !!draft.hidden,
    owner: Store.myRole === 'player' ? Store.myClientId : 'gm',
  };
  if (hasHp) {
    token.hpMax = draft.hpMax;
    token.hpCurrent = draft.hpMax;
    if (token.type === 'pc') {
      // Para que la hoja de personaje completa (characterSheet.js)
      // arranque coherente si luego se abre sin haber importado un
      // .json todavía.
      token.sheet = { hp_current: draft.hpMax, hp_max: draft.hpMax };
    }
  }
  Store.tokens.push(token);
  renderTokens();
  selectToken(token.id);
  netSendAddToken(token);
}

export function initTokenControls() {
  initTokenCreateModal(createTokenFromDraft);

  // Tamaño de ficha: campo exacto + slider + botones +/- sincronizados.
  sizeCtl = bindSizeTriple({
    numberEl: el.insSizePx,
    rangeEl: el.insSize,
    minusEl: el.insSizeMinus,
    plusEl: el.insSizePlus,
    min: 5, max: 4000, step: 1,
    onChange(value) {
      const t = Store.tokens.find(tk => tk.id === Store.selectedTokenId);
      if (!t || !canEditToken(t)) return;
      const oldSize = t.size;
      t.size = value;
      const delta = (t.size - oldSize) / 2;
      t.x -= delta; t.y -= delta;
      renderTokens();
      netSendUpdateToken(t.id, { size: t.size, x: t.x, y: t.y });
    },
  });

  el.insViewSheetBtn.addEventListener('click', function () {
    if (Store.selectedTokenId) showCharacterSheet(Store.selectedTokenId);
  });

  function commitEnemyHp() {
    const t = Store.tokens.find(tk => tk.id === Store.selectedTokenId);
    if (!t || t.type !== 'enemy' || Store.myRole === 'player') return;
    const curRaw = el.insEnemyHpCurrent.value.trim();
    const maxRaw = el.insEnemyHpMax.value.trim();
    t.hpCurrent = curRaw === '' ? null : Math.max(0, parseInt(curRaw, 10) || 0);
    t.hpMax = maxRaw === '' ? null : Math.max(0, parseInt(maxRaw, 10) || 0);
    refreshTokenHpBar(t);
    netSendUpdateToken(t.id, { hpCurrent: t.hpCurrent, hpMax: t.hpMax });
  }
  el.insEnemyHpCurrent.addEventListener('input', commitEnemyHp);
  el.insEnemyHpMax.addEventListener('input', commitEnemyHp);

  el.closeInspector.addEventListener('click', function () {
    el.inspector.classList.add('hidden');
    Store.selectedTokenId = null;
    renderTokens();
  });

  el.insName.addEventListener('input', function () {
    const t = Store.tokens.find(tk => tk.id === Store.selectedTokenId);
    if (!t || !canEditToken(t)) return;
    t.name = this.value;
    renderTokens();
    el.insName.focus();
    netSendUpdateToken(t.id, { name: t.name });
  });

  el.insColor.addEventListener('input', function () {
    const t = Store.tokens.find(tk => tk.id === Store.selectedTokenId);
    if (!t || !canEditToken(t)) return;
    t.color = this.value;
    renderTokens();
    netSendUpdateToken(t.id, { color: t.color });
  });

  el.insTypePick.addEventListener('click', function (e) {
    const sw = e.target.closest('.sw');
    if (!sw) return;
    if (sw.dataset.type === 'enemy' && Store.myRole === 'player') return;
    const t = Store.tokens.find(tk => tk.id === Store.selectedTokenId);
    if (!t || !canEditToken(t)) return;
    t.type = sw.dataset.type;
    this.querySelectorAll('.sw').forEach(s => s.classList.remove('selected'));
    sw.classList.add('selected');
    renderTokens();
    netSendUpdateToken(t.id, { type: t.type });
    openInspector(t.id); // refresca filas dependientes del tipo (clase, ficha, PG de enemigo)
  });

  el.insClass.addEventListener('change', function () {
    const t = Store.tokens.find(tk => tk.id === Store.selectedTokenId);
    if (!t || !canEditToken(t)) return;
    t.classKey = this.value || null;
    renderTokens();
    netSendUpdateToken(t.id, { classKey: t.classKey });
  });

  el.insImage.addEventListener('change', function (e) {
    const file = e.target.files[0];
    if (!file) return;
    const t = Store.tokens.find(tk => tk.id === Store.selectedTokenId);
    if (!t || !canEditToken(t)) return;
    const reader = new FileReader();
    reader.onload = function (ev) {
      t.image = ev.target.result;
      renderTokens();
      netSendUpdateToken(t.id, { image: t.image });
    };
    reader.readAsDataURL(file);
  });

  el.insClearImage.addEventListener('click', function () {
    const t = Store.tokens.find(tk => tk.id === Store.selectedTokenId);
    if (!t || !canEditToken(t)) return;
    t.image = null;
    renderTokens();
    netSendUpdateToken(t.id, { image: null });
  });

  el.insVisibilityBtn.addEventListener('click', function () {
    if (Store.myRole === 'player') return;
    const t = Store.tokens.find(tk => tk.id === Store.selectedTokenId);
    if (!t) return;
    t.hidden = !t.hidden;
    renderTokens();
    openInspector(t.id);
    netSendUpdateToken(t.id, { hidden: t.hidden });
  });

  el.insDelete.addEventListener('click', function () {
    if (Store.selectedTokenId) deleteToken(Store.selectedTokenId);
    el.inspector.classList.add('hidden');
  });
}
