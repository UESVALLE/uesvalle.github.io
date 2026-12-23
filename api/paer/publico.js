import { leerCookie, rolSesion } from './_sesion.js';
import { leerCorte } from './_corte.js';
import { leerMaterial711 } from './_material-711.js';
import { aplicarPlaneacion711 } from './_planeacion-711.js';

const N = x => Number.isSafeInteger(x) && x >= 0 ? x : 0;
const NN = x => x == null ? null : N(x);
const rows = x => Array.isArray(x) ? x : [];
const obj = x => x && typeof x === 'object' && !Array.isArray(x) ? x : {};
const word = x => typeof x === 'string' && /^[\p{L}\p{M} .()\-]{1,90}$/u.test(x) ? x : '';
const key = x => typeof x === 'string' && /^[\p{L}\p{M}0-9 _-]{1,35}$/u.test(x) ? x : '';
const date = x => typeof x === 'string' && /^[0-9: /T._-]{1,35}$/.test(x) ? x : '';
const code = x => /^7\.(?:[1-9]|10)$/.test(x) ? x : '';
const aro = x => {const s=String(x||'').toLowerCase();return s.includes('cartago')?'Aro Norte Cartago':s.includes('tulu')?'Aro Centro Tuluá':s.includes('cali')?'Aro Sur Cali':''};
const COUNTS=['prog','nov','dic','evid','dig'];
const amounts = (r, fields=COUNTS) => Object.fromEntries(fields.map(k=>[k,N(r[k])]));
const themes = {'7.1':'diagnóstico urbano','7.2':'diagnóstico rural','7.3':'muestreo in situ','7.4':'informe municipal','7.5':'educación sanitaria','7.6':'acompañamiento técnico','7.7':'diagnóstico de aseo','7.8':'sitios de disposición','7.9':'gestión de residuos en IPS','7.10':'alcantarillado'};

export function vistaPublica(source) {
  const d=obj(source), m=obj(d.meta), f=obj(d.filtros_seguimiento);
  const datos = new Map(), ids = new Set();
  for(const x of rows(d.detalle)){
    const a=code(x.act), mk=key(x.mk), area=aro(x.aro), municipio=word(x.mun);
    if(!a || !mk) continue;
    const agrupacion=JSON.stringify([a,mk,area]); const pid=area||'JURISDICCION';
    ids.add(pid);
    if(!datos.has(agrupacion)) datos.set(agrupacion,{id:'P'+datos.size,act:a,mk,mun:municipio||mk,aro:area,pid,prof:area||'Jurisdicción',...amounts({}),sin_soporte:0});
    const y=datos.get(agrupacion); for(const k of COUNTS)y[k]+=N(x[k]);
    if(y.sin_soporte!==null)y.sin_soporte=Number.isSafeInteger(x.sin_soporte)&&x.sin_soporte>=0?y.sin_soporte+x.sin_soporte:null;
  }
  const entregas = new Map();
  for(const r of rows(f.entregas_localidad)){
    const municipio=word(r.municipio), a=aro(r.aro); if(!municipio)continue;
    const k=JSON.stringify([municipio,a]);
    if(!entregas.has(k))entregas.set(k,{municipio,aro:a,localidad:'Total municipal',unidades:0});
    entregas.get(k).unidades+=N(r.unidades);
  }
  const filtros_seguimiento = f.version===2?{
    version:2, desde:date(f.desde),corte:date(f.corte),lote_reportado:N(f.lote_reportado),
    municipios:rows(f.municipios).filter(r=>word(r.municipio)).map(r=>({
      municipio:word(r.municipio), aro:aro(r.aro), plan_visitas:NN(r.plan_visitas),
      ...amounts(r,['visitas','validos','plan_acreditadas','gps_fuera'])})),
    localidades:[],entregas_localidad:[...entregas.values()]
  }:undefined;
  return {meta:{corte:date(m.corte),version:'Ingenieros',generado:date(m.generado)},detalle:[...datos.values()],
    actividades:rows(d.actividades).filter(r=>code(r.cod)).map(r=>({cod:r.cod,unidad:themes[r.cod],meta:N(r.meta),...amounts(r),sin_soporte:NN(r.sin_soporte)})),
    profesionales:[...ids].map(id=>({id,nombre:id==='JURISDICCION'?'Jurisdicción':id})),
    filtros_seguimiento,permisos:{exportarProgramacion:false,verCenso:false}};
}

// Semáforo 7.11: solo conteos municipales, sin hallazgos ni revisión de actas.
export function semaforo711(d) {
  return {por_municipio:rows(d?.viviendas_711?.por_municipio).filter(r=>key(r.mk)).map(r=>({
    mk:key(r.mk),mun:word(r.mun)||key(r.mk),aro:aro(r.aro),...amounts(r,['programadas','encuestas'])}))};
}

export async function GET(request) {
  const headers={'Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff'};
  if (!rolSesion(leerCookie(request))) return Response.json({error:'No autorizado'},{status:401,headers});
  try{
    const d=await leerCorte();
    if (!d) return Response.json({error:'Corte no disponible'},{status:404,headers});
    const recurso=await leerMaterial711('oficial.json');
    const oficial=recurso?await new Response(recurso.stream).json():null;
    if (!Array.isArray(oficial?.por_municipio)) return Response.json({error:'Fuente oficial de Viviendas no disponible'},{status:503,headers});
    return Response.json({...vistaPublica(d),viviendas_711:semaforo711(aplicarPlaneacion711(d,oficial))},{headers});
  }catch{
    return Response.json({error:'No fue posible leer el corte'},{status:503,headers});
  }
}

