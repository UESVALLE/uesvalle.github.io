import { get, list } from '@vercel/blob';

// Toma el archivo "paer_tablero*.json" más reciente del almacén Blob PRIVADO
// (en la raíz o dentro de la carpeta paer/). Subir uno nuevo basta para actualizar.
let cache = { ruta: '', hasta: 0 };

async function rutaReciente() {
  if (cache.ruta && Date.now() < cache.hasta) return cache.ruta;
  const blobs = [];
  let cursor;
  do {
    const page = await list({ limit: 1000, cursor });
    blobs.push(...page.blobs);
    cursor = page.hasMore ? page.cursor : undefined;
  } while (cursor);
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
  return new Response(r.stream).json();
}
