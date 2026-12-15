const { HttpError } = require('./security');
const fields = require('../shared/sheet.json');
const byKey = new Map(fields.map(field => [field[1], field]));
const STRUCTURAL = ['race', 'class_level', 'level'];

function object(value) {
  if (!value || typeof value !== 'object' || Array.isArray(value)) throw new HttpError(400, 'Formato no válido.');
  return value;
}
function exact(value, allowed) {
  object(value);
  if (Object.keys(value).some(key => !allowed.includes(key))) throw new HttpError(400, 'La solicitud contiene campos no permitidos.');
  return value;
}
function query(req, allowed, vercel = Boolean(process.env.VERCEL)) {
  const value = { ...object(req.query) };
  if (vercel && Object.hasOwn(value, 'path')) {
    // :path* pertenece al transporte; nunca determina campaña, permisos o datos.
    const expected = `${req.baseUrl}${req.path}`.replace(/^\/api\//, '');
    const path = Array.isArray(value.path) && value.path.every(part => typeof part === 'string') ? value.path.join('/') : value.path;
    if (typeof path !== 'string' || path.replace(/^\/+/, '') !== expected) throw new HttpError(400, 'La ruta de consulta no coincide con la solicitada.');
    delete value.path;
  }
  return exact(value, allowed);
}
function text(value, label, max, required = false) {
  if (typeof value !== 'string' || value.length > max || (required && !value.trim())) throw new HttpError(400, `${label}: revisa el texto y su longitud máxima (${max}).`);
  return value;
}
function id(value) {
  if (typeof value !== 'string' || !/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i.test(value)) throw new HttpError(400, 'Identificador no válido.');
  return value;
}
function version(value) {
  if (!Number.isSafeInteger(value) || value < 1) throw new HttpError(400, 'Falta la versión del contenido.');
  return value;
}
function checkVersion(row, value) {
  if (row.version !== version(value)) throw new HttpError(409, 'Hay una versión más reciente. Conserva tu borrador y vuelve a cargar antes de aplicar los cambios.');
}
function sheetPatch(value) {
  object(value);
  const result = {};
  for (const [key, entry] of Object.entries(value)) {
    const field = byKey.get(key);
    if (!field) throw new HttpError(400, 'La ficha contiene un campo no permitido.');
    const [, , label, type, min, max] = field;
    if (type === 'number') {
      if (!Number.isSafeInteger(entry) || entry < min || entry > max) throw new HttpError(400, `${label}: utiliza un entero entre ${min} y ${max}.`);
    } else if (type === 'boolean') {
      if (typeof entry !== 'boolean') throw new HttpError(400, `${label}: valor no válido.`);
    } else if (type === 'attacks') {
      if (!Array.isArray(entry)) throw new HttpError(400, 'Lista de ataques no válida.');
      for (const row of entry) {
        exact(row, ['name','bonus','damage']);
        text(row.name, 'Ataque', 120); text(row.bonus, 'Bonificador', 40); text(row.damage, 'Daño / tipo', 120);
      }
    } else text(entry, label, min, key === 'char_name');
    if (key === 'spell_ability' && !['', 'int', 'wis', 'cha'].includes(entry)) throw new HttpError(400, 'Atributo de conjuros no válido.');
    if (/^prepared[1-9]$/.test(key) && !/^[01]{0,24}$/.test(entry)) throw new HttpError(400, 'Marcas de preparación no válidas.');
    if (/^spells[1-9]$/.test(key) && (entry.split('\n').length > 24 || entry.split('\n').some(line => line.length > 240))) throw new HttpError(400, 'Admite hasta 24 conjuros de 240 caracteres por nivel.');
    result[key] = entry;
  }
  return result;
}
function sheetDefaults() {
  return Object.fromEntries(fields.map(([, key, , type, , , initial]) => [key, type === 'number' ? initial : type === 'boolean' ? false : type === 'attacks' ? [] : '']));
}
function normalizeAttacks(sheet) {
  if (Array.isArray(sheet.attacks) && sheet.attacks.length) return sheet.attacks;
  return [1,2,3].map(n => ({name:sheet[`atk${n}_name`] || '',bonus:sheet[`atk${n}_bonus`] || '',damage:sheet[`atk${n}_dmg`] || ''})).filter(row => Object.values(row).some(v => v.trim()));
}
function syncAttacks(sheet, patch) {
  if ('attacks' in patch) {
    sheet.attacks = patch.attacks.filter(row => Object.values(row).some(v => v.trim()));
    for (let n=1;n<=3;n++) for (const [legacy,key] of [['name','name'],['bonus','bonus'],['dmg','damage']]) sheet[`atk${n}_${legacy}`] = sheet.attacks[n-1]?.[key] || '';
  } else if (Object.keys(patch).some(key => /^atk[123]_/.test(key))) {
    const old = sheet.attacks || [];
    sheet.attacks = [1,2,3].map(n => ({name:sheet[`atk${n}_name`] || '',bonus:sheet[`atk${n}_bonus`] || '',damage:sheet[`atk${n}_dmg`] || ''})).concat(old.slice(3)).filter(row => Object.values(row).some(v => v.trim()));
  } else sheet.attacks = normalizeAttacks(sheet);
  return sheet;
}
function newSheet(value) {
  const result = syncAttacks({ ...sheetDefaults(), ...sheetPatch(value) }, value);
  text(result.char_name, 'Nombre', 80, true);
  return result;
}
function mergeSheet(current, patch) {
  const result = syncAttacks({ ...sheetDefaults(), ...current, ...sheetPatch(patch) }, patch);
  if (result.hp_current > result.hp_max) throw new HttpError(400, 'Los PG actuales no pueden superar los máximos; utiliza PG temporales si corresponde.');
  for (let level = 1; level <= 9; level++) {
    if (result[`slot${level}_used`] > result[`slot${level}_total`]) throw new HttpError(400, `Nivel ${level}: los espacios gastados superan los totales.`);
    const names = result[`spells${level}`].split('\n');
    if ([...result[`prepared${level}`]].some((flag,index) => flag === '1' && !names[index]?.trim())) throw new HttpError(400, `Nivel ${level}: un conjuro preparado necesita nombre.`);
  }
  return result;
}
function reviewStructure(current, revisions, proposal, base) {
  const applied = {}; const conflicts = [];
  for (const key of Object.keys(proposal)) {
    if (!STRUCTURAL.includes(key)) throw new HttpError(400, 'Propuesta estructural no válida.');
    if ((revisions[key] || 0) !== (base[key] || 0)) conflicts.push(key);
    else applied[key] = proposal[key];
  }
  return { sheet: { ...current, ...applied }, applied, conflicts };
}
function characterView(row, actor, gm = false) {
  if (row.owner_id !== actor.id && !gm) throw new HttpError(404, 'Personaje no disponible.');
  return { id: row.id, ownerId: row.owner_id, campaignId: row.campaign_id, version: row.version,
    sheet: { ...sheetDefaults(), ...row.sheet, attacks: normalizeAttacks(row.sheet) }, description: row.description, portrait: row.portrait, shared: row.shared,
    canEdit: true, isOwner: row.owner_id === actor.id, readOnly: false };
}
function sharedView(row) {
  // El identificador es opaco y solo se utiliza para conciliar el listado.
  return { id: row.id, owner: row.owner_name, portrait: row.portrait, description: row.description };
}
module.exports = { fields, STRUCTURAL, object, exact, query, text, id, version, checkVersion, sheetPatch, newSheet, mergeSheet, reviewStructure, characterView, sharedView };
