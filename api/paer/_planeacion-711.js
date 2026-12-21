export function aplicarPlaneacion711(d, oficial) {
  if (!d?.viviendas_711) return d;
  const vigente=d.viviendas_711;
  const porCodigo = new Map(vigente.por_municipio?.map(r=>[r.mk,r]) || []);
  const por_municipio = oficial.por_municipio.map(o=>({...porCodigo.get(o.mk),...o}));
  return {...d,viviendas_711:{...vigente,...oficial,por_municipio}};
}
