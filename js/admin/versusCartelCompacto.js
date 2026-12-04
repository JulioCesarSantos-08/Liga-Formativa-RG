import {programacion} from "./reportesJornadasReglas.js";
export async function crearVersusCompacto(filas,{titulo,subtitulo,consulta=""}){
 const c=document.createElement("canvas"),g=c.getContext("2d");
 if(!g)throw Error("No se puede crear la imagen en este navegador.");
 const W=1200,verde="#083e34",oro="#d8b66a",crema="#faf3df";
 const font=(n,b=700)=>g.font=`${b} ${n}px Arial`;
 function wrap(s,w,n,b=700){font(n,b);let line="",out=[];for(const word of String(s||"").split(/\s+/)){if(g.measureText(line+(line?" ":"")+word).width<=w){line+=(line?" ":"")+word;continue;}if(line)out.push(line);line="";for(const a of word){if(g.measureText(line+a).width>w){out.push(line);line="";}line+=a;}}if(line)out.push(line);return out;}
 const cache=new Map();
 async function load(url){return new Promise(resolve=>{if(!url)return resolve(null);const im=new Image();im.crossOrigin="anonymous";const timer=setTimeout(()=>resolve(null),6000);im.onload=()=>{clearTimeout(timer);resolve(im);};im.onerror=()=>{clearTimeout(timer);resolve(null);};try{const u=new URL(url,location.href);if(!["http:","https:"].includes(u.protocol)){clearTimeout(timer);return resolve(null);}im.src=u.href;}catch{clearTimeout(timer);resolve(null);}});}
 await Promise.all([...new Set(["imagenes/logo.png",...filas.flatMap(r=>[r.local.logo,r.visita.logo])].filter(Boolean))].map(async u=>cache.set(u,await load(u))));
 const rows=filas.map(r=>{const left=wrap(r.local.nombre,290,27),right=wrap(r.visita.nombre,290,27),detail=wrap(programacion(r.p),1030,22,400);return {r,left,right,detail,h:Math.max(116,Math.max(left.length,right.length)*33+36)+detail.length*29+44};});
 const subtitle=wrap(subtitulo,900,30),head=280+subtitle.length*35,H=head+rows.reduce((s,r)=>s+r.h+12,0)+92;
 c.width=W;c.height=H;
 function text(s,x,y,n=24,color=crema,b=700,align="left"){font(n,b);g.fillStyle=color;g.textAlign=align;g.textBaseline="top";g.fillText(s,x,y);}
 function lines(ls,x,y,n,color,b=700,align="left",step=33){ls.forEach((s,i)=>text(s,x,y+i*step,n,color,b,align));}
 function box(x,y,w,h,color,r=0){g.fillStyle=color;g.beginPath();g.roundRect(x,y,w,h,r);g.fill();}
 const grad=g.createLinearGradient(0,0,W,H);grad.addColorStop(0,"#0c5546");grad.addColorStop(1,"#041e1a");g.fillStyle=grad;g.fillRect(0,0,W,H);
 g.strokeStyle="#d8b66a14";g.lineWidth=1;for(let x=-H;x<W;x+=85){g.beginPath();g.moveTo(x,0);g.lineTo(x+H,H);g.stroke();}
 g.strokeStyle=oro;g.lineWidth=2;g.strokeRect(15,15,W-30,H-30);
 box(40,42,6,113,oro);text("LIGA MUNICIPAL DE FÚTBOL",65,44,23,oro);text("RÍO GRANDE",61,80,61,crema);text("INFANTIL Y JUVENIL FORMATIVA",65,151,18,"#c5d8c8",400);
 const liga=cache.get("imagenes/logo.png");if(liga){const z=Math.min(145/liga.naturalWidth,145/liga.naturalHeight);g.drawImage(liga,1000+(145-liga.naturalWidth*z)/2,38,liga.naturalWidth*z,liga.naturalHeight*z);}
 box(40,195,1120,59,oro,5);text(titulo.replace(/^VERSUS\s*[·•-]?\s*/i,""),65,207,35,"#092f28");text("ROL DE JUEGO",1128,217,19,"#092f28",700,"right");lines(subtitle,43,270,30,crema,700,"left",35);
 function shield(e,x,y){box(x-51,y-51,102,102,"#fffdf6",13);const im=cache.get(e.logo);if(im){const z=Math.min(90/im.naturalWidth,90/im.naturalHeight);g.drawImage(im,x-im.naturalWidth*z/2,y-im.naturalHeight*z/2,im.naturalWidth*z,im.naturalHeight*z);}else{text(e.nombre.split(/\s+/).slice(0,2).map(w=>w[0]).join(""),x,y-18,32,verde,700,"center");}}
 let y=head;
 rows.forEach((b,i)=>{const main=b.h-44-b.detail.length*29;box(40,y,1120,b.h,crema,12);box(40,y,5,b.h,oro,2);const middle=y+main/2;
 shield(b.r.local,117,middle);shield(b.r.visita,1083,middle);
 text("LOCAL",190,y+13,13,"#7c785e");text("VISITANTE",1010,y+13,13,"#7c785e",700,"right");
 lines(b.left,190,middle-b.left.length*33/2+8,27,verde);lines(b.right,1010,middle-b.right.length*33/2+8,27,verde,700,"right");
 g.save();g.translate(600,middle);g.rotate(Math.PI/4);box(-27,-27,54,54,verde,5);g.restore();text("VS",600,middle-14,25,oro,700,"center");
 box(58,y+main+6,1084,b.detail.length*29+24,"#e9dfc3",6);lines(b.detail,600,y+main+18,22,verde,400,"center",29);y+=b.h+12;
 });
 text(`${filas.length} ENCUENTROS · LOCAL A LA IZQUIERDA`,43,H-66,17,oro);text("PROGRAMACIÓN SUJETA A CAMBIOS",1158,H-66,17,oro,700,"right");
 const faltantes=filas.some(r=>!cache.get(r.local.logo)||!cache.get(r.visita.logo));text(`Consulta: ${consulta}${faltantes?" · Escudos no disponibles: iniciales":""}`,43,H-37,14,"#c5d8c8",400);
 const blob=await new Promise((res,rej)=>c.toBlob(b=>b?res(b):rej(Error("No se pudo crear el cartel completo.")),"image/png"));return {blobs:[blob],faltantes};
}
