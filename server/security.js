const { randomBytes, scrypt, timingSafeEqual, createHash, createHmac } = require('node:crypto');
const { promisify } = require('node:util');
const derive = promisify(scrypt);
const SCRYPT = { N: 65536, r: 8, p: 2, maxmem: 96 * 1024 * 1024 };
const IDLE_MS = 2 * 60 * 60 * 1000;
const WARNING_MS = 5 * 60 * 1000;

class HttpError extends Error {
  constructor(status, message) { super(message); this.status = status; }
}
function username(value) {
  if(typeof value!=='string')throw new HttpError(400,'Nombre de usuario no válido.');
  const name=value.normalize('NFKC').trim();
  if([...name].length<3||[...name].length>32||!/^[-\p{L}\p{M}\p{N}_.@!#$%&*+ ]+$/u.test(name))
    throw new HttpError(400,'Usa 3–32 caracteres: letras, números, espacios o signos _ . - @ ! # $ % & * +.');
  return name;
}
function usernameKey(value){return username(value).toLowerCase();}
function password(value) {
  if (typeof value !== 'string' || [...value].length < 12 || [...value].length > 128 || Buffer.byteLength(value) > 512) {
    throw new HttpError(400, 'La contraseña debe tener entre 12 y 128 caracteres.');
  }
  return value;
}
function token() { return randomBytes(32).toString('hex'); }
function digest(value) { return createHash('sha256').update(value).digest('hex'); }
function tokenDigest(value) {
  if (typeof value !== 'string' || !/^[a-f0-9]{64}$/.test(value)) throw new HttpError(400, 'Enlace no válido.');
  return digest(value);
}
function equal(a, b) {
  if (typeof a !== 'string' || typeof b !== 'string') return false;
  const left = Buffer.from(a); const right = Buffer.from(b);
  return left.length === right.length && timingSafeEqual(left, right);
}
async function hashPassword(value) {
  const salt = randomBytes(16).toString('hex');
  const hash = await derive(password(value), salt, 64, SCRYPT);
  return `scrypt$65536$8$2$${salt}$${hash.toString('hex')}`;
}
async function verifyPassword(value, stored) {
  if (typeof value !== 'string' || Buffer.byteLength(value) > 512) return false;
  const parts = typeof stored === 'string' ? stored.split('$') : [];
  const valid = parts.length === 6 && parts.slice(0, 4).join('$') === 'scrypt$65536$8$2'
    && /^[a-f0-9]{32}$/.test(parts[4]) && /^[a-f0-9]{128}$/.test(parts[5]);
  // Una cuenta inexistente paga el mismo coste criptográfico.
  const hash = await derive(value, valid ? parts[4] : '0'.repeat(32), 64, SCRYPT);
  return valid && equal(hash.toString('hex'), parts[5]);
}
function rateKey(value, secret) { return createHmac('sha256', secret).update(value).digest('hex'); }
function publicUser(user) { return { id: user.id, username: user.username, role: user.role, portrait: user.profile_portrait ?? null }; }

module.exports = { IDLE_MS, WARNING_MS, HttpError, username, usernameKey, password, token, digest, tokenDigest, equal, hashPassword, verifyPassword, rateKey, publicUser };
