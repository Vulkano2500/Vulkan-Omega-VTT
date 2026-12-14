// ============================================================
// tokenCreateModal.js — Modal de configuración previa de fichas
//
// Ninguna ficha se añade al tablero (ni se sincroniza con los demás
// clientes) hasta que el GM confirme aquí: imagen, tipo (Personaje /
// NPC / Enemigo), Puntos de Golpe iniciales (solo Personaje/Enemigo
// — un NPC no lleva PG por defecto) y visibilidad inicial para los
// jugadores.
//
// Módulo autocontenido y desacoplado de tokens.js a propósito: solo
// conoce el DOM del modal y expone initTokenCreateModal(onConfirm),
// donde onConfirm(draft) recibe el resultado ya validado
// { name, type, color, image, hpMax, hidden } y es quien decide cómo
// construir y enviar la ficha real (tokens.js). Así, agregar un
// nuevo tipo de ficha o un atributo nuevo en el futuro solo implica
// tocar este archivo y el "draft" que produce, sin tocar la lógica
// de red ni de renderizado del tablero.
// ============================================================

import { el } from '../../core/dom.js';
import { Store } from '../../core/state.js';

let _onConfirm = null;
let _selectedType = 'pc';
let _imageDataUrl = null;
let _hidden = false;

// Tipos de ficha que llevan Puntos de Golpe. Centralizado aquí para
// que sumar un tipo nuevo con PG en el futuro sea un cambio de una
// sola línea.
const TYPES_WITH_HP = new Set(['pc', 'enemy']);

function resetForm() {
  el.tcName.value = '';
  _selectedType = 'pc';
  el.tcTypePick.querySelectorAll('.sw').forEach(s => s.classList.toggle('selected', s.dataset.type === 'pc'));
  el.tcColor.value = '#3EEDE7';
  _imageDataUrl = null;
  el.tcImage.value = '';
  el.tcImagePreviewRow.style.display = 'none';
  el.tcImagePreview.src = '';
  el.tcHp.value = '';
  _hidden = false;
  updateVisibilityBtn();
  updateHpRowVisibility();
  updateHint();
}

function updateHpRowVisibility() {
  el.tcHpRow.style.display = TYPES_WITH_HP.has(_selectedType) ? '' : 'none';
}

function updateVisibilityBtn() {
  el.tcVisibilityBtn.textContent = _hidden
    ? '🙈 Oculta para jugadores (solo GM)'
    : '👁️ Visible para jugadores';
  el.tcVisibilityBtn.classList.toggle('active', _hidden);
}

function updateHint() {
  if (_selectedType === 'npc') {
    el.tcHint.textContent = 'Los NPC no llevan Puntos de Golpe por defecto.';
  } else if (_selectedType === 'enemy') {
    el.tcHint.textContent = 'Los PG de un Enemigo nunca son visibles para los jugadores: solo tú podrás consultarlos y modificarlos.';
  } else {
    el.tcHint.textContent = 'Podrás editar los Puntos de Golpe en cualquier momento desde la ficha.';
  }
}

export function openTokenCreateModal() {
  // Antes reservado solo al GM. Ahora también lo abre el jugador desde
  // "Agregar NPC" en su menú lateral (ver playerMenu.js); el propio
  // handler de tcTypePick más abajo evita que un jugador pueda
  // cambiar el tipo a "Personaje" o "Enemigo" una vez adentro.
  resetForm();
  el.tokenCreateBackdrop.classList.add('show');
  el.tokenCreateModal.classList.add('show');
  setTimeout(() => el.tcName.focus(), 50);
}

export function closeTokenCreateModal() {
  el.tokenCreateBackdrop.classList.remove('show');
  el.tokenCreateModal.classList.remove('show');
}

export function initTokenCreateModal(onConfirm) {
  _onConfirm = onConfirm;

  el.addTokenBtn.addEventListener('click', openTokenCreateModal);
  el.tokenCreateClose.addEventListener('click', closeTokenCreateModal);
  el.tcCancelBtn.addEventListener('click', closeTokenCreateModal);
  el.tokenCreateBackdrop.addEventListener('click', closeTokenCreateModal);

  el.tcTypePick.addEventListener('click', (e) => {
    const sw = e.target.closest('.sw');
    if (!sw) return;
    // Un jugador solo puede crear NPC desde este modal (lo abre desde
    // "Agregar NPC" en su menú); Personaje y Enemigo siguen siendo
    // exclusivos del GM, aunque los botones sigan presentes en el DOM.
    if (Store.myRole === 'player' && sw.dataset.type !== 'npc') return;
    _selectedType = sw.dataset.type;
    el.tcTypePick.querySelectorAll('.sw').forEach(s => s.classList.remove('selected'));
    sw.classList.add('selected');
    updateHpRowVisibility();
    updateHint();
  });

  el.tcImage.addEventListener('change', (e) => {
    const file = e.target.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (ev) => {
      _imageDataUrl = ev.target.result;
      el.tcImagePreview.src = _imageDataUrl;
      el.tcImagePreviewRow.style.display = '';
    };
    reader.readAsDataURL(file);
  });

  el.tcImageClear.addEventListener('click', () => {
    _imageDataUrl = null;
    el.tcImage.value = '';
    el.tcImagePreviewRow.style.display = 'none';
  });

  el.tcVisibilityBtn.addEventListener('click', () => {
    _hidden = !_hidden;
    updateVisibilityBtn();
  });

  el.tcConfirmBtn.addEventListener('click', () => {
    const name = el.tcName.value.trim()
      || (_selectedType === 'pc' ? 'Personaje' : _selectedType === 'npc' ? 'NPC' : 'Enemigo');

    let hpMax = null;
    if (TYPES_WITH_HP.has(_selectedType)) {
      const raw = el.tcHp.value.trim();
      if (raw !== '') {
        const n = parseInt(raw, 10);
        if (isNaN(n) || n < 0) {
          alert('Los Puntos de Golpe deben ser un número igual o mayor que 0.');
          return;
        }
        hpMax = n;
      }
    }

    const draft = {
      name,
      type: _selectedType,
      color: el.tcColor.value || '#3EEDE7',
      image: _imageDataUrl,
      hpMax,
      hidden: _hidden,
    };

    closeTokenCreateModal();
    if (_onConfirm) _onConfirm(draft);
  });
}
