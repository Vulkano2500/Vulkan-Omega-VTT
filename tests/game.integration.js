// Ejecutar manualmente contra un servidor y una BASE DESCARTABLE.
// Se necesitan tres cuentas existentes distintas. No elimina los datos creados.
const test = require('node:test');
const assert = require('node:assert/strict');
const { randomUUID } = require('node:crypto');

test('campañas, notas privadas, revisiones, idempotencia y pérdida efectiva de permisos', async () => {
  assert.equal(process.env.VULKAN_TEST_ISOLATED, 'YES');
  const origin = process.env.APP_ORIGIN;
  const url = new URL(origin);
  assert.equal(url.hostname, '127.0.0.1'); assert.equal(url.protocol, 'http:');
  async function browser(prefix) {
    let cookie = ''; let csrf = '';
    async function call(path, body, operation = body === undefined ? undefined : randomUUID(), withCsrf = true) {
      const response = await fetch(`${origin}/api${path}`, {
        method: body === undefined ? 'GET' : 'POST',
        headers: { Cookie: cookie, Origin: origin,
          ...(body === undefined ? {} : { 'Content-Type': 'application/json', ...(withCsrf ? { 'X-CSRF-Token': csrf } : {}), 'X-Operation-Id': operation }) },
        ...(body === undefined ? {} : { body: JSON.stringify(body) }), signal: AbortSignal.timeout(30000),
      });
      for (const value of response.headers.getSetCookie()) if (value.startsWith('vulkan.sid=')) cookie = value.split(';')[0];
      const data = await response.json(); if (data.csrf) csrf = data.csrf;
      return { status: response.status, data };
    }
    const name = process.env[`${prefix}_USER`]; const password = process.env[`${prefix}_PASSWORD`];
    assert.ok(name && password, `Faltan credenciales de ${prefix}.`);
    await call('/auth/session');
    const login = await call('/auth/login', { username: name, password });
    assert.equal(login.status, 200, `No se pudo autenticar ${prefix}.`);
    return { call, user: login.data.user, name: name.toLowerCase() };
  }
  const gm = await browser('TEST_GM');
  const player = await browser('TEST_PLAYER');
  const admin = await browser('TEST_ADMIN');
  assert.equal(new Set([gm.user.id, player.user.id, admin.user.id]).size, 3);
  assert.equal(admin.user.role, 'admin');
  async function ok(client, path, body, operation) {
    const result = await client.call(`/game${path}`, body, operation);
    assert.equal(result.status, 200, `${path}: ${result.data.error || result.status}`);
    return result.data;
  }
  async function denied(client, path, body, status = 404) {
    const result = await client.call(`/game${path}`, body);
    assert.equal(result.status, status, path);
  }
  const suffix = randomUUID().slice(0,8);
  const op = randomUUID(); const body = { name: `Prueba ${suffix}`, description: 'Campaña de prueba descartable' };
  const created = await ok(gm, '/campaigns', body, op);
  const replay = await ok(gm, '/campaigns', body, op);
  assert.equal(replay.id, created.id, 'El reintento debe devolver la misma campaña.');
  const cId = created.id;
  await denied(admin, `/campaigns/${cId}`);
  await denied(player, `/campaigns/${cId}`);
  assert.equal((await gm.call('/game/campaigns', { name: 'CSRF inválido' }, randomUUID(), false)).status, 403);
  const invite = await ok(gm, `/campaigns/${cId}/invite`, { username: player.name });
  const received = await ok(player, '/home');
  assert.ok(received.invitations.some(i => i.id === invite.id));
  await denied(player, `/campaigns/${cId}`);
  await ok(player, `/invitations/${invite.id}/respond`, { accept: true });
  const chId = (await ok(player, '/characters', { sheet: { char_name: `Asha ${suffix}`, race: 'Humana', class_level: 'Maga', level: 2, hp_current: 12, hp_max: 20 }, description: 'Una viajera del fuego.' })).id;
  let ch = await ok(player, `/characters/${chId}`);
  await denied(gm, `/characters/${chId}`);
  let note = await ok(player, `/characters/${chId}/notes`);
  await ok(player, `/characters/${chId}/notes`, { version: note.version, content: 'Una nota que solo puede leer el propietario.' });
  const join = await ok(player, `/characters/${chId}/request`, { version: ch.version, kind: 'join', campaignId: cId });
  ch = await ok(player, `/characters/${chId}`);
  await denied(player, `/characters/${chId}/update`, { version: ch.version, patch: { hp_current: 8 } }, 409);
  const requests = (await ok(gm, `/campaigns/${cId}`)).requests;
  assert.ok(requests.some(r => r.id === join.requestId && r.payload.sheet.char_name));
  await ok(gm, `/requests/${join.requestId}/resolve`, { approve: true, reason: '' });
  ch = await ok(gm, `/characters/${chId}`);
  assert.equal(ch.sheet.hp_current, 12);
  assert.equal('notes' in ch, false);
  await denied(gm, `/characters/${chId}/notes`);
  await denied(admin, `/characters/${chId}`);
  await denied(admin, `/characters/${chId}/notes`);
  await denied(player, `/characters/${chId}/update`, { version: ch.version, patch: { level: 3 } }, 409);
  await ok(player, `/characters/${chId}/share`, { version: ch.version, shared: true });
  const library = (await ok(gm, `/campaigns/${cId}`)).shared.find(item => item.id === chId);
  assert.deepEqual(Object.keys(library).sort(), ['description','id','owner','portrait']);
  ch = await ok(player, `/characters/${chId}`);
  const proposal = await ok(player, `/characters/${chId}/request`, { version: ch.version, kind: 'structure', patch: { race: 'Elfa', level: 3 } });
  ch = await ok(gm, `/characters/${chId}`);
  await ok(gm, `/characters/${chId}/update`, { version: ch.version, patch: { race: 'Enana', hp_current: 4, equipment: 'Una cuerda', resources: 'Espacios 0/3' } });
  await ok(gm, `/requests/${proposal.requestId}/resolve`, { approve: true, reason: '' });
  ch = await ok(player, `/characters/${chId}`);
  assert.equal(ch.sheet.race, 'Enana'); assert.equal(ch.sheet.level, 3);
  assert.equal(ch.sheet.hp_current, 4); assert.equal(ch.sheet.equipment, 'Una cuerda'); assert.equal(ch.sheet.resources, 'Espacios 0/3');
  assert.match(ch.history[0].reason, /Raza/);
  const oldVersion = ch.version;
  await ok(player, `/characters/${chId}/update`, { version: ch.version, patch: { hp_current: 3 } });
  await denied(player, `/characters/${chId}/update`, { version: oldVersion, patch: { hp_current: 19 } }, 409);
  const secondCampaign = (await ok(admin, '/campaigns', { name: `Otra ${suffix}`, description: '' })).id;
  await denied(player, `/characters/${chId}/request`, { version: oldVersion + 1, kind: 'join', campaignId: secondCampaign }, 409);
  await denied(gm, `/characters/${chId}/duplicate`, { version: oldVersion + 1, name: 'Copia ajena' });
  let c = (await ok(gm, `/campaigns/${cId}`)).campaign;
  await ok(gm, `/campaigns/${cId}/update`, { version: c.version, name: c.name, description: c.description, archived: true });
  ch = await ok(player, `/characters/${chId}`);
  await denied(player, `/characters/${chId}/update`, { version: ch.version, patch: { hp_current: 10 } }, 409);
  const copy = await ok(player, `/characters/${chId}/duplicate`, { version: ch.version, name: `Copia ${suffix}` });
  assert.equal((await ok(player, `/characters/${copy.id}`)).campaignId, null);
  c = (await ok(gm, `/campaigns/${cId}`)).campaign;
  await ok(gm, `/campaigns/${cId}/update`, { version: c.version, name: c.name, description: c.description, archived: false });
  c = (await ok(gm, `/campaigns/${cId}`)).campaign;
  await ok(gm, `/campaigns/${cId}/transfer`, { version: c.version, userId: player.user.id });
  await denied(gm, `/campaigns/${cId}/leave`, {}, 409);
  c = (await ok(player, `/campaigns/${cId}`)).campaign;
  assert.equal(c.isGm, false);
  await ok(player, `/campaigns/${cId}/transfer/respond`, { version: c.version, accept: true });
  await denied(gm, `/characters/${chId}`);
  await ok(gm, `/campaigns/${cId}/leave`, {});
  await denied(gm, `/campaigns/${cId}`);
  await denied(gm, `/campaigns/${cId}/invite`, { username: admin.name });
  assert.equal((await ok(player, `/characters/${chId}`)).sheet.hp_current, 3);
  assert.match((await ok(player, `/characters/${chId}/notes`)).content, /propietario/);
  await gm.call('/auth/logout', {}); await player.call('/auth/logout', {}); await admin.call('/auth/logout', {});
});
