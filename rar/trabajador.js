// Lee el RAR por trozos, sin cargarlo entero en memoria. Usa node-unrar-js 2.0.2 (MIT) y el código UnRAR de RARLAB, solo para abrir.
import fabrica from './unrar.js';
import {Extractor} from './Extractor.js';
const UTIL=/\.(txt|md|mp4|mov|m4v|webm|png|jpe?g|webp|heic|heif)$/i,limpia=n=>n.replace(/\\/g,'/');
const sirve=h=>!h.flags.directory&&UTIL.test(h.name)&&!limpia(h.name).split('/').some(p=>p.startsWith('.')||p==='__MACOSX');
class PorTrozos extends Extractor{
 constructor(u,f){super(u);this.f=f;this._filePath='a.rar';this.fds={};this.n=1;this.lector=new FileReaderSync();this.a=0;this.b=new Uint8Array(0);this.sal=null}
 open(n){if(n!==this._filePath)return 0;this.fds[this.n]={p:0};return this.n++}
 create(){this.sal={partes:[],junto:[],j:0,p:0};this.fds[this.n]=this.sal;return this.n++}
 closeFile(fd){delete this.fds[fd]}
 read(fd,buf,size){const x=this.fds[fd];if(!x||x.partes)return -1;const n=Math.min(size,this.f.size-x.p);if(n<=0)return 0;
  if(x.p<this.a||x.p+n>this.a+this.b.length){this.a=x.p;this.b=new Uint8Array(this.lector.readAsArrayBuffer(this.f.slice(x.p,x.p+Math.max(n,4194304))))}
  this.unrar.HEAPU8.set(this.b.subarray(x.p-this.a,x.p-this.a+n),buf);x.p+=n;return n}
 write(fd,buf,size){const x=this.fds[fd];if(!x?.partes)return false;x.junto.push(this.unrar.HEAPU8.slice(buf,buf+size));x.j+=size;x.p+=size;if(x.j>8e6){x.partes.push(new Blob(x.junto));x.junto=[];x.j=0}return true}
 tell(fd){return this.fds[fd]?this.fds[fd].p:-1}
 seek(fd,pos,m){const x=this.fds[fd];if(!x)return false;const p=m==='SET'?pos:m==='CUR'?x.p+pos:(x.partes?x.p:this.f.size)+pos;if(p<0||(x.partes&&p!==x.p))return false;x.p=p;return true}
}
const DICE={ERAR_MISSING_PASSWORD:'Tiene contraseña. Hazlo sin contraseña.',ERAR_BAD_PASSWORD:'Tiene contraseña. Hazlo sin contraseña.',ERAR_NO_MEMORY:'Es demasiado grande para este aparato. Usa un ZIP.',ERAR_UNKNOWN_FORMAT:'Es un tipo de RAR que no puedo abrir. Usa un ZIP.'};
onmessage=async({data:f})=>{try{
 const u=await fabrica({locateFile:n=>new URL(n,import.meta.url).href}),x=new PorTrozos(u,f);u.extractor=x;
 const l=x.getFileList();if(l.arcHeader.flags.volume)throw{texto:'Está partido en varias partes. Hazlo en un solo archivo.'};
 const h=[...l.fileHeaders].filter(sirve);if(h.some(y=>y.flags.encrypted))throw{reason:'ERAR_MISSING_PASSWORD'};
 if(h.length)for(const y of x.extract({files:h.map(z=>z.name)}).files){const s=x.sal;x.sal=null;const b=new Blob([...s.partes,...s.junto]);if(b.size!==y.fileHeader.unpSize)throw{reason:'ERAR_BAD_DATA'};postMessage({archivo:b,ruta:limpia(y.fileHeader.name),total:h.length})}
 postMessage({listo:true});
}catch(e){console.warn(e);postMessage({error:e?.texto||DICE[e?.reason]||(e?.reason?'Está incompleto o dañado. Descárgalo otra vez.':'No pude abrir este RAR en este aparato. Prueba con un ZIP.')})}};
