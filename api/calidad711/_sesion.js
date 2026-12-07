// Sesión del tablero «Calidad de las encuestas 7.11» (página aparte del seguimiento PAER, con su propia clave).
// Variables de entorno (se configuran en Vercel, nunca en el código):
//   CAL711_PASSWORD        clave de acceso a esta página (distinta de la del tablero PAER)
//   CAL711_SESSION_SECRET  opcional: secreto para firmar la cookie; si no existe se usa PAER_SESSION_SECRET.
// La firma incluye el prefijo «cal711», así que una sesión del tablero PAER no abre esta página ni al revés.
import { createHmac, createHash, timingSafeEqual } from 'node:crypto';

export const COOKIE = 'cal711_sesion';
const DURACION_S = 8 * 60 * 60; // 8 horas
const secreto = () => process.env.CAL711_SESSION_SECRET || process.env.PAER_SESSION_SECRET || '';
const firma = (texto) => createHmac('sha256', secreto()).update(`cal711.${texto}`).digest('base64url');

export const configurado = () => Boolean(process.env.CAL711_PASSWORD && secreto());

export function claveCorrecta(intento) {
  const esperada = process.env.CAL711_PASSWORD;
  if (!esperada || typeof intento !== 'string') return false;
  const a = createHash('sha256').update(intento).digest();
  const b = createHash('sha256').update(esperada).digest();
  return timingSafeEqual(a, b);
}

export function crearToken() {
  const exp = Math.floor(Date.now() / 1000) + DURACION_S;
  return `${exp}.${firma(String(exp))}`;
}

export function tokenValido(token) {
  if (!secreto() || !token) return false;
  const [exp, sig] = String(token).split('.');
  if (!exp || !sig || Number(exp) < Date.now() / 1000) return false;
  const a = Buffer.from(sig);
  const b = Buffer.from(firma(exp));
  return a.length === b.length && timingSafeEqual(a, b);
}

export function leerCookie(request, nombre = COOKIE) {
  const raw = request.headers.get('cookie') || '';
  for (const parte of raw.split(';')) {
    const [k, ...v] = parte.trim().split('=');
    if (k === nombre) return v.join('=');
  }
  return '';
}

export const cookieSesion = (token) =>
  `${COOKIE}=${token}; Path=/; HttpOnly; Secure; SameSite=Strict; Max-Age=${DURACION_S}`;
export const cookieBorrar = () => `${COOKIE}=; Path=/; HttpOnly; Secure; SameSite=Strict; Max-Age=0`;
