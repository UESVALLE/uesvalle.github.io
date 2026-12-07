import { get, list } from '@vercel/blob';
import { leerCookie, tokenValido } from './_sesion.js';

// Toma el archivo "calidad711*.json" más reciente del almacén Blob PRIVADO (carpeta calidad711/).
// Se sube a mano por Manage Blobs (D-24). Contiene coordenadas de viviendas: solo con sesión válida.
let cache = { ruta: '', hasta: 0 };

async function rutaReciente() {
  if (cache.ruta && Date.now() < cache.hasta) return cache.ruta;
  const { blobs } = await list({ prefix: 'calidad711/', limit: 200 });
  const c = blobs
    .filter((b) => /^calidad711\/calidad711[^/]*\.json$/i.test(b.pathname))
    .sort((a, b) => new Date(b.uploadedAt) - new Date(a.uploadedAt));
  cache = { ruta: c[0]?.pathname || '', hasta: Date.now() + 30_000 };
  return cache.ruta;
}

const jsonErr = (error, status) =>
  new Response(JSON.stringify({ error }), {
    status,
    headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' },
  });

export async function GET(request) {
  if (!tokenValido(leerCookie(request))) return jsonErr('No autorizado', 401);

  const ruta = await rutaReciente();
  if (!ruta) return jsonErr('Datos no disponibles', 404);

  const r = await get(ruta, { access: 'private', useCache: false });
  if (!r || r.statusCode !== 200) return jsonErr('Datos no disponibles', 404);

  return new Response(r.stream, {
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'X-Content-Type-Options': 'nosniff',
      'Cache-Control': 'private, no-store',
    },
  });
}
