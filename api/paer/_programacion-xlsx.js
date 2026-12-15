const norm=x=>String(x||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toUpperCase().replace(/[^A-Z]/g,'');
const nm=x=>x==='JURISDICCION'?'Jurisdicci�n (sin municipio)':x;
const faltanProgramacion=r=>Math.max(0,r.prog-r.evid-r.dig);
const aroLimpio=x=>String(x||'').replace(/^\s*\d+\s*-\s*/,'').replace(/^aro\b/i,'ARO').replace(/�/g,'�');
const aroProgramacion=r=>aroLimpio(r.aro)||'Sin �rea';
const nombreAct=(d,c)=>d.actividades.find(a=>a.cod===c)?.unidad||c;
const profNom=(d,id,f)=>d.profesionales.find(a=>a.id===id)?.nombre||f||'';

export function generarProgramacion(D,p){
  const a=p.get('a')||'', prof=p.get('p')||'', aro=p.get('aro')||'', m=norm(p.get('m')), pen=p.get('pen')==='1';
  const L=D.detalle.filter(r=>(!a||r.act===a)&&(!prof||r.pid===prof)&&(!aro||aroProgramacion(r)===aro)&&(!m||norm(r.mun).includes(m))&&(!pen||faltanProgramacion(r)>0));
  const sort=p.get('sort')||'', dir=p.get('dir')==='-1'?-1:1;
  const cmp={mun:r=>nm(r.mun),act:r=>Number(r.act.split('.')[1]),prof:r=>profNom(D,r.pid,r.prof),aro:aroProgramacion,prog:r=>r.prog,nov:r=>r.nov,dic:r=>r.dic,evid:r=>r.evid,dig:r=>r.dig,fa:faltanProgramacion};
  if(Object.hasOwn(cmp,sort)){
    const f=cmp[sort];L.sort((a,b)=>{const x=f(a),y=f(b);return (typeof x==='string'?x.localeCompare(y,'es'):x-y)*dir||b.prog-a.prog});
  }
  const T=L.reduce((t,r)=>{for(const k of ['prog','nov','dic','evid','dig'])t[k]+=r[k];t.fa+=faltanProgramacion(r);return t}, {prog:0,nov:0,dic:0,evid:0,dig:0,fa:0});
  return excelProgramacionConEstablecimientos(D,L,T);
}
function indiceProgramacionNominativa(D){
  var x={objetos:new Map(),grupos:new Map()};
  function add(map,k,v){if(!map.has(k))map.set(k,[]);map.get(k).push(v)}
  (D.censo||[]).forEach(function(c){add(x.objetos,[c.act,norm(c.mk||c.mun)].join('|'),c)});
  D.detalle.forEach(function(r){if(r.prog>0)add(x.grupos,[r.act,norm(r.mk||r.mun)].join('|'),r)});
  return x;
}
function cruceProgramacion(r,idx){
  var faltan=faltanProgramacion(r), codigo=r.act, mk=norm(r.mk||r.mun), base=['7.3','7.5','7.6'].includes(codigo)?'7.2':codigo;
  function sin(motivo){return {nombres:[],sin:faltan,estado:'Por identificar',motivo:motivo}}
  if(!faltan)return {nombres:[],sin:0,estado:'Sin pendientes de ejecuci�n',motivo:''};
  var grupos=idx.grupos.get([codigo,mk].join('|'))||[];
  if(grupos.length!==1)return sin('Programaci�n repartida en m�s de una fila; confirmar el objeto asignado al profesional.');
  if(codigo==='7.4'&&r.prog===1&&faltan===1)
    return {nombres:[{nombre:'Informe municipal de '+nm(r.mun),loc:'�mbito municipal',id:''}],sin:0,estado:'Informe identificado',motivo:'Un informe por municipio; no corresponde a un establecimiento.'};
  var objetos=idx.objetos.get([base,mk].join('|'))||[];
  if(!objetos.length)return sin('El corte no trae un censo nominativo para este c�digo y municipio.');
  if(objetos.length!==r.prog||objetos.some(function(o){return !o.id||!String(o.nombre||'').trim()})||new Set(objetos.map(function(o){return o.id})).size!==objetos.length)
    return sin('El censo y la programaci�n no coinciden uno a uno; confirmar cu�les sitios est�n programados.');
  if(base===codigo&&objetos.some(function(o){return o.pid&&r.pid&&o.pid!==r.pid}))
    return sin('El responsable del censo no coincide con el de la programaci�n.');
  var hechos=[],pend=[],dig=0,evid=0;
  for(var i=0;i<objetos.length;i++){
    var o=objetos[i], actas=(o.actas||[]).filter(function(a){return a.act===codigo&&(a.estado==='DIGITADA'||a.estado==='EVIDENCIADA')});
    if(actas.length>1)return sin('Hay m�s de un registro del mismo c�digo en un objeto; revisar el cruce antes de se�alar nombres.');
    if(!actas.length){pend.push(o);continue}
    var a=actas[0],estado=a.estado;
    if(a.pid&&r.pid&&a.pid!==r.pid)return sin('El responsable de una ejecuci�n no coincide con la programaci�n.');
    if(estado==='DIGITADA')dig++;
    else evid++;
    hechos.push(o.id);
  }
  if(dig!==r.dig||evid!==r.evid||pend.length!==faltan)
    return sin('Parte de la ejecuci�n no est� vinculada uno a uno con el censo. Conciliar en SISA, aplicativo o soportes antes de solicitar.');
  return {nombres:pend,sin:0,estado:'Establecimiento identificado',motivo:base===codigo?'Cruce con el censo del c�digo.':'Cruce con los acueductos rurales del censo 7.2.'};
}
function visitadosProgramacion(r,idx) {
  var acredita=Math.min(r.prog,r.dig+r.evid);
  if(!acredita)return [];
  var codigo=r.act,mk=norm(r.mk||r.mun),base=['7.3','7.5','7.6'].includes(codigo)?'7.2':codigo;
  if((idx.grupos.get([codigo,mk].join('|'))||[]).length!==1)return [];
  if(codigo==='7.4'&&r.prog===1)return [{o:{nombre:'Informe municipal de '+nm(r.mun),loc:'�mbito municipal'},estado:r.dig?'Digitada en SISA':'Evidencia validada, sin digitar'}];
  var objetos=idx.objetos.get([base,mk].join('|'))||[];
  if(objetos.length!==r.prog||new Set(objetos.map(o=>o.id)).size!==objetos.length)return [];
  if(base===codigo&&objetos.some(o=>o.pid&&r.pid&&o.pid!==r.pid))return [];
  var r1=[],numDig=0,numEvid=0;
  for(const o of objetos){
    if(!o.id||!String(o.nombre||'').trim())continue;
    const a=(o.actas||[]).filter(x=>x.act===codigo&&(x.estado==='DIGITADA'||x.estado==='EVIDENCIADA')&&(!x.pid||x.pid===r.pid));
    if(a.length!==1)continue;
    if(a[0].estado==='DIGITADA')numDig++;else numEvid++;
    r1.push({o,estado:a[0].estado==='EVIDENCIADA'?'Evidencia validada, sin digitar':codigo==='7.5'?'Registrada en el aplicativo':'Digitada en SISA'});
  }
  return r1.length<=acredita&&numDig<=r.dig&&numEvid<=r.evid?r1:[];
}


function excelProgramacionConEstablecimientos(D,L,T){
  var idx=indiceProgramacionNominativa(D);
  var resumen=[['Municipio','C�digo','Profesional','ARO','Programadas','Noviembre','Diciembre','Sin digitar','Digitadas SISA','Faltan','Pendientes identificados','Pendientes por identificar','Estado del cruce','Visitadas / ejecutadas que cuentan']];
  var detalle=[['Municipio','C�digo','Actividad','Profesional','ARO','Establecimiento o alcance','Localidad / sector','ID censo','Cantidad pendiente','Estado del cruce','Nota']];
  var seg=[['Municipio','C�digo','Actividad','Profesional','ARO','Establecimiento o alcance','Localidad / sector','ID censo','Cantidad','Estado','Soporte o nota']];
  var NI=0,SI=0,VIS=0;
  L.forEach(function(r){
    var z=cruceProgramacion(r,idx), base=[nm(r.mun),r.act,nombreAct(D,r.act),profNom(D,r.pid,r.prof),aroProgramacion(r)],fa=faltanProgramacion(r);
    var hechas=Math.min(r.prog,r.dig+r.evid), visitas=visitadosProgramacion(r,idx);
    SI+=z.nombres.length;NI+=z.sin;VIS+=hechas;
    resumen.push([base[0],r.act,base[3],base[4],r.prog,r.nov,r.dic,r.evid,r.dig,fa,z.nombres.length,z.sin,z.estado,hechas]);
    visitas.forEach(function(v){var o=v.o;seg.push(base.concat([o.nombre,o.loc||'',o.id||'',1,'Visitado / ejecutado',v.estado]))});
    if(hechas>visitas.length)seg.push(base.concat(['','','',hechas-visitas.length,'Visitado / ejecutado por identificar','La ejecuci�n cuenta en Programaci�n, pero no se puede confirmar el nombre del establecimiento.']));
    z.nombres.forEach(function(o){seg.push(base.concat([o.nombre,o.loc||'',o.id||'',1,'Pendiente',z.motivo]))});
    if(z.sin)seg.push(base.concat(['','','',z.sin,'Pendiente por identificar',z.motivo]));
    z.nombres.forEach(function(o){detalle.push(base.concat([o.nombre,o.loc||'',o.id||'',1,z.estado,z.motivo]))});
    if(z.sin)detalle.push(base.concat(['','','',z.sin,z.estado,z.motivo]));
  });
  resumen.push(['Total seg�n filtros','','','',T.prog,T.nov,T.dic,T.evid,T.dig,T.fa,SI,NI,'',VIS]);
  if(detalle.length===1)detalle.push(['Sin pendientes para estos filtros','','','','','','', '',0,'','']);
  var corte=String(D.meta.corte).replace(/[^0-9A-Za-z-]+/g,'_');
  return {blob:xlsx([{n:'Programacion',r:resumen,w:[23,10,34,24,15,13,13,15,16,12,20,21,29,28],pct:[]},
                  {n:'Pendientes por establecimiento',r:detalle,w:[23,10,58,34,24,60,36,16,19,27,75],pct:[]},
                  {n:'Seguimiento por establecimiento',r:seg,w:[23,10,58,34,24,60,36,16,15,31,76],pct:[]}]), nombre:'PAER_programacion_corte_'+corte+'.xlsx'};
}
function xe(s){return String(s).replace(/[&<>"]/g,function(c){return{'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]}).replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g,'')}
function col(i){var s='';i++;while(i>0){var m=(i-1)%26;s=String.fromCharCode(65+m)+s;i=Math.floor((i-1)/26)}return s}
function hoja(h){var x='<?xml version="1.0" encoding="UTF-8" standalone="yes"?><worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><sheetViews><sheetView workbookViewId="0"><pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews><cols>'+
  h.w.map(function(w,i){return '<col min="'+(i+1)+'" max="'+(i+1)+'" width="'+w+'" customWidth="1"/>'}).join('')+'</cols><sheetData>';
  h.r.forEach(function(r,ri){x+='<row r="'+(ri+1)+'">';r.forEach(function(v,ci){var ref=col(ci)+(ri+1);
    if(ri===0)x+='<c r="'+ref+'" t="inlineStr" s="1"><is><t>'+xe(v)+'</t></is></c>';
    else if(v&&typeof v==='object')x+='<c r="'+ref+'" t="str" s="3"><f>HYPERLINK("'+xe(v.url).replace(/&quot;/g,'')+'","'+xe(v.t)+'")</f><v>'+xe(v.t)+'</v></c>';
    else if(typeof v==='number')x+='<c r="'+ref+'"'+(h.pct.indexOf(ci)>-1?(h.pctDec?' s="4"':' s="2"'):'')+'><v>'+v+'</v></c>';
    else if(v!==''&&v!=null)x+='<c r="'+ref+'" t="inlineStr"><is><t xml:space="preserve">'+xe(v)+'</t></is></c>'});x+='</row>'});
  return x+'</sheetData><autoFilter ref="A1:'+col(h.r[0].length-1)+h.r.length+'"/></worksheet>'}
function xlsx(H){
  var f={'[Content_Types].xml':'<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>'+H.map(function(h,i){return '<Override PartName="/xl/worksheets/sheet'+(i+1)+'.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>'}).join('')+'</Types>',
    '_rels/.rels':'<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>',
    'xl/workbook.xml':'<?xml version="1.0" encoding="UTF-8" standalone="yes"?><workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets>'+H.map(function(h,i){return '<sheet name="'+xe(h.n)+'" sheetId="'+(i+1)+'" r:id="rId'+(i+1)+'"/>'}).join('')+'</sheets><definedNames>'+H.map(function(h,i){return '<definedName name="_xlnm._FilterDatabase" localSheetId="'+i+'" hidden="1">\''+xe(h.n)+'\'!$A$1:$'+col(h.r[0].length-1)+'$'+h.r.length+'</definedName>'}).join('')+'</definedNames></workbook>',
    'xl/_rels/workbook.xml.rels':'<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">'+H.map(function(h,i){return '<Relationship Id="rId'+(i+1)+'" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet'+(i+1)+'.xml"/>'}).join('')+'<Relationship Id="rId'+(H.length+1)+'" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships>',
    'xl/styles.xml':'<?xml version="1.0" encoding="UTF-8" standalone="yes"?><styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><numFmts count="1"><numFmt numFmtId="164" formatCode="0.0%"/></numFmts><fonts count="3"><font><sz val="11"/><name val="Calibri"/></font><font><b/><sz val="11"/><color rgb="FFFFFFFF"/><name val="Calibri"/></font><font><u/><sz val="11"/><color rgb="FF0563C1"/><name val="Calibri"/></font></fonts><fills count="3"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill><fill><patternFill patternType="solid"><fgColor rgb="FF1F4E79"/><bgColor indexed="64"/></patternFill></fill></fills><borders count="1"><border><left/><right/><top/><bottom/><diagonal/></border></borders><cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs><cellXfs count="5"><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/><xf numFmtId="0" fontId="1" fillId="2" borderId="0" xfId="0" applyFont="1" applyFill="1"/><xf numFmtId="9" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1"/><xf numFmtId="0" fontId="2" fillId="0" borderId="0" xfId="0" applyFont="1"/><xf numFmtId="164" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1"/></cellXfs><cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>'};
  H.forEach(function(h,i){f['xl/worksheets/sheet'+(i+1)+'.xml']=hoja(h)});
  return new Blob([zip(f)],{type:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'});
}
var CRC=null;function crc32(b){if(!CRC){CRC=[];for(var n=0;n<256;n++){var c=n;for(var k=0;k<8;k++)c=c&1?0xEDB88320^(c>>>1):c>>>1;CRC[n]=c>>>0}}var x=0xFFFFFFFF;for(var i=0;i<b.length;i++)x=CRC[(x^b[i])&255]^(x>>>8);return (x^0xFFFFFFFF)>>>0}
function zip(files){var enc=new TextEncoder(),partes=[],central=[],off=0;
  function u16(v){return [v&255,(v>>>8)&255]}function u32(v){return [v&255,(v>>>8)&255,(v>>>16)&255,(v>>>24)&255]}
  Object.keys(files).forEach(function(nombre){var n=enc.encode(nombre),d=enc.encode(files[nombre]),c=crc32(d);
    var loc=[].concat(u32(0x04034b50),u16(20),u16(0x0800),u16(0),u16(0),u16(0x21),u32(c),u32(d.length),u32(d.length),u16(n.length),u16(0));
    partes.push(new Uint8Array(loc),n,d);
    central.push(new Uint8Array([].concat(u32(0x02014b50),u16(20),u16(20),u16(0x0800),u16(0),u16(0),u16(0x21),u32(c),u32(d.length),u32(d.length),u16(n.length),u16(0),u16(0),u16(0),u16(0),u32(0),u32(off))),n);
    off+=loc.length+n.length+d.length});
  var tam=central.reduce(function(s,a){return s+a.length},0),nf=Object.keys(files).length;
  return new Blob(partes.concat(central,[new Uint8Array([].concat(u32(0x06054b50),u16(0),u16(0),u16(nf),u16(nf),u32(tam),u32(off),u16(0)))]));
}
