import { leerCorte } from './_corte.js';

const N = x => Number.isSafeInteger(x) && x >= 0 ? x : 0;
const NN = x => x == null ? null : N(x);
const rows = x => Array.isArray(x) ? x : [];
const obj = x => x && typeof x === 'object' && !Array.isArray(x) ? x : {};
const word = x => typeof x === 'string' && /^[\p{L}\p{M} .()\-]{1,90}$/u.test(x) ? x : '';
const key = x => typeof x === 'string' && /^[\p{L}\p{M}0-9 _-]{1,35}$/u.test(x) ? x : '';
const date = x => typeof x === 'string' && /^[0-9: /T._-]{1,35}$/.test(x) ? x : '';
const code = x => /^7\.(?:[1-9]|10|11)$/.test(x) ? x : '';
const aro = x => {const s=String(x||'').toLowerCase();return s.includes('cartago')?'Aro Norte Cartago':s.includes('tulu')?'Aro Centro Tuluá':s.includes('cali')?'Aro Sur Cali':''};
const COUNTS=['prog','nov','dic','evid','dig'];
const amounts = (r, fields=COUNTS) => Object.fromEntries(fields.map(k=>[k,N(r[k])]));
const themes = {'7.1':'diagnóstico urbano','7.2':'diagnóstico rural','7.3':'muestreo in situ','7.4':'informe municipal','7.5':'educación sanitaria','7.6':'acompañamiento técnico','7.7':'diagnóstico de aseo','7.8':'sitios de disposición','7.9':'gestión de residuos en IPS','7.10':'alcantarillado','7.11':'vivienda'};

export function vistaPublica(source) {
  const d=obj(source), m=obj(d.meta), v=obj(d.viviendas_711), f=obj(d.filtros_seguimiento);
  const datos = new Map(), ids = new Set();
  for(const x of rows(d.detalle)){
    const a=code(x.act), mk=key(x.mk), area=aro(x.aro), municipio=word(x.mun);
    if(!a || !mk) continue;
    const agrupacion=JSON.stringify([a,mk,area]); const pid=area||'JURISDICCION';
    ids.add(pid);
    if(!datos.has(agrupacion)) datos.set(agrupacion,{id:'P'+datos.size,act:a,mk,mun:municipio||mk,aro:area,pid,prof:area||'Jurisdicción',...amounts({})});
    const y=datos.get(agrupacion); for(const k of COUNTS)y[k]+=N(x[k]);
  }
  const rev=obj(v.revision), otra=obj(rev.validacion_codigo);
  const ave = a => rows(a).filter(r=>word(r.municipio)).map(r=>({municipio:word(r.municipio),aro:aro(r.aro),...amounts(r,['sin_verificar','eliminadas'])}));
  const entregas = new Map();
  for(const r of rows(f.entregas_localidad)){
    const municipio=word(r.municipio), a=aro(r.aro); if(!municipio)continue;
    const k=JSON.stringify([municipio,a]);
    if(!entregas.has(k))entregas.set(k,{municipio,aro:a,localidad:'Total municipal',unidades:0});
    entregas.get(k).unidades+=N(r.unidades);
  }
  const viviendas_711 = Object.keys(v).length?{
    ...amounts(v,['meta','encuestas','averiada','habitable','urbano','rural','municipios','a_visitar','programadas_total','pendiente_total','excedente_total']),
    desde:date(v.desde),hasta:date(v.hasta),
    por_municipio:rows(v.por_municipio).filter(r=>key(r.mk)&&word(r.mun)).map(r=>({mk:key(r.mk),mun:word(r.mun),aro:aro(r.aro),en_paer:!!r.en_paer,...amounts(r,['encuestas','averiada','habitable','urbano','rural']),a_visitar:NN(r.a_visitar),programadas:NN(r.programadas),pendiente:NN(r.pendiente)})),
    por_semana:rows(v.por_semana).map(r=>({semana:date(r.semana),n:N(r.n)})).filter(r=>r.semana),
    por_dia:rows(v.por_dia).map(r=>({dia:date(r.dia),n:N(r.n)})).filter(r=>r.dia),
    fuente_oficial: v.fuente_oficial?.nombre==='Planeación · 7.11.xlsx'?{nombre:word(v.fuente_oficial.nombre,100),inicio:date(v.fuente_oficial.inicio),fin:date(v.fuente_oficial.fin)}:undefined,
    hallazgos: v.fuente_oficial?.nombre==='Planeación · 7.11.xlsx'&&v.hallazgos?.conciliado?{conciliado:true,municipios:rows(v.hallazgos.municipios).filter(r=>word(r.municipio)).map(r=>{
      const attrs=['encuestas','averiadas','habitables','sin_dato','registro_vacio_averiadas'];
      return {municipio:word(r.municipio),total:amounts(obj(r.total),attrs),zonas:Object.fromEntries(['urbano','rural','sin_zona'].map(k=>[k,amounts(obj(r.zonas?.[k]),attrs)]))};
    })}:undefined,
    revision:{corte:date(rev.corte), totales:amounts(obj(rev.totales),['sin_verificar','eliminadas']), municipios:ave(rev.municipios), validacion_codigo:{totales:amounts(obj(otra.totales),['sin_verificar','eliminadas']),municipios:ave(otra.municipios)}}
  }:undefined;
  const filtros_seguimiento = f.version===2?{
    version:2, desde:date(f.desde),corte:date(f.corte),lote_reportado:N(f.lote_reportado),
    municipios:rows(f.municipios).filter(r=>word(r.municipio)).map(r=>({
      municipio:word(r.municipio), aro:aro(r.aro), plan_visitas:NN(r.plan_visitas),
      ...amounts(r,['visitas','validos','plan_acreditadas','gps_fuera'])})),
    localidades:[],entregas_localidad:[...entregas.values()]
  }:undefined;
  return {meta:{corte:date(m.corte),version:'Abierta',generado:date(m.generado)},detalle:[...datos.values()],
    actividades:rows(d.actividades).filter(r=>code(r.cod)).map(r=>({cod:r.cod,unidad:themes[r.cod],meta:N(r.meta),...amounts(r)})),
    profesionales:[...ids].map(id=>({id,nombre:id==='JURISDICCION'?'Jurisdicción':id})),
    viviendas_711,filtros_seguimiento,permisos:{exportarProgramacion:false,verCenso:false}};
}

export async function GET() {
  const headers={'Cache-Control':'no-store','X-Content-Type-Options':'nosniff'};
  try{
    const d=await leerCorte();
    if (!d) return Response.json({error:'Corte no disponible'},{status:404,headers});
    return Response.json(vistaPublica(d),{headers});
  }catch{
    return Response.json({error:'No fue posible leer el corte'},{status:503,headers});
  }
}

