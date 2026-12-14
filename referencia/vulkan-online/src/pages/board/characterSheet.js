// ============================================================
// characterSheet.js — Panel inferior de ficha de personaje completa
//
// Muestra y permite editar TODA la información guardada por el
// creador de fichas (character.html), no solo PG + imagen: puntos
// de golpe, características, tiradas de salvación, combate,
// rasgos de personalidad, equipo, ataques y conjuros.
//
// Lo usan tanto playerBar.js (doble clic en el propio retrato,
// jugador viendo/editando SU ficha) como tokens.js (botón "Ver
// ficha" o doble clic en cualquier ficha de tipo PC — el GM puede
// ver/editar la de cualquiera). El permiso de edición se decide con
// canEditToken() (dueño de la ficha, o GM), igual que el resto de
// campos de una ficha.
//
// Los cambios se guardan en t.sheet (volcado de campos "planos",
// mismas claves data-field que usa character.html) y se sincronizan
// al vuelo por WebSocket via netSendUpdateToken — así el GM ve al
// instante si un jugador sube o baja sus PG, y viceversa.
// ============================================================

import { Store } from '../../core/state.js';
import { el } from '../../core/dom.js';
import { canEditToken } from '../../core/state.js';
import { netSendUpdateToken } from '../../services/network.js';
import { ALL_CLASSES } from '../../config/constants.js';
import { buildBoardExport, downloadCharacterJson } from '../../utils/characterExport.js';

const ABILITIES = [
  ['str', 'Fuerza'], ['dex', 'Destreza'], ['con', 'Constitución'],
  ['int', 'Inteligencia'], ['wis', 'Sabiduría'], ['cha', 'Carisma'],
];

// Mismas claves, nombres y característica asociada que usa el creador
// de fichas (SKILLS en src/pages/character/character.js). Si allá se
// agrega o renombra una habilidad, hay que reflejarlo acá: el dato
// viaja como `skill_prof_<key>` dentro de t.sheet, así que las claves
// tienen que coincidir exactamente o la competencia no se reconoce.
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

// Abreviatura corta de cada característica, para la etiqueta "(DES)"
// que acompaña a cada habilidad.
const ABILITY_ABBR = {
  str: 'FUE', dex: 'DES', con: 'CON', int: 'INT', wis: 'SAB', cha: 'CAR',
};

const BASIC_FIELDS = [
  ['player_name', 'Jugador'], ['race', 'Raza'], ['class_level', 'Clase y Nivel'],
  ['background', 'Trasfondo'], ['alignment', 'Alineamiento'], ['level', 'Nivel'],
  ['xp', 'Experiencia'], ['inspiration', 'Inspiración'],
  ['ac', 'CA'], ['speed', 'Velocidad'], ['hit_dice', 'Dado de golpe'],
  ['age', 'Edad'], ['height', 'Altura'], ['weight', 'Peso'],
  ['eyes', 'Ojos'], ['skin', 'Piel'], ['hair', 'Cabello'], ['symbol', 'Símbolo'],
  ['other_prof_lang', 'Otras competencias e idiomas'],
];

const LONG_FIELDS_PERSONALITY = [
  ['personality_traits', 'Rasgos de Personalidad'],
  ['ideals', 'Ideales'],
  ['bonds', 'Vínculos'],
  ['flaws', 'Defectos'],
];

const LONG_FIELDS_TRAITS = [
  ['features', 'Rasgos y Dotes'],
  ['additional_features', 'Rasgos Adicionales'],
  ['allies_orgs', 'Aliados y Organizaciones'],
  ['backstory', 'Historia del Personaje'],
];

const COIN_FIELDS = [
  ['coin_pc', 'Cobre'], ['coin_pp', 'Plata'], ['coin_pe', 'Electro'],
  ['coin_po', 'Oro'], ['coin_ppi', 'Platino'],
];

let _openTokenId = null;
let _dirty = false;
let _snapshot = null;
let _statusTimer = null;

function abilityMod(score) { return Math.floor(((parseInt(score, 10) || 10) - 10) / 2); }
function fmtMod(n) { return (n >= 0 ? '+' : '') + n; }
function profBonus(level) { return Math.ceil((parseInt(level, 10) || 1) / 4) + 1; }

function escAttr(v) {
  return String(v == null ? '' : v)
    .replace(/&/g, '&amp;').replace(/"/g, '&quot;')
    .replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

function sv(sheet, key) { return sheet && sheet[key] != null ? sheet[key] : ''; }

function getToken(id) { return Store.tokens.find(t => t.id === id) || null; }

function getMyToken() {
  return Store.tokens.find(t => t.owner === Store.myClientId) || null;
}

// ---------- Bloques de construcción de HTML ----------

function fieldRow(sheet, key, label, dis) {
  return `<div class="char-field">
    <label>${label}</label>
    <input type="text" data-field="${key}" value="${escAttr(sv(sheet, key))}" ${dis}>
  </div>`;
}

function textareaRow(sheet, key, label, dis) {
  return `<div class="char-textarea-field">
    <label>${label}</label>
    <textarea rows="3" data-field="${key}" ${dis}>${escAttr(sv(sheet, key))}</textarea>
  </div>`;
}

function buildHpSection(t, dis) {
  const sheet = t.sheet || {};
  const cur = t.hpCurrent != null ? t.hpCurrent : (parseFloat(sv(sheet, 'hp_current')) || 0);
  const max = t.hpMax != null ? t.hpMax : (parseFloat(sv(sheet, 'hp_max')) || 0);
  const temp = sv(sheet, 'hp_temp');
  const pct = max > 0 ? Math.max(0, Math.min(100, (cur / max) * 100)) : 0;
  const barColor = pct <= 25 ? 'var(--error)' : pct <= 50 ? 'var(--warning)' : 'var(--gradient-primary)';
  const deathRow = (n, kind) => `<input type="checkbox" data-field="death_${kind}_${n}" ${sv(sheet, `death_${kind}_${n}`) ? 'checked' : ''} ${dis}>`;
  return `
  <div class="char-sheet-section char-hp-block">
    <div class="char-sheet-title">Puntos de Golpe</div>
    <div class="char-hp-bar-outer"><div class="char-hp-bar-fill" id="charHpBarFill" style="width:${pct}%;background:${barColor}"></div></div>
    <div class="char-hp-inputs">
      <div class="char-field"><label>Actuales</label><input type="number" data-field="hp_current" value="${escAttr(cur)}" ${dis}></div>
      <div class="char-field"><label>Máximos</label><input type="number" data-field="hp_max" value="${escAttr(max)}" ${dis}></div>
      <div class="char-field"><label>Temporales</label><input type="number" data-field="hp_temp" value="${escAttr(temp)}" ${dis}></div>
    </div>
    ${dis ? '' : `<div class="char-hp-btns">
      <button type="button" class="btn" data-hp-delta="-5">−5</button>
      <button type="button" class="btn" data-hp-delta="-1">−1</button>
      <button type="button" class="btn" data-hp-delta="1">+1</button>
      <button type="button" class="btn" data-hp-delta="5">+5</button>
    </div>`}
    <div class="char-death-saves">
      <span>Salvaciones de Muerte</span>
      <label>Éxitos ${deathRow(1, 'success')}${deathRow(2, 'success')}${deathRow(3, 'success')}</label>
      <label>Fallos ${deathRow(1, 'fail')}${deathRow(2, 'fail')}${deathRow(3, 'fail')}</label>
    </div>
  </div>`;
}

function buildAbilitiesSection(sheet, dis) {
  const level = sv(sheet, 'level') || 1;
  const pb = profBonus(level);
  // En el tablero interesa el MODIFICADOR, que es lo que se suma a las
  // tiradas — no la puntuación bruta (un 18 de Fuerza se lee como
  // "+4"). El valor bruto sigue estando y se puede editar, pero queda
  // guardado detrás del botón "Editar valores" de más abajo, para que
  // no compita visualmente con el número que de verdad se usa en
  // partida. En fichas ajenas (solo lectura) ni siquiera se muestra.
  const boxes = ABILITIES.map(([key, label]) => {
    const score = sv(sheet, 'score_' + key) || 10;
    return `<div class="char-ability-box">
      <div class="char-ability-name">${label}</div>
      <div class="char-ability-mod" id="charMod_${key}">${fmtMod(abilityMod(score))}</div>
      <input type="number" min="1" max="30" class="char-ability-score char-score-editable hidden" data-field="score_${key}" data-ability="${key}" value="${escAttr(score)}" ${dis}>
    </div>`;
  }).join('');
  const saves = ABILITIES.map(([key, label]) => {
    const prof = !!sv(sheet, 'save_prof_' + key);
    const score = sv(sheet, 'score_' + key) || 10;
    const val = abilityMod(score) + (prof ? pb : 0);
    return `<div class="char-save-row">
      <input type="checkbox" data-field="save_prof_${key}" data-save="${key}" ${prof ? 'checked' : ''} ${dis}>
      <span class="char-save-val" id="charSave_${key}">${fmtMod(val)}</span>
      <span class="char-save-lbl">${label}</span>
    </div>`;
  }).join('');
  return `
  <div class="char-sheet-section">
    <div class="char-sheet-title">Características <span class="char-sheet-subtitle">Bonif. competencia ${fmtMod(pb)}</span></div>
    <div class="char-abilities-grid">${boxes}</div>
    ${dis ? '' : `<button type="button" class="btn char-scores-toggle" id="charScoresToggle">✏️ Editar valores</button>`}
  </div>
  <div class="char-sheet-section">
    <div class="char-sheet-title">Tiradas de Salvación</div>
    <div class="char-saves-grid">${saves}</div>
  </div>`;
}

// Habilidades: el número que se suma a la tirada ya viene con el
// bonificador de competencia incluido cuando corresponde. Para que se
// note de un vistazo CUÁLES son competentes (que es justo lo que uno
// necesita saber en mesa), van marcadas de dos formas a la vez —
// checkbox tildado y el texto resaltado en color de acento— porque
// solo color no se distingue bien con daltonismo ni en pantallas con
// poco contraste.
function buildSkillsSection(sheet, dis) {
  const level = sv(sheet, 'level') || 1;
  const pb = profBonus(level);
  const rows = SKILLS.map(([key, label, ability]) => {
    const prof = !!sv(sheet, 'skill_prof_' + key);
    const mod = abilityMod(sv(sheet, 'score_' + ability) || 10);
    const val = mod + (prof ? pb : 0);
    return `<div class="char-skill-row${prof ? ' is-prof' : ''}" id="charSkillRow_${key}">
      <input type="checkbox" data-field="skill_prof_${key}" data-skill="${key}" data-skill-ability="${ability}" ${prof ? 'checked' : ''} ${dis} title="Competente en ${label}">
      <span class="char-skill-val" id="charSkill_${key}">${fmtMod(val)}</span>
      <span class="char-skill-lbl">${label}</span>
      <span class="char-skill-abbr">(${ABILITY_ABBR[ability] || ability})</span>
    </div>`;
  }).join('');

  // Percepción pasiva: 10 + el modificador de Percepción (competencia
  // incluida). Es un valor que el GM consulta a cada rato para decidir
  // qué notan los personajes sin que tiren dados.
  const percProf = !!sv(sheet, 'skill_prof_percepcion');
  const passive = 10 + abilityMod(sv(sheet, 'score_wis') || 10) + (percProf ? pb : 0);

  return `
  <div class="char-sheet-section">
    <div class="char-sheet-title">Habilidades <span class="char-sheet-subtitle">Sabiduría pasiva (Percepción) <b id="charPassivePerc">${passive}</b></span></div>
    <div class="char-skills-grid">${rows}</div>
    <div class="char-skills-legend">✓ resaltado = tiene bonificador de competencia (${fmtMod(pb)})</div>
  </div>`;
}

function buildBasicSection(sheet, dis) {
  return `
  <div class="char-sheet-section">
    <div class="char-sheet-title">Datos Generales</div>
    <div class="char-field-grid">
      ${BASIC_FIELDS.map(([k, l]) => fieldRow(sheet, k, l, dis)).join('')}
    </div>
  </div>`;
}

function buildLongSection(title, fields, sheet, dis) {
  return `
  <div class="char-sheet-section">
    <div class="char-sheet-title">${title}</div>
    <div class="char-textarea-grid">
      ${fields.map(([k, l]) => textareaRow(sheet, k, l, dis)).join('')}
    </div>
  </div>`;
}

function buildEquipmentSection(sheet, dis) {
  const coins = COIN_FIELDS.map(([k, l]) => `
    <div class="char-field char-coin-field"><label>${l}</label><input type="number" data-field="${k}" value="${escAttr(sv(sheet, k))}" ${dis}></div>
  `).join('');
  return `
  <div class="char-sheet-section">
    <div class="char-sheet-title">Equipo</div>
    <div class="char-textarea-field">
      <label>Equipo</label>
      <textarea rows="4" data-field="equipment" ${dis}>${escAttr(sv(sheet, 'equipment'))}</textarea>
    </div>
    <div class="char-coin-grid">${coins}</div>
    <div class="char-textarea-field">
      <label>Tesoro</label>
      <textarea rows="2" data-field="treasure" ${dis}>${escAttr(sv(sheet, 'treasure'))}</textarea>
    </div>
  </div>`;
}

function buildAttacksSection(sheet, dis) {
  const rows = [];
  for (let i = 1; i <= 8; i++) {
    rows.push(`<tr>
      <td><input type="text" data-field="atk${i}_name" value="${escAttr(sv(sheet, `atk${i}_name`))}" ${dis}></td>
      <td><input type="text" data-field="atk${i}_bonus" value="${escAttr(sv(sheet, `atk${i}_bonus`))}" ${dis}></td>
      <td><input type="text" data-field="atk${i}_dmg" value="${escAttr(sv(sheet, `atk${i}_dmg`))}" ${dis}></td>
    </tr>`);
  }
  return `
  <div class="char-sheet-section">
    <div class="char-sheet-title">Ataques</div>
    <table class="char-attacks-table">
      <thead><tr><th>Nombre</th><th>Bonif.</th><th>Daño / Tipo</th></tr></thead>
      <tbody>${rows.join('')}</tbody>
    </table>
    <div class="char-textarea-field">
      <label>Notas de Ataques</label>
      <textarea rows="2" data-field="attacks_notes" ${dis}>${escAttr(sv(sheet, 'attacks_notes'))}</textarea>
    </div>
  </div>`;
}

function buildSpellsSection(sheet, dis) {
  const abilOpts = [['', '—'], ...ABILITIES].map(([k, l]) =>
    `<option value="${k}" ${sv(sheet, 'spell_ability') === k ? 'selected' : ''}>${l}</option>`).join('');
  let levels = '';
  for (let lvl = 1; lvl <= 9; lvl++) {
    levels += `<div class="char-spell-level-block">
      <div class="char-spell-level-head">
        <span class="char-spell-lvl-badge">${lvl}</span>
        <label>Espacios</label><input type="text" data-field="slot${lvl}_total" value="${escAttr(sv(sheet, `slot${lvl}_total`))}" ${dis}>
        <label>Gastados</label><input type="text" data-field="slot${lvl}_used" value="${escAttr(sv(sheet, `slot${lvl}_used`))}" ${dis}>
      </div>
      <textarea rows="2" data-field="spells${lvl}" placeholder="Conjuros de nivel ${lvl}" ${dis}>${escAttr(sv(sheet, `spells${lvl}`))}</textarea>
    </div>`;
  }
  return `
  <div class="char-sheet-section">
    <div class="char-sheet-title">Conjuros</div>
    <div class="char-field-grid">
      <div class="char-field"><label>Clase Lanzadora</label><input type="text" data-field="spell_class" value="${escAttr(sv(sheet, 'spell_class'))}" ${dis}></div>
      <div class="char-field"><label>Característica</label><select data-field="spell_ability" ${dis}>${abilOpts}</select></div>
    </div>
    <div class="char-textarea-field">
      <label>Trucos (Cantrips)</label>
      <textarea rows="2" data-field="cantrips" ${dis}>${escAttr(sv(sheet, 'cantrips'))}</textarea>
    </div>
    <div class="char-spell-levels">${levels}</div>
  </div>`;
}

function buildHeader(t) {
  const classLabel = t.classKey && ALL_CLASSES[t.classKey] ? ALL_CLASSES[t.classKey].label : '';
  const summary = [t.sheet && t.sheet.race, t.sheet && t.sheet.class_level, classLabel]
    .filter(Boolean).join(' · ');
  return `
  <div class="char-sheet-section char-sheet-header-block">
    ${t.image ? `<img class="char-portrait-sm" src="${t.image}" alt="">` : ''}
    <div class="char-sheet-header-text">
      ${summary ? `<div class="char-sheet-summary">${escAttr(summary)}</div>` : ''}
    </div>
  </div>`;
}

// ---------- Render principal ----------

function renderPanel(t) {
  const editable = canEditToken(t);
  const dis = editable ? '' : 'disabled';
  const sheet = t.sheet || {};

  el.charPanelName.textContent = t.name || 'Personaje';

  let content = buildHeader(t);
  content += buildHpSection(t, dis);
  if (!editable) {
    content += `<div class="char-sheet-section char-readonly-note">🔒 Solo puedes ver esta ficha — pertenece a otro jugador.</div>`;
  }
  content += buildAbilitiesSection(sheet, dis);
  content += buildSkillsSection(sheet, dis);
  content += buildBasicSection(sheet, dis);
  content += buildLongSection('Personalidad', LONG_FIELDS_PERSONALITY, sheet, dis);
  content += buildLongSection('Rasgos e Historia', LONG_FIELDS_TRAITS, sheet, dis);
  content += buildEquipmentSection(sheet, dis);
  content += buildAttacksSection(sheet, dis);
  content += buildSpellsSection(sheet, dis);

  el.charPanelContent.innerHTML = content;

  // El botón Guardar (y el de Exportar) solo tienen sentido cuando la
  // ficha es editable (jugador viendo la suya, o el GM). En modo
  // solo-lectura se ocultan por completo — no hay nada que guardar ni
  // exportar.
  if (el.charPanelSave) el.charPanelSave.classList.toggle('hidden', !editable);
  if (el.charPanelExport) el.charPanelExport.classList.toggle('hidden', !editable);
}

// ---------- Cambios pendientes / Guardar ----------
// Los cambios que hace el usuario se aplican de inmediato al estado
// LOCAL (t.hpCurrent/t.sheet) para que la ficha responda al tipear,
// pero NO se sincronizan por WebSocket hasta pulsar "Guardar" (ver
// doSave()). _snapshot guarda una copia de los campos sincronizables
// tomada al abrir la ficha (o justo después de guardar); si el
// usuario cierra sin guardar y confirma que quiere descartar, se
// usa para revertir t a su último estado guardado.
function snapshotOf(t) {
  return JSON.parse(JSON.stringify({ hpCurrent: t.hpCurrent, hpMax: t.hpMax, sheet: t.sheet, name: t.name }));
}

function restoreSnapshot(t) {
  if (!_snapshot) return;
  t.hpCurrent = _snapshot.hpCurrent;
  t.hpMax = _snapshot.hpMax;
  t.sheet = _snapshot.sheet;
  t.name = _snapshot.name;
}

function setDirty(v) {
  _dirty = v;
  if (el.charPanelSave) el.charPanelSave.classList.toggle('char-save-btn-dirty', v);
  if (v && el.charPanelSaveStatus) {
    clearTimeout(_statusTimer);
    el.charPanelSaveStatus.classList.remove('show', 'ok');
    el.charPanelSaveStatus.textContent = '';
  }
}

function flashStatus(text) {
  if (!el.charPanelSaveStatus) return;
  clearTimeout(_statusTimer);
  el.charPanelSaveStatus.textContent = text;
  el.charPanelSaveStatus.classList.add('show', 'ok');
  _statusTimer = setTimeout(() => {
    el.charPanelSaveStatus.classList.remove('show');
  }, 2200);
}

// Normaliza/valida los campos sincronizables antes de guardar: PG
// nunca negativos, y los actuales nunca por encima del máximo si
// este es un número válido. No bloquea el guardado — corrige los
// valores fuera de rango en vez de rechazarlos, para no perder el
// resto de la ficha por un dato menor mal tipeado.
function validateAndNormalize(t) {
  const sheet = t.sheet || (t.sheet = {});
  let max = parseFloat(sheet.hp_max);
  if (isNaN(max)) max = typeof t.hpMax === 'number' ? t.hpMax : null;
  let cur = parseFloat(sheet.hp_current);
  if (isNaN(cur)) cur = typeof t.hpCurrent === 'number' ? t.hpCurrent : 0;
  cur = Math.max(0, cur);
  if (max != null && !isNaN(max)) {
    max = Math.max(0, max);
    if (cur > max) cur = max;
    t.hpMax = max;
    sheet.hp_max = max;
  }
  t.hpCurrent = cur;
  sheet.hp_current = cur;
}

// Exporta el .json de la ficha actual con el mismo formato que genera
// character.html (ver utils/characterExport.js). Es una acción
// independiente de "Guardar" — el jugador la dispara con el botón
// "Exportar" cuando le convenga (a mitad de partida para respaldar, o
// al final para quedarse con el .json definitivo), en vez de generarse
// un archivo cada vez que guarda un cambio. Solo tiene sentido si la
// ficha tiene un volcado de campos (t.sheet); una ficha creada a mano
// desde el tablero sin datos de character.html no genera archivo.
function exportUpdatedSheet(t) {
  if (!t.sheet) return false;
  const payload = buildBoardExport(t.sheet, {
    name: t.name,
    image: t.image,
    hpCurrent: t.hpCurrent,
    hpMax: t.hpMax,
  });
  downloadCharacterJson(payload);
  return true;
}

function doSave() {
  if (!_openTokenId) return;
  const t = getToken(_openTokenId);
  if (!t || !canEditToken(t)) return;

  validateAndNormalize(t);      // 1. Validar
  // 2-3. Los datos y el estado local ya están al día; re-renderizar
  // por si la validación ajustó algún valor (p.ej. PG fuera de rango).
  renderPanel(t);
  netSendUpdateToken(t.id, { hpCurrent: t.hpCurrent, hpMax: t.hpMax, sheet: t.sheet, name: t.name }); // 4. Sincronizar
  if (_refreshBoard) _refreshBoard();

  // Guardar ya NO exporta el .json automáticamente (ver doExport) —
  // solo sincroniza el cambio en la partida en curso.
  _snapshot = snapshotOf(t);
  setDirty(false);
  flashStatus('Guardado ✓');   // 5. Confirmación visual
}

// Disparado por el botón "Exportar": genera el .json con el estado
// actual de la ficha (incluyendo cambios recién tipeados, aunque
// todavía no se haya pulsado "Guardar"), para no obligar a exportar
// en cada guardado ni perder la posibilidad de seguir ajustando la
// ficha durante la partida.
function doExport() {
  if (!_openTokenId) return;
  const t = getToken(_openTokenId);
  if (!t || !canEditToken(t)) return;

  const exported = exportUpdatedSheet(t);
  flashStatus(exported ? 'Exportado ✓' : 'Esta ficha no tiene datos para exportar.');
}

export function showCharacterSheet(tokenId) {
  const id = tokenId || (getMyToken() && getMyToken().id);
  const t = id ? getToken(id) : null;
  if (!t) return;

  // Si ya hay otra ficha abierta con cambios sin guardar, avisar antes
  // de reemplazarla (doble click en otra ficha, cambio de selección, etc.).
  if (_openTokenId && _openTokenId !== t.id && _dirty) {
    if (!window.confirm('Hay cambios sin guardar. ¿Deseas salir sin guardar?')) return;
    const prev = getToken(_openTokenId);
    if (prev) restoreSnapshot(prev);
    if (_refreshBoard) _refreshBoard();
  }

  _openTokenId = t.id;
  renderPanel(t);
  _snapshot = snapshotOf(t);
  setDirty(false);
  el.characterPanel.classList.remove('hidden');
}

export function closeCharacterSheet() {
  if (_dirty) {
    if (!window.confirm('Hay cambios sin guardar. ¿Deseas salir sin guardar?')) return;
    const t = _openTokenId ? getToken(_openTokenId) : null;
    if (t) { restoreSnapshot(t); if (_refreshBoard) _refreshBoard(); }
  }
  el.characterPanel.classList.add('hidden');
  _openTokenId = null;
  setDirty(false);
}

// Llamado desde network.js cuando llega un update_token remoto: si es
// la ficha que este cliente tiene abierta ahora mismo, se refresca
// para reflejar el cambio (p.ej. el GM le sube los PG a un jugador
// mientras este tiene su propia ficha abierta, o al revés).
//
// Nota: si en ese momento había cambios locales sin guardar, esta
// actualización remota los reemplaza (el snapshot pasa a ser el
// nuevo estado recibido). Es la misma resolución "el último dato que
// llega manda" que ya tenía la sincronización automática anterior.
export function refreshCharacterSheetIfOpen(tokenId) {
  if (!_openTokenId || _openTokenId !== tokenId) return;
  if (el.characterPanel.classList.contains('hidden')) return;
  const t = getToken(_openTokenId);
  if (!t) return;
  renderPanel(t);
  _snapshot = snapshotOf(t);
  setDirty(false);
}

function applyDelta(t, dis, delta) {
  if (dis) return;
  const max = typeof t.hpMax === 'number' ? t.hpMax : (parseFloat(t.sheet && t.sheet.hp_max) || null);
  let cur = (typeof t.hpCurrent === 'number' ? t.hpCurrent : (parseFloat(t.sheet && t.sheet.hp_current) || 0)) + delta;
  if (max != null) cur = Math.max(0, Math.min(max, cur));
  else cur = Math.max(0, cur);
  t.hpCurrent = cur;
  t.sheet = t.sheet || {};
  t.sheet.hp_current = cur;
  renderPanel(t);
  setDirty(true);
  if (_refreshBoard) _refreshBoard();
}

// Recalcula en vivo las habilidades sin reconstruir el panel entero
// (reconstruirlo haría perder el foco del campo que se está
// tipeando). `onlyAbility` limita el recálculo a las habilidades que
// dependen de esa característica; sin él, recalcula todas.
function recalcSkills(sheet, onlyAbility) {
  const pb = profBonus(sheet.level || 1);
  SKILLS.forEach(([key, , ability]) => {
    if (onlyAbility && ability !== onlyAbility) return;
    const prof = !!sheet['skill_prof_' + key];
    const val = abilityMod(sheet['score_' + ability] || 10) + (prof ? pb : 0);
    const valEl = document.getElementById('charSkill_' + key);
    if (valEl) valEl.textContent = fmtMod(val);
    const rowEl = document.getElementById('charSkillRow_' + key);
    if (rowEl) rowEl.classList.toggle('is-prof', prof);
  });
  recalcPassivePerception(sheet);
}

function recalcPassivePerception(sheet) {
  const pb = profBonus(sheet.level || 1);
  const prof = !!sheet.skill_prof_percepcion;
  const passive = 10 + abilityMod(sheet.score_wis || 10) + (prof ? pb : 0);
  const pEl = document.getElementById('charPassivePerc');
  if (pEl) pEl.textContent = passive;
}

let _refreshBoard = null;
export function setCharacterSheetRefreshHook(fn) { _refreshBoard = fn; }

export function initCharacterSheet() {
  if (el.charPanelClose) el.charPanelClose.addEventListener('click', closeCharacterSheet);
  if (el.charPanelSave) el.charPanelSave.addEventListener('click', doSave);
  if (el.charPanelExport) el.charPanelExport.addEventListener('click', doExport);

  // "Editar valores": revela/oculta las puntuaciones brutas de
  // característica (el 18 detrás del +4). Se delega sobre el panel
  // porque el botón se recrea en cada renderPanel().
  el.charPanelContent.addEventListener('click', (e) => {
    const toggle = e.target.closest('#charScoresToggle');
    if (!toggle) return;
    const inputs = el.charPanelContent.querySelectorAll('.char-score-editable');
    const nowHidden = inputs.length ? inputs[0].classList.contains('hidden') : true;
    inputs.forEach(i => i.classList.toggle('hidden', !nowHidden));
    toggle.textContent = nowHidden ? '✕ Ocultar valores' : '✏️ Editar valores';
  });

  el.charPanelContent.addEventListener('click', (e) => {
    const btn = e.target.closest('[data-hp-delta]');
    if (!btn || !_openTokenId) return;
    const t = getToken(_openTokenId);
    if (!t || !canEditToken(t)) return;
    applyDelta(t, false, parseInt(btn.dataset.hpDelta, 10));
  });

  const handle = (e) => {
    const target = e.target;
    const field = target.dataset && target.dataset.field;
    if (!field || !_openTokenId) return;
    const t = getToken(_openTokenId);
    if (!t || !canEditToken(t)) return;

    const value = target.type === 'checkbox' ? target.checked : target.value;
    t.sheet = t.sheet || {};
    t.sheet[field] = value;

    if (field === 'hp_current') {
      const n = parseFloat(value);
      t.hpCurrent = isNaN(n) ? t.hpCurrent : n;
      const fill = document.getElementById('charHpBarFill');
      const max = typeof t.hpMax === 'number' ? t.hpMax : parseFloat(t.sheet.hp_max) || 0;
      if (fill && max > 0) {
        const pct = Math.max(0, Math.min(100, (t.hpCurrent / max) * 100));
        fill.style.width = pct + '%';
        fill.style.background = pct <= 25 ? 'var(--error)' : pct <= 50 ? 'var(--warning)' : 'var(--gradient-primary)';
      }
    } else if (field === 'hp_max') {
      const n = parseFloat(value);
      t.hpMax = isNaN(n) ? t.hpMax : n;
      const fill = document.getElementById('charHpBarFill');
      const cur = typeof t.hpCurrent === 'number' ? t.hpCurrent : parseFloat(t.sheet.hp_current) || 0;
      if (fill && t.hpMax > 0) {
        const pct = Math.max(0, Math.min(100, (cur / t.hpMax) * 100));
        fill.style.width = pct + '%';
        fill.style.background = pct <= 25 ? 'var(--error)' : pct <= 50 ? 'var(--warning)' : 'var(--gradient-primary)';
      }
    } else if (field.startsWith('score_')) {
      const key = target.dataset.ability;
      const mod = abilityMod(value);
      const modEl = document.getElementById('charMod_' + key);
      if (modEl) modEl.textContent = fmtMod(mod);
      const level = t.sheet.level || 1;
      const pb = profBonus(level);
      const prof = !!t.sheet['save_prof_' + key];
      const saveEl = document.getElementById('charSave_' + key);
      if (saveEl) saveEl.textContent = fmtMod(mod + (prof ? pb : 0));
      // Las habilidades de esa característica cambian con ella.
      recalcSkills(t.sheet, key);
    } else if (field.startsWith('skill_prof_')) {
      recalcSkills(t.sheet, target.dataset.skillAbility);
    } else if (field.startsWith('save_prof_')) {
      const key = target.dataset.save;
      const level = t.sheet.level || 1;
      const pb = profBonus(level);
      const mod = abilityMod(t.sheet['score_' + key] || 10);
      const saveEl = document.getElementById('charSave_' + key);
      if (saveEl) saveEl.textContent = fmtMod(mod + (value ? pb : 0));
    } else if (field === 'level') {
      // el bonif. de competencia y las salvaciones dependen del nivel:
      // recalcular todas las salvaciones sin reconstruir el panel
      // entero (evitaría perder el foco del campo mientras se escribe).
      const pb = profBonus(value);
      ABILITIES.forEach(([key]) => {
        const mod = abilityMod(t.sheet['score_' + key] || 10);
        const prof = !!t.sheet['save_prof_' + key];
        const saveEl = document.getElementById('charSave_' + key);
        if (saveEl) saveEl.textContent = fmtMod(mod + (prof ? pb : 0));
      });
      const subEl = el.charPanelContent.querySelector('.char-sheet-subtitle');
      if (subEl) subEl.textContent = `Bonif. competencia ${fmtMod(pb)}`;
      // El nivel también mueve el bonificador de TODAS las habilidades.
      recalcSkills(t.sheet);
      const legendEl = el.charPanelContent.querySelector('.char-skills-legend');
      if (legendEl) legendEl.textContent = `✓ resaltado = tiene bonificador de competencia (${fmtMod(pb)})`;
    }

    if (_refreshBoard) _refreshBoard();
    setDirty(true);
  };

  el.charPanelContent.addEventListener('input', handle);
  el.charPanelContent.addEventListener('change', handle);
}
