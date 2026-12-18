const test = require('node:test');
const assert = require('node:assert/strict');
const { username, usernameKey, password, token, tokenDigest, equal, hashPassword, verifyPassword } = require('../server/security');

test('la identidad no depende de mayúsculas y rechaza entradas ambiguas', () => {
  assert.equal(username('Glavenus_1527'),'Glavenus_1527');
  assert.equal(usernameKey('Glavenus_1527'),'glavenus_1527');
  assert.equal(username('José-Élfico!'),'José-Élfico!');
  for (const value of [null, {}, '', 'ab', 'a'.repeat(33), '<script>', 'bad\nname', 'bad/user']) {
    assert.throws(() => username(value));
  }
});

test('las frases de contraseña conservan espacios y Unicode; los límites se aplican', () => {
  const phrase = '  fuego y dragón 🐉  ';
  assert.equal(password(phrase), phrase);
  assert.throws(() => password('corta'));
  assert.throws(() => password('a'.repeat(129)));
  assert.equal(password('🐉'.repeat(128)), '🐉'.repeat(128));
});

test('cada contraseña usa sal propia y una contraseña distinta no valida', async () => {
  const phrase = 'Un fuego entre amigos 42';
  const first = await hashPassword(phrase);
  const second = await hashPassword(phrase);
  assert.notEqual(first, second);
  assert.equal(await verifyPassword(phrase, first), true);
  assert.equal(await verifyPassword(`${phrase}!`, first), false);
  assert.equal(await verifyPassword(phrase, undefined), false);
  assert.equal(await verifyPassword(phrase, 'scrypt$999999999$8$2$x$y'), false);
});

test('los enlaces tienen 256 bits aleatorios y solo se almacena su huella', () => {
  const first = token(); const second = token();
  assert.match(first, /^[a-f0-9]{64}$/);
  assert.notEqual(first, second);
  assert.notEqual(tokenDigest(first), first);
  assert.equal(tokenDigest(first), tokenDigest(first));
  for (const invalid of [null, {}, first + 'a', '', 'g'.repeat(64)]) assert.throws(() => tokenDigest(invalid));
  assert.equal(equal(first, first), true);
  assert.equal(equal(first, second), false);
  assert.equal(equal(first, ''), false);
  assert.equal(equal(undefined, undefined), false);
});
