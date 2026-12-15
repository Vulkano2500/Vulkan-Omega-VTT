const test = require('node:test');
const assert = require('node:assert/strict');
const R = require('../server/game-rules');

test('la ficha admite ajustes manuales y rechaza campos capaces de cambiar permisos', () => {
  const sheet = R.newSheet({ char_name: 'Asha', hp_max: 20, hp_current: 12 });
  assert.equal(sheet.level, 1);
  assert.equal(sheet.score_str, 10);
  assert.equal(R.mergeSheet(sheet, { hp_current: 8 }).equipment, sheet.equipment);
  for (const patch of [{ owner_id: 'otro' }, { campaign_id: 'otra' }, { private_notes: 'secreto' }, { appearance_image: 'data:image/png;base64,x' }, { role: 'admin' }]) {
    assert.throws(() => R.sheetPatch(patch), error => error.status === 400);
  }
  for (const patch of [{ level: 0 }, { level: 21 }, { level: 1.2 }, { score_str: '18' }, { inspiration: 'true' }]) {
    assert.throws(() => R.sheetPatch(patch));
  }
  assert.throws(() => R.mergeSheet(sheet, { hp_current: 21 }));
});

test('una aprobación estructural no restaura los PG, el equipo ni los recursos anteriores', () => {
  const current = R.newSheet({ char_name: 'Asha', level: 3, hp_max: 30, hp_current: 4, equipment: 'Una antorcha', resources: 'Furia 0/3' });
  const result = R.reviewStructure(current, { race: 0, class_level: 0, level: 0 }, { level: 4 }, { level: 0 });
  assert.equal(result.sheet.level, 4);
  assert.equal(result.sheet.hp_current, 4);
  assert.equal(result.sheet.equipment, 'Una antorcha');
  assert.equal(result.sheet.resources, 'Furia 0/3');
});

test('una edición posterior del GM descarta solo los campos estructurales en conflicto', () => {
  const current = { race: 'Humana', class_level: 'Exploradora', level: 3, hp_current: 2 };
  const result = R.reviewStructure(current, { race: 2, class_level: 0, level: 0 }, { race: 'Elfa', level: 4 }, { race: 0, level: 0 });
  assert.deepEqual(result.conflicts, ['race']);
  assert.deepEqual(result.applied, { level: 4 });
  assert.equal(result.sheet.race, 'Humana');
  assert.equal(result.sheet.hp_current, 2);
});

test('la biblioteca no revela nombre, ficha, nivel, notas ni datos internos', () => {
  const row = { id: 'opaque', owner_name: 'amigo', portrait: null, description: 'Una viajera.', sheet: { char_name: 'Nombre privado', level: 20 }, private_notes: 'Secreto', owner_id: 'privado' };
  assert.deepEqual(R.sharedView(row), { id: 'opaque', owner: 'amigo', portrait: null, description: 'Una viajera.' });
  assert.throws(() => R.characterView({ ...row, owner_id: 'owner' }, { id: 'otro', role: 'admin' }), error => error.status === 404);
  const owner = R.characterView({ ...row, owner_id: 'owner', version: 1 }, { id: 'owner' });
  assert.equal('private_notes' in owner, false);
});

test('rechaza versiones antiguas y entradas que intentan ampliar el contrato', () => {
  assert.throws(() => R.checkVersion({ version: 4 }, 3), error => error.status === 409);
  assert.throws(() => R.checkVersion({ version: 4 }, '4'), error => error.status === 400);
  assert.throws(() => R.exact({ name: 'Vulkan', gm_id: 'otro' }, ['name']));
  assert.throws(() => R.exact([], []));
  assert.throws(() => R.id('abc'));
});
