import { leerCookie, rolSesion } from './_sesion.js';
import { leerCorte } from './_corte.js';
import { aplicarPlaneacion711 } from './_planeacion-711.js';
import { leerMaterial711 } from './_material-711.js';


function filtrosAgregados(f) {
  if (f?.version !== 2 || !Array.isArray(f.municipios)) return undefined;
  const txt = v => typeof v === 'string' ? v.trim().slice(0,120) : '';
  const num = v => Number.isSafeInteger(v) && v >= 0 ? v : 0;
  const rows = a => Array.isArray(a) ? a : [];
  const base = r => ({
    municipio: txt(r.municipio), aro: txt(r.aro), plan_visitas: r.plan_visitas == null ? null : num(r.plan_visitas),
    visitas: num(r.visitas), validos: num(r.validos),
    gps_fuera: num(r.gps_fuera), 'padrón': num(r['padrón'])
  });
  return {
    version: 2, desde:txt(f.desde), corte:txt(f.corte), lote_reportado:num(f.lote_reportado),
    municipios: rows(f.municipios).map(r=>({...base(r), plan_acreditadas:num(r.plan_acreditadas)})),
    localidades: rows(f.localidades).map(r=>({...base(r), localidad:txt(r.localidad)})),
    entregas_localidad: rows(f.entregas_localidad).map(r=>({
      municipio:txt(r.municipio), aro:txt(r.aro), localidad:txt(r.localidad), unidades:num(r.unidades)
    }))
  };
}

export function vistaCorte(d, rol) {
  const propietario = rol === 'propietario';
  const filtros_seguimiento = filtrosAgregados(d.filtros_seguimiento);
  if (propietario) return { ...d, filtros_seguimiento, permisos: { exportarProgramacion: true, verCenso: true } };
  const meta = { corte: d.meta?.corte, version: d.meta?.version, generado: d.meta?.generado };
  const detalle = (d.detalle || []).filter(r=>r.act!=='7.11').map(({ id, act, mk, mun, aro, pid, prof, prog, nov, dic, evid, dig, sin_soporte, alerta }) =>
    ({ id, act, mk, mun, aro, pid, prof, prog, nov, dic, evid, dig, sin_soporte, alerta }));
  const actividades = (d.actividades || []).filter(r=>r.cod!=='7.11').map(({ cod, unidad, meta, prog, nov, dic, evid, dig, sin_soporte }) => ({ cod, unidad, meta, prog, nov, dic, evid, dig, sin_soporte }));
  const profesionales = (d.profesionales || []).map(({ id, nombre, prog, nov, dic, evid, dig }) => ({ id, nombre, prog, nov, dic, evid, dig }));
  return { meta, detalle, actividades, profesionales, filtros_seguimiento,
    permisos: { exportarProgramacion: false, verCenso: false } };
}
const headers = {'Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff'};
export async function GET(request) {
  const rol = rolSesion(leerCookie(request));
  if (!rol) return Response.json({ error:'No autorizado' }, { status:401, headers });
  const d = await leerCorte();
  if (!d) return Response.json({ error:'Datos no disponibles' }, { status:404, headers });
  if (rol !== 'propietario') return Response.json(vistaCorte(d, rol),{headers});
  try {
    const recurso=await leerMaterial711('oficial.json');
    const oficial=recurso?await new Response(recurso.stream).json():null;
    if (!Array.isArray(oficial?.por_municipio)) return Response.json({error:'Fuente oficial de Viviendas no disponible'},{status:503,headers});
    return Response.json(vistaCorte(aplicarPlaneacion711(d,oficial),rol),{headers});
  } catch {
    return Response.json({error:'No se pudo consultar la fuente oficial de Viviendas'},{status:503,headers});
  }
}
