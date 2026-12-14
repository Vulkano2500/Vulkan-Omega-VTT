// ============================================================
// objects.js — Objetos decorativos: creación, render, inspector
// Exclusivo del GM (crear/editar/mover/ocultar/eliminar).
// ============================================================

import { Store } from '../../core/state.js';
import { el } from '../../core/dom.js';
import { escapeHtml } from '../../utils/helpers.js';
import { bindSizeTriple } from '../../utils/uiControls.js';
import {
  netSendAddObject, netSendUpdateObject, netSendDeleteObject,
} from '../../services/network.js';

let pendingObjectImage = null; // { dataUrl, naturalW, naturalH, fileName }
let widthCtl = null, heightCtl = null;

export function renderObjects() {
  el.objectLayer.innerHTML = '';
  Store.objects.forEach(o => {
    const objEl = document.createElement('div');
    const isGm = Store.myRole === 'gm' || Store.myRole === 'offline';
    objEl.className = 'obj-item'
      + (o.id === Store.selectedObjectId ? ' selected' : '')
      + (o.hidden ? ' hidden-flag' : '')
      + (isGm ? ' gm-editable' : '');
    objEl.dataset.id = o.id;
    objEl.style.width = o.width + 'px';
    objEl.style.height = o.height + 'px';
    objEl.style.left = o.x + 'px';
    objEl.style.top = o.y + 'px';
    objEl.style.backgroundImage = `url(${o.image})`;
    if (o.hidden && isGm) {
      const badge = document.createElement('div');
      badge.className = 'obj-eye-badge';
      badge.textContent = '🙈';
      objEl.appendChild(badge);
    }
    if (isGm) {
      objEl.addEventListener('pointerdown', function (e) {
        if (Store.mode !== 'move') return;
        e.stopPropagation();
        try { objEl.setPointerCapture(e.pointerId); } catch (err) {}
        document.body.classList.add('no-select');
        window.__vulkanDrag.draggingObject = o;
        window.__vulkanDrag.objectMoved = false;
        const p = window.__vulkanViewport.screenToWorld(e.clientX, e.clientY);
        window.__vulkanDrag.dragObjectOffset = { x: p.x - o.x, y: p.y - o.y };
      });
    }
    el.objectLayer.appendChild(objEl);
  });
  renderObjectList();
}

export function positionObjectElement(o) {
  const objEl = el.objectLayer.querySelector(`.obj-item[data-id="${o.id}"]`);
  if (objEl) { objEl.style.left = o.x + 'px'; objEl.style.top = o.y + 'px'; }
}

function renderObjectList() {
  const listSection = el.objectsListSection;
  if (Store.myRole === 'player') {
    listSection.style.display = 'none';
    return;
  }
  listSection.style.display = '';
  const list = el.objectList;
  list.innerHTML = '';
  if (Store.objects.length === 0) {
    list.innerHTML = '<div class="empty-msg">Aún no hay objetos.</div>';
    return;
  }
  Store.objects.forEach(o => {
    const item = document.createElement('div');
    item.className = 'token-list-item' + (o.id === Store.selectedObjectId ? ' active' : '');
    const visBadge = o.hidden
      ? '<span class="visibility-badge hidden">🙈 Oculto</span>'
      : '<span class="visibility-badge visible">👁️ Visible</span>';
    item.innerHTML = `<span class="name">${escapeHtml(o.name)}</span>${visBadge}<span class="del" title="Eliminar">✕</span>`;
    item.querySelector('.del').addEventListener('click', function (e) {
      e.stopPropagation();
      deleteObject(o.id);
    });
    item.addEventListener('click', function (e) {
      if (e.target.classList.contains('del')) return;
      selectObject(o.id);
    });
    list.appendChild(item);
  });
}

export function selectObject(id) {
  if (Store.myRole === 'player') return;
  Store.selectedObjectId = id;
  renderObjects();
  openObjectInspector(id);
}

export function deleteObject(id) {
  if (Store.myRole === 'player') return;
  Store.objects = Store.objects.filter(o => o.id !== id);
  if (Store.selectedObjectId === id) {
    Store.selectedObjectId = null;
    el.objectInspector.classList.add('hidden');
  }
  renderObjects();
  netSendDeleteObject(id);
}

export function openObjectInspector(id) {
  const o = Store.objects.find(ob => ob.id === id);
  if (!o) return;
  el.objectInspector.classList.remove('hidden');
  el.objName.value = o.name;
  widthCtl.setSilently(o.width);
  heightCtl.setSilently(o.height);
  const visBtn = el.objVisibilityBtn;
  visBtn.textContent = o.hidden ? '🙈 Oculto (clic para mostrar)' : '👁️ Visible (clic para ocultar)';
  visBtn.classList.toggle('active', o.hidden);
}

function applyObjectResize(newW, newH) {
  const o = Store.objects.find(ob => ob.id === Store.selectedObjectId);
  if (!o) return;
  const oldW = o.width, oldH = o.height;
  const dx = (newW - oldW) / 2, dy = (newH - oldH) / 2;
  o.width = newW; o.height = newH; o.x -= dx; o.y -= dy;
  renderObjects();
  netSendUpdateObject(o.id, { width: o.width, height: o.height, x: o.x, y: o.y });
}

export function initObjectControls() {
  el.objectInput.addEventListener('change', function (e) {
    const file = e.target.files[0];
    const statusEl = el.objectImageStatus;
    const addBtn = el.addObjectBtn;
    if (!file) {
      pendingObjectImage = null;
      statusEl.textContent = 'Ninguna imagen elegida todavía.';
      addBtn.disabled = true;
      return;
    }
    const reader = new FileReader();
    reader.onload = function (ev) {
      const img = new Image();
      img.onload = function () {
        pendingObjectImage = {
          dataUrl: ev.target.result,
          naturalW: img.naturalWidth,
          naturalH: img.naturalHeight,
          fileName: file.name,
        };
        statusEl.textContent = '✅ Imagen lista: ' + file.name + ' — presiona "Añadir objeto".';
        addBtn.disabled = false;
      };
      img.onerror = function () {
        pendingObjectImage = null;
        statusEl.textContent = 'No se pudo leer esa imagen. Intenta con otro archivo.';
        addBtn.disabled = true;
      };
      img.src = ev.target.result;
    };
    reader.readAsDataURL(file);
  });

  el.addObjectBtn.addEventListener('click', function () {
    if (Store.myRole === 'player') return;
    if (!pendingObjectImage) return;
    const name = el.objectName.value.trim() || 'Objeto';
    const rect = el.viewport.getBoundingClientRect();
    const center = window.__vulkanViewport.screenToWorld(rect.left + rect.width / 2, rect.top + rect.height / 2);
    const maxW = Store.gridPx * 2;
    let w = pendingObjectImage.naturalW, h = pendingObjectImage.naturalH;
    if (w > maxW) { const ratio = maxW / w; w = maxW; h = h * ratio; }
    const object = {
      id: 'o' + (Store.objectIdSeq++),
      name,
      image: pendingObjectImage.dataUrl,
      x: center.x - w / 2,
      y: center.y - h / 2,
      width: w, height: h,
      hidden: false,
    };
    Store.objects.push(object);
    el.objectName.value = '';
    pendingObjectImage = null;
    el.objectInput.value = '';
    el.objectImageStatus.textContent = 'Ninguna imagen elegida todavía.';
    el.addObjectBtn.disabled = true;
    renderObjects();
    selectObject(object.id);
    netSendAddObject(object);
  });

  el.closeObjectInspector.addEventListener('click', function () {
    el.objectInspector.classList.add('hidden');
    Store.selectedObjectId = null;
    renderObjects();
  });

  el.objName.addEventListener('input', function () {
    const o = Store.objects.find(ob => ob.id === Store.selectedObjectId);
    if (!o) return;
    o.name = this.value;
    renderObjects();
    el.objName.focus();
    netSendUpdateObject(o.id, { name: o.name });
  });

  // Ancho y alto: campo exacto + slider + botones +/- sincronizados,
  // enlazados entre sí cuando "Mantener proporción" está activo.
  widthCtl = bindSizeTriple({
    numberEl: el.objWidth, rangeEl: el.objWidthRange, minusEl: el.objWidthMinus, plusEl: el.objWidthPlus,
    min: 5, max: 4000, step: 1,
    onChange(newW) {
      const o = Store.objects.find(ob => ob.id === Store.selectedObjectId);
      if (!o) return;
      const lock = el.objLockAspect.checked;
      const newH = lock ? newW * (o.height / o.width) : o.height;
      if (lock) heightCtl.setSilently(newH);
      applyObjectResize(newW, newH);
    },
  });
  heightCtl = bindSizeTriple({
    numberEl: el.objHeight, rangeEl: el.objHeightRange, minusEl: el.objHeightMinus, plusEl: el.objHeightPlus,
    min: 5, max: 4000, step: 1,
    onChange(newH) {
      const o = Store.objects.find(ob => ob.id === Store.selectedObjectId);
      if (!o) return;
      const lock = el.objLockAspect.checked;
      const newW = lock ? newH * (o.width / o.height) : o.width;
      if (lock) widthCtl.setSilently(newW);
      applyObjectResize(newW, newH);
    },
  });

  el.objVisibilityBtn.addEventListener('click', function () {
    const o = Store.objects.find(ob => ob.id === Store.selectedObjectId);
    if (!o) return;
    o.hidden = !o.hidden;
    renderObjects();
    openObjectInspector(o.id);
    netSendUpdateObject(o.id, { hidden: o.hidden });
  });

  el.objDelete.addEventListener('click', function () {
    if (Store.selectedObjectId) deleteObject(Store.selectedObjectId);
    el.objectInspector.classList.add('hidden');
  });
}
