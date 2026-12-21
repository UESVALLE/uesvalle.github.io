import { get } from '@vercel/blob';
// Anexos 4.11 con GPS exacto: solo almacenamiento privado, nunca en el repositorio.
const ANEXO=/^anexos\/([A-Z_]+_4_11_(?:Estado_Vivienda|Distribucion)_GPS_RESTRINGIDO\.png)$/;
export const esAnexo411=(file)=>ANEXO.test(file);
export async function leerMaterial711(file) {
  const anexo=file.match(ANEXO);
  const ruta=anexo?'paer-administracion/anexos411-gps/'+anexo[1]:'paer-administracion/planeacion711-v5/'+file;
  const r=await get(ruta,{access:'private',useCache:false});
  return r?.statusCode===200?r:null;
}
