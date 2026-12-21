import { get, list } from '@vercel/blob';
import { aplicarPlaneacion711 } from './_planeacion-711.js';

// Toma el archivo "paer_tablero*.json" más reciente del almacén Blob PRIVADO
// (en la raíz o dentro de la carpeta paer/). Subir uno nuevo basta para actualizar.
let cache = { ruta: '', hasta: 0 };

async function rutaReciente() {
  if (cache.ruta && Date.now() < cache.hasta) return cache.ruta;
  const { blobs } = await list({ limit: 200 });
  const c = blobs
    .filter((b) => /(^|\/)paer_tablero[^/]*\.json$/i.test(b.pathname))
    .sort((a, b) => new Date(b.uploadedAt) - new Date(a.uploadedAt));
  cache = { ruta: c[0]?.pathname || '', hasta: Date.now() + 30_000 };
  return cache.ruta;
}

export async function leerCorte() {
  const ruta = await rutaReciente();
  if (!ruta) return null;
  const r = await get(ruta, { access: 'private', useCache: false });
  if (!r || r.statusCode !== 200) return null;
  return aplicarPlaneacion711(await new Response(r.stream).json());
}
