// Solo para un servidor LOCAL conectado a una base de pruebas descartable.
// Crea una cuenta y enlaces de prueba; no borra datos para disimular fallos.
const test = require('node:test');
const assert = require('node:assert/strict');
const { randomBytes } = require('node:crypto');

test('registro concurrente, permisos y revocación tras recuperar la cuenta', async () => {
  assert.equal(process.env.VULKAN_TEST_ISOLATED, 'YES', 'Confirma una base aislada con VULKAN_TEST_ISOLATED=YES.');
  const origin = process.env.APP_ORIGIN;
  const url = new URL(origin);
  assert.equal(url.hostname, '127.0.0.1', 'Esta prueba solo admite el servidor local.');
  assert.equal(url.protocol, 'http:');
  assert.ok(process.env.TEST_ADMIN_USER && process.env.TEST_ADMIN_PASSWORD, 'Faltan credenciales del administrador de pruebas.');
  function browser() {
    let cookie = '';
    let csrf = '';
    return async (path, body) => {
      const response = await fetch(`${origin}/api${path}`, {
        method: body === undefined ? 'GET' : 'POST',
        headers: { Cookie: cookie, Origin: origin, ...(body === undefined ? {} : { 'Content-Type': 'application/json', 'X-CSRF-Token': csrf }) },
        ...(body === undefined ? {} : { body: JSON.stringify(body) }),
        signal: AbortSignal.timeout(20000),
      });
      for (const value of response.headers.getSetCookie()) {
        if (value.startsWith('vulkan.sid=')) cookie = value.split(';')[0];
      }
      const data = await response.json();
      if (data.csrf) csrf = data.csrf;
      return { status: response.status, data };
    };
  }
  const admin = browser(); const friend = browser(); const competing = browser();
  await admin('/auth/session'); await friend('/auth/session'); await competing('/auth/session');
  const adminLogin = await admin('/auth/login', { username: process.env.TEST_ADMIN_USER, password: process.env.TEST_ADMIN_PASSWORD });
  assert.equal(adminLogin.status, 200);
  assert.equal(adminLogin.data.user.role, 'admin');
  const invite = await admin('/admin/links', { kind: 'register', label: 'Prueba: consumo concurrente' });
  assert.equal(invite.status, 201);
  const secret = new URLSearchParams(new URL(invite.data.url).hash.slice(1)).get('register');
  const name = `test_${randomBytes(6).toString('hex')}`;
  const password = randomBytes(24).toString('hex');
  const rejected = await friend('/auth/register', { username: name, password: 'corta', token: secret });
  assert.equal(rejected.status, 400, 'Un formulario incorrecto no debe consumir el enlace.');
  const results = await Promise.all([
    friend('/auth/register', { username: name, password, token: secret }),
    competing('/auth/register', { username: `${name}_2`, password, token: secret }),
  ]);
  assert.deepEqual(results.map(result => result.status).sort(), [201, 400], 'Solo un registro puede consumir el enlace.');
  const winner = results[0].status === 201 ? name : `${name}_2`;
  const login = await friend('/auth/login', { username: winner, password });
  assert.equal(login.status, 200);
  assert.equal((await friend('/admin/overview')).status, 403, 'Un jugador no puede administrar enlaces.');
  const before = await friend('/auth/session');
  const after = await friend('/auth/session');
  assert.equal(before.data.expiresAt, after.data.expiresAt, 'Consultar el estado no debe renovar la actividad.');
  const recovery = await admin('/admin/links', { kind: 'recover', label: 'Prueba: recuperación', targetUserId: login.data.user.id });
  assert.equal(recovery.status, 201);
  const recoveryToken = new URLSearchParams(new URL(recovery.data.url).hash.slice(1)).get('recover');
  const replacement = randomBytes(24).toString('hex');
  assert.equal((await competing('/auth/recover', { token: recoveryToken, password: replacement })).status, 200);
  assert.equal((await friend('/admin/overview')).status, 401, 'La sesión anterior debe quedar revocada antes de comprobar el rol.');
  await friend('/auth/session');
  assert.equal((await friend('/auth/login', { username: winner, password })).status, 401);
  assert.equal((await friend('/auth/login', { username: winner, password: replacement })).status, 200);
  await friend('/auth/logout', {});
  await admin('/auth/logout', {});
});
