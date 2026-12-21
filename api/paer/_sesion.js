// Utilidades de sesión del tablero PAER (validación en servidor).
// Variables de entorno requeridas (se configuran en Vercel, nunca en el código):
//   PAER_PASSWORD        clave de acceso al tablero PAER
//   PAER_SESSION_SECRET  secreto largo y aleatorio para firmar la cookie de sesión
import { createHmac, createHash, timingSafeEqual } from 'node:crypto';

export const COOKIE = 'paer_sesion';
const DURACION_S = 8 * 60 * 60; // propietario: 8 horas
const DURACION_GRUPO_S = 30 * 24 * 60 * 60; // ingenieros: 30 días
const duracion = (rol) => (rol === 'propietario' ? DURACION_S : DURACION_GRUPO_S);

const firma = (texto) =>
  createHmac('sha256', process.env.PAER_SESSION_SECRET || '').update(texto).digest('base64url');

export function claveCorrecta(intento) {
  const esperada = process.env.PAER_PASSWORD;
  if (!esperada || typeof intento !== 'string') return false;
  const a = createHash('sha256').update(intento).digest();
  const b = createHash('sha256').update(esperada).digest();
  return timingSafeEqual(a, b);
}

export function rolDeClave(intento) {
  if (claveCorrecta(intento)) return 'consulta';
  if (!adminConfigurado() || typeof intento !== 'string') return '';
  return igual(hash(intento), hash(process.env.PAER_ADMIN_PASSWORD)) ? 'propietario' : '';
}

const hash = (texto) => createHash('sha256').update(texto).digest();
const igual = (a, b) => a.length === b.length && timingSafeEqual(a, b);
const adminConfigurado = () => typeof process.env.PAER_ADMIN_PASSWORD === 'string'
  && process.env.PAER_ADMIN_PASSWORD.length >= 24
  && !!process.env.PAER_PASSWORD
  && !igual(hash(process.env.PAER_ADMIN_PASSWORD), hash(process.env.PAER_PASSWORD));
const firmaAdmin = (exp) =>
  createHmac('sha256', process.env.PAER_SESSION_SECRET)
    .update('paer-propietario-v1\0').update(String(exp)).update('\0')
    .update(hash(process.env.PAER_ADMIN_PASSWORD)).digest('base64url');

export function crearToken(rol = 'consulta') {
  const exp = Math.floor(Date.now() / 1000) + duracion(rol);
  if (rol === 'propietario') {
    if (!adminConfigurado() || !process.env.PAER_SESSION_SECRET) throw new Error('Acceso propietario no configurado');
    return 'propietario.' + exp + '.' + firmaAdmin(exp);
  }
  return exp + '.' + firma(String(exp));
}

export function rolSesion(token) {
  if (!process.env.PAER_SESSION_SECRET || !token) return '';
  const v = String(token).split('.');
  const admin = v.length === 3 && v[0] === 'propietario';
  if (v.length !== 2 && !admin) return '';
  const [exp, sig] = admin ? v.slice(1) : v;
  if (!/^[0-9]{1,11}$/.test(exp) || !/^[A-Za-z0-9_-]{43}$/.test(sig) || Number(exp) <= Math.floor(Date.now() / 1000)) return '';
  if (admin && !adminConfigurado()) return '';
  const expected = admin ? firmaAdmin(exp) : firma(exp);
  return igual(Buffer.from(sig), Buffer.from(expected)) ? (admin ? 'propietario' : 'consulta') : '';
}

export function tokenValido(token) {
  return Boolean(rolSesion(token));
}

export function leerCookie(request, nombre = COOKIE) {
  const raw = request.headers.get('cookie') || '';
  for (const parte of raw.split(';')) {
    const [k, ...v] = parte.trim().split('=');
    if (k === nombre) return v.join('=');
  }
  return '';
}

export const cookieSesion = (token, rol = 'propietario') =>
  `${COOKIE}=${token}; Path=/; HttpOnly; Secure; SameSite=Strict; Max-Age=${duracion(rol)}`;
export const cookieBorrar = () =>
  `${COOKIE}=; Path=/; HttpOnly; Secure; SameSite=Strict; Max-Age=0`;
