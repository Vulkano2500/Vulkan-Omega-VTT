// ============================================================
// character.js — Lógica de la hoja de personaje (D&D 5e)
//
// Página independiente del tablero: no toca Store ni el WebSocket,
// vive por completo en este navegador (autoguardado en localStorage,
// tecla "Guardar"). El único puente hacia el resto de la app es el
// botón "Exportar para el tablero (.json)", que genera el archivo
// que playerBar.js (en el tablero) sabe leer para poblar la ficha
// del jugador — ver ese módulo para el formato exacto esperado
// (name / image / hp.current / hp.max).
// ============================================================

import { goViaLoading } from '../../utils/pageTransition.js';
import { ROUTES } from '../../config/constants.js';
import { openImageCropper } from '../../components/imageCropper/imageCropper.js';
import { buildBoardExport, downloadCharacterJson } from '../../utils/characterExport.js';

const STORAGE_KEY = 'vulkan-character-sheet-data';

const ABILITIES = [
  ['str', 'FUERZA'], ['dex', 'DESTREZA'], ['con', 'CONSTITUCIÓN'],
  ['int', 'INTELIGENCIA'], ['wis', 'SABIDURÍA'], ['cha', 'CARISMA'],
];
const SAVES = ABILITIES;
const SKILLS = [
  ['acrobacias', 'Acrobacias', 'dex'],
  ['trato_animales', 'Trato con Animales', 'wis'],
  ['arcanos', 'Arcanos', 'int'],
  ['atletismo', 'Atletismo', 'str'],
  ['engano', 'Engaño', 'cha'],
  ['historia', 'Historia', 'int'],
  ['perspicacia', 'Perspicacia', 'wis'],
  ['intimidacion', 'Intimidación', 'cha'],
  ['investigacion', 'Investigación', 'int'],
  ['medicina', 'Medicina', 'wis'],
  ['naturaleza', 'Naturaleza', 'int'],
  ['percepcion', 'Percepción', 'wis'],
  ['interpretacion', 'Interpretación', 'cha'],
  ['persuasion', 'Persuasión', 'cha'],
  ['religion', 'Religión', 'int'],
  ['juego_manos', 'Juego de Manos', 'dex'],
  ['sigilo', 'Sigilo', 'dex'],
  ['supervivencia', 'Supervivencia', 'wis'],
];

export function initCharacterSheet() {
  /* ---------- BUILD DOM ---------- */
  function buildAbilities() {
    const box = document.getElementById('abilitiesBox');
    box.style.display = 'grid';
    box.style.gridTemplateColumns = 'repeat(3,1fr)';
    box.style.gap = '8px';
    ABILITIES.forEach(([key, name]) => {
      const div = document.createElement('div');
      div.className = 'ability';
      div.innerHTML = `
        <div class="name">${name}</div>
        <div class="mod" id="mod_${key}">+0</div>
        <input class="score" type="number" min="1" max="30" value="10" data-field="score_${key}" id="score_${key}">
      `;
      box.appendChild(div);
    });
  }

  function buildSaves() {
    const box = document.getElementById('savesBox');
    SAVES.forEach(([key, name]) => {
      const row = document.createElement('div');
      row.className = 'row-line';
      row.innerHTML = `
        <input type="checkbox" data-field="save_prof_${key}" id="save_prof_${key}">
        <span class="val" id="save_val_${key}">+0</span>
        <span class="lbl">${name.charAt(0) + name.slice(1).toLowerCase()}</span>
      `;
      box.appendChild(row);
    });
  }

  function buildSkills() {
    const box = document.getElementById('skillsBox');
    SKILLS.forEach(([key, name, ability]) => {
      const row = document.createElement('div');
      row.className = 'row-line';
      row.innerHTML = `
        <input type="checkbox" data-field="skill_prof_${key}" id="skill_prof_${key}">
        <span class="val" id="skill_val_${key}">+0</span>
        <span class="lbl">${name}</span>
        <span class="abbr">(${ability})</span>
      `;
      box.appendChild(row);
    });
  }

  function buildAttacks() {
    const tbody = document.getElementById('atkTableBody');
    for (let i = 1; i <= 8; i++) {
      const tr = document.createElement('tr');
      tr.innerHTML = `
        <td><input type="text" data-field="atk${i}_name"></td>
        <td><input type="text" data-field="atk${i}_bonus"></td>
        <td><input type="text" data-field="atk${i}_dmg"></td>
      `;
      tbody.appendChild(tr);
    }
  }

  function buildSpellLevels() {
    const box = document.getElementById('spellLevelsBox');
    for (let lvl = 1; lvl <= 9; lvl++) {
      const div = document.createElement('div');
      div.className = 'spell-level-block';
      div.innerHTML = `
        <div class="spell-level-head">
          <div class="lvl-badge">${lvl}</div>
          <label>Espacios Totales</label><input type="text" data-field="slot${lvl}_total">
          <label>Gastados</label><input type="text" data-field="slot${lvl}_used">
        </div>
        <textarea rows="3" data-field="spells${lvl}" placeholder="Conjuros de nivel ${lvl} conocidos / preparados"></textarea>
      `;
      box.appendChild(div);
    }
  }

  buildAbilities();
  buildSaves();
  buildSkills();
  buildAttacks();
  buildSpellLevels();

  const backBtn = document.getElementById('backToHomeBtn');
  if (backBtn) {
    backBtn.addEventListener('click', (e) => {
      e.preventDefault();
      goViaLoading(ROUTES.home);
    });
  }

  /* ---------- CALCULATIONS ---------- */
  function abilityMod(score) { return Math.floor((score - 10) / 2); }
  function fmt(n) { return (n >= 0 ? '+' : '') + n; }
  function profBonus(level) { return Math.ceil(level / 4) + 1; }

  function computeAll() {
    const level = parseInt(document.getElementById('levelInput').value) || 1;
    const pb = profBonus(level);
    document.getElementById('profBonusDisplay').value = fmt(pb);

    const scores = {};
    ABILITIES.forEach(([key]) => {
      const score = parseInt(document.getElementById('score_' + key).value) || 10;
      scores[key] = score;
      const m = abilityMod(score);
      document.getElementById('mod_' + key).textContent = fmt(m);
    });

    // saves
    SAVES.forEach(([key]) => {
      const prof = document.getElementById('save_prof_' + key).checked;
      const val = abilityMod(scores[key]) + (prof ? pb : 0);
      document.getElementById('save_val_' + key).textContent = fmt(val);
    });

    // skills
    let perceptionVal = 0;
    SKILLS.forEach(([key, name, ability]) => {
      const prof = document.getElementById('skill_prof_' + key).checked;
      const val = abilityMod(scores[ability]) + (prof ? pb : 0);
      document.getElementById('skill_val_' + key).textContent = fmt(val);
      if (key === 'percepcion') perceptionVal = val;
    });
    document.getElementById('passivePerception').textContent = 10 + perceptionVal;

    // initiative
    document.getElementById('initiativeDisplay').value = fmt(abilityMod(scores.dex));

    // spellcasting
    const spellAbility = document.getElementById('spellAbilitySelect').value;
    if (spellAbility) {
      const sMod = abilityMod(scores[spellAbility]);
      document.getElementById('spellDcDisplay').value = 8 + pb + sMod;
      document.getElementById('spellAtkDisplay').value = fmt(pb + sMod);
    } else {
      document.getElementById('spellDcDisplay').value = '—';
      document.getElementById('spellAtkDisplay').value = '—';
    }
  }

  document.addEventListener('input', (e) => {
    // mantiene sincronizados los 3 campos "nombre del personaje" (uno por página)
    if (e.target.matches('[data-field^="char_name"]')) {
      const val = e.target.value;
      document.querySelectorAll('[data-field^="char_name"]').forEach(el => { if (el !== e.target) el.value = val; });
    }
    computeAll();
  });
  document.addEventListener('change', computeAll);

  /* ---------- MENÚ PLEGABLE (header) ---------- */
  const menuBtn = document.getElementById('charMenuBtn');
  const menuPanel = document.getElementById('charMenuPanel');
  const menuBackdrop = document.getElementById('charMenuBackdrop');

  function setMenuOpen(open) {
    menuBtn.classList.toggle('open', open);
    menuBtn.setAttribute('aria-expanded', String(open));
    menuPanel.classList.toggle('open', open);
    menuPanel.setAttribute('aria-hidden', String(!open));
    menuBackdrop.classList.toggle('show', open);
  }

  menuBtn.addEventListener('click', () => setMenuOpen(!menuPanel.classList.contains('open')));
  menuBackdrop.addEventListener('click', () => setMenuOpen(false));
  // Cualquier opción del menú lo cierra al elegirla (incluye el label
  // de "Importar .json": cerrar el menú no interrumpe el selector de
  // archivo nativo que ya se disparó).
  menuPanel.querySelectorAll('.char-menu-item').forEach(item => {
    item.addEventListener('click', () => setMenuOpen(false));
  });

  /* ---------- NAVEGACIÓN ENTRE PÁGINAS (anterior / siguiente) ----------
     Reemplaza a las antiguas pestañas: en la página 1 solo hay
     "siguiente" (derecha), en la 2 hay ambas, en la 3 solo "anterior"
     (izquierda) — ver updatePageNav(). */
  const PAGE_ORDER = ['page1', 'page2', 'page3'];
  const prevPageBtn = document.getElementById('prevPageBtn');
  const nextPageBtn = document.getElementById('nextPageBtn');

  function currentPageId() {
    const activeEl = document.querySelector('.sheet-page.active');
    return activeEl ? activeEl.id : PAGE_ORDER[0];
  }

  function updatePageNav() {
    const idx = PAGE_ORDER.indexOf(currentPageId());
    if (prevPageBtn) prevPageBtn.classList.toggle('hidden', idx <= 0);
    if (nextPageBtn) nextPageBtn.classList.toggle('hidden', idx >= PAGE_ORDER.length - 1);
  }

  function activateTab(tabId) {
    document.querySelectorAll('.sheet-page').forEach(p => p.classList.toggle('active', p.id === tabId));
    updatePageNav();
  }

  prevPageBtn.addEventListener('click', () => {
    const idx = PAGE_ORDER.indexOf(currentPageId());
    if (idx > 0) activateTab(PAGE_ORDER[idx - 1]);
  });
  nextPageBtn.addEventListener('click', () => {
    const idx = PAGE_ORDER.indexOf(currentPageId());
    if (idx < PAGE_ORDER.length - 1) activateTab(PAGE_ORDER[idx + 1]);
  });

  updatePageNav();

  /* ---------- IMAGE UPLOAD ----------
     Antes de aceptar la imagen se abre el editor de recorte (ver
     imageCropper.js): el usuario elige qué parte de la foto usar en
     un área cuadrada, con zoom y desplazamiento. Si cancela, se
     conserva la imagen anterior (si había una) y no se guarda nada
     nuevo — ver openImageCropper(). */
  document.getElementById('imageInput').addEventListener('change', (e) => {
    const file = e.target.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = async (ev) => {
      const hadPreviousImage = !!document.getElementById('appearanceImageField').value;
      const cropped = await openImageCropper(ev.target.result);
      e.target.value = ''; // permite volver a elegir el mismo archivo si se cancela
      if (!cropped) {
        setStatus(hadPreviousImage
          ? 'Recorte cancelado — se conserva la imagen anterior.'
          : 'Recorte cancelado.');
        return;
      }
      document.getElementById('appearanceImageField').value = cropped;
      setPortrait(cropped);
      setStatus('Imagen cargada. Recuerda pulsar Guardar.');
    };
    reader.readAsDataURL(file);
  });

  function setPortrait(dataUrl) {
    const img = document.getElementById('portraitImg');
    const placeholder = document.querySelector('#portraitBox .placeholder');
    if (dataUrl) {
      img.src = dataUrl;
      img.style.display = 'block';
      placeholder.style.display = 'none';
    } else {
      img.style.display = 'none';
      placeholder.style.display = 'block';
    }
  }

  /* ---------- SAVE / LOAD (localStorage) ----------
     A diferencia del documento original (pensado para correr dentro
     de un artifact con window.storage), esta página vive en el sitio
     real del usuario, así que el borrador de trabajo se guarda con
     localStorage — normal en cualquier sitio, no tiene las
     restricciones de los artifacts de Claude. */
  function collectData() {
    const data = {};
    document.querySelectorAll('[data-field]').forEach(el => {
      if (el.type === 'checkbox') {
        data[el.dataset.field] = el.checked;
      } else {
        data[el.dataset.field] = el.value;
      }
    });
    return data;
  }

  function applyData(data) {
    document.querySelectorAll('[data-field]').forEach(el => {
      const key = el.dataset.field;
      if (!(key in data)) return;
      if (el.type === 'checkbox') {
        el.checked = !!data[key];
      } else {
        el.value = data[key];
      }
    });
    if (data.appearance_image) {
      setPortrait(data.appearance_image);
    }
    computeAll();
  }

  function setStatus(msg) {
    document.getElementById('statusMsg').textContent = msg;
  }

  function saveData() {
    try {
      const data = collectData();
      localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
      setStatus('Guardado ✓ — ' + new Date().toLocaleTimeString());
    } catch (err) {
      console.error(err);
      setStatus('Error al guardar.');
    }
  }

  function loadData() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        applyData(JSON.parse(raw));
        setStatus('Datos guardados cargados.');
      } else {
        computeAll();
        setStatus('Hoja en blanco. Rellénala y pulsa Guardar.');
      }
    } catch (err) {
      computeAll();
      setStatus('Hoja en blanco. Rellénala y pulsa Guardar.');
    }
  }

  document.getElementById('btnSave').addEventListener('click', saveData);

  document.getElementById('btnReset').addEventListener('click', () => {
    if (!confirm('¿Reiniciar toda la hoja de personaje? Esto borrará los datos guardados.')) return;
    document.querySelectorAll('[data-field]').forEach(el => {
      if (el.type === 'checkbox') el.checked = false;
      else if (el.tagName === 'SELECT') el.value = '';
      else el.value = '';
    });
    document.getElementById('levelInput').value = 1;
    ABILITIES.forEach(([key]) => { document.getElementById('score_' + key).value = 10; });
    setPortrait(null);
    computeAll();
    try { localStorage.removeItem(STORAGE_KEY); } catch (e) {}
    setStatus('Hoja reiniciada.');
  });

  /* ---------- EXPORT TO IMAGE ---------- */
  async function exportPage(pageId, filename) {
    const original = currentPageId();
    activateTab(pageId);
    await new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)));
    const pageEl = document.getElementById(pageId);
    // Fondo de captura acorde al tema oscuro (antes era el color parchment).
    const bg = getComputedStyle(document.documentElement).getPropertyValue('--dark-2').trim() || '#242424';
    const canvas = await html2canvas(pageEl, { scale: 2, backgroundColor: bg, useCORS: true });
    activateTab(original);
    return new Promise(resolve => {
      canvas.toBlob(blob => {
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = filename;
        document.body.appendChild(a);
        a.click();
        a.remove();
        setTimeout(() => URL.revokeObjectURL(url), 4000);
        resolve();
      }, 'image/png');
    });
  }

  document.getElementById('btnExportCurrent').addEventListener('click', async () => {
    const current = currentPageId();
    const names = { page1: 'hoja-personaje-pagina-1.png', page2: 'hoja-personaje-pagina-2.png', page3: 'hoja-personaje-pagina-3.png' };
    setStatus('Exportando imagen…');
    await exportPage(current, names[current]);
    setStatus('Imagen exportada ✓');
  });

  document.getElementById('btnExportAll').addEventListener('click', async () => {
    setStatus('Exportando las 3 páginas…');
    await exportPage('page1', 'hoja-personaje-pagina-1.png');
    await exportPage('page2', 'hoja-personaje-pagina-2.png');
    await exportPage('page3', 'hoja-personaje-pagina-3.png');
    setStatus('Las 3 páginas fueron exportadas ✓');
  });

  /* ---------- EXPORT / IMPORT .json (integración con el tablero) ----------
     El .json exportado trae en la raíz los campos que playerBar.js lee
     para la barra de jugador (name / image / hp.current / hp.max), más
     un resumen de identidad. Además guarda el volcado completo de
     campos bajo "sheet", así este mismo archivo sirve para reimportar
     la hoja completa aquí (con el botón "Importar .json") en otro
     navegador o como respaldo.

     buildBoardExport() / downloadCharacterJson() viven en
     utils/characterExport.js — characterSheet.js (panel de ficha del
     tablero) las reutiliza en su propio botón "Exportar" (independiente
     de "Guardar"), así ambos flujos generan siempre el mismo formato. */
  document.getElementById('btnExportJson').addEventListener('click', () => {
    const raw = collectData();
    const payload = buildBoardExport(raw);
    downloadCharacterJson(payload);
    setStatus('Personaje exportado — impórtalo desde la barra de jugador en el tablero.');
  });

  document.getElementById('importJsonInput').addEventListener('change', (e) => {
    const file = e.target.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (ev) => {
      try {
        const parsed = JSON.parse(ev.target.result);
        // Acepta tanto un export completo de esta misma herramienta
        // (con .sheet) como un volcado plano de campos.
        const raw = parsed.sheet || parsed;
        applyData(raw);
        setStatus('Personaje importado ✓. Recuerda pulsar Guardar.');
      } catch (err) {
        setStatus('No se pudo leer ese archivo .json.');
      }
      e.target.value = '';
    };
    reader.readAsText(file);
  });

  /* ---------- INIT ---------- */
  loadData();
}
