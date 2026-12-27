// Abre ZIP y RAR en el propio aparato y devuelve sus archivos, como si vinieran de una carpeta. Nada sale del aparato.
const esPaquete=f=>/\.(zip|rar)$/i.test(f.name);
const UTIL=/\.(txt|md|mp4|mov|m4v|webm|png|jpe?g|webp|heic|heif)$/i;
const TIPO={txt:'text/plain',md:'text/plain',mp4:'video/mp4',mov:'video/quicktime',m4v:'video/x-m4v',webm:'video/webm',png:'image/png',jpg:'image/jpeg',jpeg:'image/jpeg',webp:'image/webp',heic:'image/heic',heif:'image/heif'};
const sirve=n=>UTIL.test(n)&&!n.split('/').some(p=>p.startsWith('.')||p==='__MACOSX');
function comoArchivo(paquete,ruta,partes){
 const nombre=ruta.split('/').pop(),f=new File(partes,nombre,{type:TIPO[nombre.split('.').pop().toLowerCase()]||''});
 Object.defineProperty(f,'webkitRelativePath',{value:paquete.name.replace(/\.(zip|rar)$/i,'')+'/'+ruta});return f;
}
async function firma(f){const b=new Uint8Array(await f.slice(0,8).arrayBuffer());if(b[0]===0x50&&b[1]===0x4b)return'zip';if(String.fromCharCode(...b.slice(0,4))==='Rar!')return'rar';return''}

const CRC=(()=>{const t=new Uint32Array(256);for(let i=0;i<256;i++){let c=i;for(let k=0;k<8;k++)c=c&1?c>>>1^0xedb88320:c>>>1;t[i]=c}return t})();
async function descomprime(trozo,tam,crc){
 const partes=[];let n=0,c=~0,junto=[],j=0;const r=trozo.stream().pipeThrough(new DecompressionStream('deflate-raw')).getReader();
 for(;;){const{done,value}=await r.read();if(done)break;n+=value.length;if(n>tam)throw Error('dañado');for(let i=0;i<value.length;i++)c=c>>>8^CRC[(c^value[i])&255];junto.push(value);j+=value.length;if(j>8e6){partes.push(new Blob(junto));junto=[];j=0}}
 partes.push(new Blob(junto));if(n!==tam||(~c>>>0)!==crc)throw Error('dañado');return partes;
}
async function abrirZip(f,avisa){
 const lee=async(a,b)=>new DataView(await f.slice(a,b).arrayBuffer());
 const ini=Math.max(0,f.size-65557),cola=await lee(ini,f.size);let e=-1;
 for(let i=cola.byteLength-22;i>=0;i--)if(cola.getUint32(i,true)===0x06054b50){e=i;break}
 if(e<0)throw Error('Está incompleto o dañado. Descárgalo otra vez.');
 const num=(v,p)=>Number(v.getBigUint64(p,true));
 let total=cola.getUint16(e+10,true),largo=cola.getUint32(e+12,true),pos=cola.getUint32(e+16,true);
 if(cola.getUint16(e+4,true)!==cola.getUint16(e+6,true)||(cola.getUint16(e+4,true)&&cola.getUint16(e+4,true)!==0xffff))throw Error('Está partido en varias partes. Hazlo en un solo archivo.');
 if((total===0xffff||largo===0xffffffff||pos===0xffffffff)&&e>=20&&cola.getUint32(e-20,true)===0x07064b50){const q=num(cola,e-12),z=await lee(q,q+56);if(z.byteLength<56||z.getUint32(0,true)!==0x06064b50)throw Error('Está incompleto o dañado. Descárgalo otra vez.');total=num(z,32);largo=num(z,40);pos=num(z,48)}
 const dir=await lee(pos,pos+largo),lista=[];if(dir.byteLength<largo)throw Error('Está incompleto o dañado. Descárgalo otra vez.');
 const txt=(b,utf)=>{if(utf)return new TextDecoder().decode(b);try{return new TextDecoder('utf-8',{fatal:true}).decode(b)}catch{return[...b].map(c=>c<128?String.fromCharCode(c):({130:'é',160:'á',161:'í',162:'ó',163:'ú',164:'ñ',165:'Ñ',129:'ü',144:'É',181:'Á',214:'Í',224:'Ó',233:'Ú'}[c]||'_')).join('')}};
 for(let p=0,i=0;i<total&&p+46<=dir.byteLength;i++){
  if(dir.getUint32(p,true)!==0x02014b50)throw Error('Está incompleto o dañado. Descárgalo otra vez.');
  const u16=o=>dir.getUint16(p+o,true),u32=o=>dir.getUint32(p+o,true),nl=u16(28),xl=u16(30),cl=u16(32);
  const x={marca:u16(8),metodo:u16(10),crc:u32(16),comp:u32(20),tam:u32(24),en:u32(42),ruta:txt(new Uint8Array(dir.buffer,p+46,nl),u16(8)&0x800).replace(/\\/g,'/')};
  for(let q=p+46+nl,fin=q+xl;q+4<=fin;){const id=dir.getUint16(q,true),l=dir.getUint16(q+2,true);if(id===1){let w=q+4;for(const k of['tam','comp','en'])if(x[k]===0xffffffff&&w+8<=fin){x[k]=num(dir,w);w+=8}}q+=4+l}
  if(sirve(x.ruta))lista.push(x);p+=46+nl+xl+cl;
 }
 const out=[];
 for(const[i,x]of lista.entries()){
  avisa(i+1,lista.length);if(x.marca&1)throw Error('Tiene contraseña. Hazlo sin contraseña.');
  const h=await lee(x.en,x.en+30);if(h.byteLength<30||h.getUint32(0,true)!==0x04034b50)throw Error('Está incompleto o dañado. Descárgalo otra vez.');
  const a=x.en+30+h.getUint16(26,true)+h.getUint16(28,true),trozo=f.slice(a,a+x.comp);if(trozo.size!==x.comp)throw Error('Está incompleto o dañado. Descárgalo otra vez.');
  if(x.metodo===0)out.push(comoArchivo(f,x.ruta,[trozo]));
  else if(x.metodo===8){if(!window.DecompressionStream)throw Error('Este navegador es antiguo y no puede abrirlo. Actualízalo.');let p;try{p=await descomprime(trozo,x.tam,x.crc)}catch(err){throw Error(err.name==='QuotaExceededError'?'No hay espacio en el aparato para abrirlo.':'«'+x.ruta.split('/').pop()+'» está dañado dentro del ZIP.')}out.push(comoArchivo(f,x.ruta,p))}
  else throw Error('Usa una compresión que no puedo abrir. Hazlo como ZIP normal.');
 }
 return out;
}
function abrirRar(f,avisa){return new Promise((ok,no)=>{
 const w=new Worker('rar/trabajador.js',{type:'module'}),out=[],fin=(fn,v)=>{w.terminate();fn(v)};
 w.onerror=e=>{e.preventDefault?.();fin(no,Error('No pude cargar el lector de RAR. Recarga la página, o usa un ZIP.'))};
 w.onmessage=({data:d})=>{if(d.archivo){out.push(comoArchivo(f,d.ruta,[d.archivo]));avisa(out.length,d.total)}else if(d.error)fin(no,Error(d.error));else if(d.listo)fin(ok,out)};
 w.postMessage(f)})}
async function abrirPaquete(f,avisa=()=>{}){
 const t=await firma(f);if(!t)throw Error('No es un ZIP ni un RAR válido, o está dañado.');
 const l=await(t==='zip'?abrirZip:abrirRar)(f,avisa);if(!l.length)throw Error('No tiene videos, portadas ni textos dentro.');return l;
}
