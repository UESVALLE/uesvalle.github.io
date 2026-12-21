import { get } from '@vercel/blob';
export async function leerMaterial711(file) {
  const r=await get('paer-administracion/planeacion711-v5/'+file,{access:'private',useCache:false});
  return r?.statusCode===200?r:null;
}
