import { leerCookie, rolSesion } from './_sesion.js';
import { leerMaterial711, esAnexo411 } from './_material-711.js';

export async function GET(request) {
  const headers={'Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff'};
  if (!rolSesion(leerCookie(request))) return new Response('No autorizado',{status:401,headers});
  const file = new URL(request.url).searchParams.get('archivo') || 'mapas.js';
  const tipos={'mapas.js':'text/javascript; charset=utf-8','catalogo.html':'text/html; charset=utf-8'};
  const tipo = Object.hasOwn(tipos,file) ? tipos[file] : /^[A-Z_]+\/(?:4\.11_Viviendas|4\.7_Residuos_contexto)\/[A-Za-z0-9_-]+\.png$/.test(file) || esAnexo411(file) ? 'image/png' : null;
  if (!tipo) return new Response('No existe',{status:404,headers});
  try {
    const r=await leerMaterial711(file);
    return r?new Response(r.stream,{headers:{...headers,'Content-Type':tipo}}):new Response('No existe',{status:404,headers});
  } catch {
    return new Response('No disponible',{status:503,headers});
  }
}
