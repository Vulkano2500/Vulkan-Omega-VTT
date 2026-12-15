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
    } else text(entry, label, min, key === 'char_name');
    if (key === 'spell_ability' && !['', 'int', 'wis', 'cha'].includes(entry)) throw new HttpError(400, 'Atributo de conjuros no válido.');
    result[key] = entry;
  }
  return result;
}
function newSheet(value) {
  const defaults = Object.fromEntries(fields.map(([, key, , type, , , initial]) => [key, type === 'number' ? initial : type === 'boolean' ? false : '']));
  const result = { ...defaults, ...sheetPatch(value) };
  text(result.char_name, 'Nombre', 80, true);
  return result;
}
function mergeSheet(current, patch) {
  const result = { ...current, ...sheetPatch(patch) };
  if (result.hp_current > result.hp_max) throw new HttpError(400, 'Los PG actuales no pueden superar los máximos; utiliza PG temporales si corresponde.');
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
    sheet: row.sheet, description: row.description, portrait: row.portrait, shared: row.shared,
    canEdit: true, isOwner: row.owner_id === actor.id, readOnly: false };
}
function sharedView(row) {
  // El identificador es opaco y solo se utiliza para conciliar el listado.
  return { id: row.id, owner: row.owner_name, portrait: row.portrait, description: row.description };
}
module.exports = { fields, STRUCTURAL, object, exact, text, id, version, checkVersion, sheetPatch, newSheet, mergeSheet, reviewStructure, characterView, sharedView };
