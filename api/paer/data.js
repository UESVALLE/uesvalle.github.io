import { leerCookie, rolSesion } from './_sesion.js';
import { leerCorte } from './_corte.js';

export function vistaCorte(d, rol) {
  const propietario = rol === 'propietario';
  if (propietario) return { ...d, permisos: { exportarProgramacion: true, verCenso: true } };
  const meta = { corte: d.meta?.corte, version: d.meta?.version, generado: d.meta?.generado };
  const detalle = (d.detalle || []).map(({ id, act, mk, mun, aro, pid, prof, prog, nov, dic, evid, dig, alerta }) =>
    ({ id, act, mk, mun, aro, pid, prof, prog, nov, dic, evid, dig, alerta }));
  const actividades = (d.actividades || []).map(({ cod, unidad, meta, prog, nov, dic, evid, dig }) => ({ cod, unidad, meta, prog, nov, dic, evid, dig }));
  const profesionales = (d.profesionales || []).map(({ id, nombre, prog, nov, dic, evid, dig }) => ({ id, nombre, prog, nov, dic, evid, dig }));
  return { meta, detalle, actividades, profesionales, viviendas_711: d.viviendas_711,
    permisos: { exportarProgramacion: false, verCenso: false } };
}
const headers = {'Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff'};
export async function GET(request) {
  const rol = rolSesion(leerCookie(request));
  if (!rol) return Response.json({ error:'No autorizado' }, { status:401, headers });
  const d = await leerCorte();
  if (!d) return Response.json({ error:'Datos no disponibles' }, { status:404, headers });
  return Response.json(vistaCorte(d, rol),{headers});
}
