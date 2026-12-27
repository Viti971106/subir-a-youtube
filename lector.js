// Lee los txt de publicación (video largo, Shorts o un solo video) y devuelve una ficha por video.
function leerTextos(txt){
 const plano=s=>s.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toUpperCase().trim();
 const MES=['ENERO','FEBRERO','MARZO','ABRIL','MAYO','JUNIO','JULIO','AGOSTO','SEPTIEMBRE','OCTUBRE','NOVIEMBRE','DICIEMBRE'];
 const CLAVES=[[/^(OTROS|MAS) TITULOS|^TITULOS? ALTERNATIV|^(OTRAS )?OPCIONES DE TITULO/,'otros'],[/^TITULO$/,'title'],[/^(DESCRIPCION|TEXTO)$/,'desc'],[/^HASHTAGS?$/,'hash'],[/^(ETIQUETAS|TAGS|PALABRAS CLAVE)$/,'tags'],[/^COMENTARIO( FIJADO| PARA FIJAR)?$/,'comentario'],[/^(MINIATURA|PORTADA)$/,'portada'],[/^TIK ?TOK$/,'tiktok'],[/^INSTAGRAM$/,'instagram'],[/^FACEBOOK$/,'facebook'],[/^(FECHA|PUBLICAR|PROGRAMAR|CUANDO)$/,'fecha']];
 const lineas=String(txt).replace(/^\uFEFF/,'').replace(/\r\n?/g,'\n').split('\n').map(l=>l.replace(/^\s*#{1,6}\s+/,'').replace(/\*\*/g,'').replace(/\s+$/,''));
 const fichas=[];let f={nombre:'Video',c:{}},k='nada',fin=false;fichas.push(f);
 for(const l of lineas){
  if(/^\s*[=\-─_*]{4,}\s*$/.test(l)){if(k!=='desc')k='nada';continue}
  const p=plano(l),m=/^(VIDEO LARGO|SHORT \d+|VIDEO \d+)\b/.exec(p);
  if(m&&l.length<90){f={nombre:m[1][0]+m[1].slice(1).toLowerCase(),c:{}};fichas.push(f);k='nada';fin=false;continue}
  if(/^SHORTS( \(.*\))?$/.test(p)||/^ORDEN PARA PUBLICAR|^AL SUBIRLO/.test(p)){k='nada';fin=true;continue}
  if(fin)continue;
  const dos=l.indexOf(':'),cab=plano((dos>0?l.slice(0,dos):l).replace(/\(.*?\)/g,'')),h=CLAVES.find(([r])=>r.test(cab));
  if(h&&(dos>0||l.trim().length<60)){k=h[1];const v=dos>0?l.slice(dos+1).trim():'';if(k!=='nada')f.c[k]=v?[v]:[];continue}
  if(/^[^\n:]{1,60}\.(png|jpe?g|webp)$/i.test(l.trim())){f.c.portada=[l.trim()];continue}
  if(k!=='nada')(f.c[k]??=[]).push(l)
 }
 const todo=plano(txt);
 return fichas.filter(x=>x.c.title||x.c.desc).map(x=>{
  const c=x.c,av=[],j=n=>(c[n]||[]).join('\n').trim(),d=[],hs=j('hash').match(/#[\p{L}\p{N}_]+/gu)||[];
  for(const l of c.desc||[])if(/^\s*(#[\p{L}\p{N}_]+[\s,]*)+$/u.test(l))hs.push(...l.match(/#[\p{L}\p{N}_]+/gu));else d.push(l);
  const limpio=hs.map(h=>h.toLowerCase().replace(/ñ/g,'\0').normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/\0/g,'ñ')),hash=[...new Set(limpio)];
  if(hash.join()!==hs.join())av.push('Hashtags corregidos: minúscula, sin tildes y sin repetir.');
  const sin=(s,n)=>{if(/[<>]/.test(s)){av.push('Quité los signos < y > de '+n+'.');return s.replace(/[<>]/g,'')}return s};
  let title=sin((c.title||[]).map(s=>s.trim()).find(Boolean)||'','el título'),desc=sin(d.join('\n').replace(/\n{3,}/g,'\n\n').trim(),'la descripción');
  if(!title)av.push('Falta el título.');if(title.length>100)av.push('El título tiene '+title.length+' caracteres; el máximo es 100. Acórtalo.');
  const otros=listaTitulos((c.otros||[]).join('\n')).filter(t=>t!==title);
  if(!desc)av.push('Falta la descripción.');if(!hash.length)av.push('No encontré hashtags.');
  const vistos=new Set(),tags=[];let n=0,corte=false;for(const t of sin(j('tags'),'las etiquetas').split(/[,\n]/).map(s=>s.replace(/^[-•]\s*/,'').trim()).filter(Boolean)){const q=t.toLowerCase(),largo=t.length+(/\s/.test(t)?2:0)+1;if(vistos.has(q))continue;if(n+largo>500){corte=true;continue}vistos.add(q);n+=largo;tags.push(t)}
  if(corte)av.push('Quité etiquetas porque pasaban de 500 caracteres.');
  let when='';const s=plano(j('fecha'));if(s){let a,M,D,z=/\b(\d{4})-(\d{1,2})-(\d{1,2})/.exec(s);if(z)[,a,M,D]=z.map(Number);else if(z=/\b(\d{1,2})\/(\d{1,2})\/(\d{4})/.exec(s))[,D,M,a]=z.map(Number);else if((z=/\b(\d{1,2}) DE ([A-Z]+)(?: (?:DE|DEL) (\d{4}))?/.exec(s))&&MES.includes(z[2])){D=+z[1];M=MES.indexOf(z[2])+1;const h=new Date();a=+z[3]||h.getFullYear();if(!z[3]&&new Date(a,M-1,D+1)<h)a++}
   const t=/\b(\d{1,2}):(\d{2})\s*(A|P)?/.exec(s)||/\b(\d{1,2})()\s*(A|P)\.?\s?M/.exec(s);if(a&&t){let H=+t[1];if(t[3]==='P'&&H<12)H+=12;if(t[3]==='A'&&H===12)H=0;const q=x=>String(x).padStart(2,'0');when=a+'-'+q(M)+'-'+q(D)+'T'+q(H)+':'+(t[2]||'00')}else av.push('No entendí la fecha «'+j('fecha')+'». Elígela abajo.')}
  const ia=/IA\b[^\n]*MARCA QUE SI/.test(todo),kids=/NO ES CONTENIDO PARA NINOS/.test(todo);
  if(ia)av.push('Tu texto dice que marques Sí en contenido con IA. Revísalo.');
  return{nombre:x.nombre,title,otros,desc,hash:hash.join(' '),tags:tags.join(', '),when,syn:ia?'si':'',kids:kids?'no':'',portada:j('portada'),comentario:j('comentario'),tiktok:j('tiktok'),instagram:j('instagram'),facebook:j('facebook'),avisos:av}})
}
// Una opción de título por línea, sin viñetas, números ni comillas.
function listaTitulos(s){return[...new Set(s.split('\n').map(l=>l.replace(/[<>]/g,'').replace(/^\s*(?:[-•*–—]\s*|\d{1,2}\s?[.)]\s+|[A-Z]\)\s+)/,'').trim().replace(/^[«"“](.*)[»"”]$/,'$1').trim()).filter(Boolean))]}
// Une cada ficha con su video y su portada por el nombre del archivo. Si hay duda, lo deja vacío y avisa.
function emparejar(fichas,videos,fotos){
 const n=s=>s.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[_\-.\s]+/g,' ').trim(),base=f=>n(f.name.replace(/\.[^.]+$/,'')),num=(f,i)=>new RegExp('^(video |parte )?0*'+i+'( |$)').test(base(f)),av=[];
 const uno=(l,quien,que)=>{if(l.length>1)av.push('Hay varios archivos para '+que+' de «'+quien+'». Elige el correcto.');return l.length===1?l[0]:null};
 const sh=/\bshorts?\b/,r=fichas.map(x=>{
  const m=/^Short (\d+)/i.exec(x.nombre),solo=fichas.length===1;let v,c;
  if(m){const s=f=>new RegExp('\\bshorts? ?0*'+m[1]+'(\\D|$)').test(base(f));v=videos.filter(s);if(!v.length&&!videos.some(f=>sh.test(base(f))))v=videos.filter(f=>!/largo/.test(base(f))&&num(f,m[1]));c=fotos.filter(f=>s(f)||new RegExp('\\b(portada|cover|miniatura) ?0*'+m[1]+'(\\D|$)').test(base(f)));if(solo&&!v.length)v=videos;if(solo&&!c.length)c=fotos}
  else if(solo){v=videos;c=fotos.filter(f=>/portada|cover/.test(base(f)));if(!c.length)c=fotos}
  else{const k=/^Video (\d+)/i.exec(x.nombre);v=k?videos.filter(f=>num(f,k[1])):videos.filter(f=>/largo/.test(base(f)));if(!k&&!v.length)v=videos.filter(f=>!sh.test(base(f)));c=fotos.filter(f=>k?num(f,k[1]):/miniatura|thumbnail|largo/.test(base(f)))}
  const d=x.portada?fotos.filter(f=>n(f.name)===n(x.portada)):[];
  return{v:uno(v,x.nombre,'el video'),c:uno(d.length?d:c,x.nombre,'la portada')}});
 for(const k of['v','c'])for(const a of r)if(a[k]&&r.filter(b=>b[k]===a[k]).length>1){const f=a[k];av.push('«'+f.name+'» servía para varios videos. Elígelo tú.');for(const b of r)if(b[k]===f)b[k]=null}
 return{pares:r,avisos:av}
}
if(typeof module!=='undefined')module.exports={leerTextos,emparejar,listaTitulos};
