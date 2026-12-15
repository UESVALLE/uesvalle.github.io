import { leerCookie, rolSesion } from './_sesion.js';
import { leerCorte } from './_corte.js';
import { generarProgramacion } from './_programacion-xlsx.js';

const headers = { 'Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff' };
export async function GET(request) {
  const rol = rolSesion(leerCookie(request));
  if (rol !== 'propietario') return Response.json({error:rol?'Exportación reservada al propietario':'No autorizado'}, {status:rol?403:401,headers});
  const filtros = new URL(request.url).searchParams;
  if ([...filtros.values()].some(v=>v.length>180)) return Response.json({error:'Filtro inválido'}, {status:400,headers});
  const data = await leerCorte();
  if (!data) return Response.json({error:'Datos no disponibles'}, {status:404,headers});
  const corte = filtros.get('corte');
  if (corte && corte !== data.meta.corte) return Response.json({error:'Hay un corte nuevo. Actualiza el tablero antes de exportar.'}, {status:409,headers});
  const {blob,nombre} = generarProgramacion(data,filtros);
  return new Response(blob,{headers:{...headers,'Content-Type':blob.type,'Content-Disposition':'attachment; filename="'+nombre+'"'}});
}
