import {crearVersusCompacto} from "./versusCartelCompacto.js";
import {programacion} from "./reportesJornadasReglas.js";
const verde="#0a4534",crema="#fff7e5",oro="#c99426";
function cargarLogo(url) {
    return new Promise(resolve=>{
        if (!url) return resolve(null);
        const img=new Image();img.crossOrigin="anonymous";
        const timer=setTimeout(()=>resolve(null),6000);
        img.onload=()=>{clearTimeout(timer);resolve(img);};
        img.onerror=()=>{clearTimeout(timer);resolve(null);};
        try {const u=new URL(url,location.href);if(!["https:","http:"].includes(u.protocol)){clearTimeout(timer);resolve(null);return;}img.src=u.href;}catch{clearTimeout(timer);resolve(null);}
    });
}
export async function crearListadoPNG(filas,{titulo,subtitulo,versus=false,consulta=""}) {
    if(versus)return crearVersusCompacto(filas,{titulo,subtitulo,consulta});
    const canvas=document.createElement("canvas"),ctx=canvas.getContext("2d");
    if(!ctx)throw Error("No se puede crear la imagen en este navegador.");
    const W=1080,verde="#073f34",oro="#c99b40",crema="#f5efdf",tinta="#173e35";
    const font=(n,b=400)=>ctx.font=`${b} ${n}px Arial`;
    function wrap(text,w,n=24,b=700){font(n,b);const out=[];let row="";for(const word of String(text||"").split(/\s+/)){if(ctx.measureText(row+(row?" ":"")+word).width<=w){row+=(row?" ":"")+word;continue;}if(row)out.push(row);row="";for(const c of word){if(ctx.measureText(row+c).width>w){out.push(row);row="";}row+=c;}}if(row)out.push(row);return out;}
    const logos=new Map(),urls=[...new Set(["imagenes/logo.png",...(versus?filas.flatMap(r=>[r.local.logo,r.visita.logo]):[])].filter(Boolean))];
    await Promise.all(urls.map(async u=>logos.set(u,await cargarLogo(u))));
    const faltantes=versus&&filas.some(r=>!logos.get(r.local.logo)||!logos.get(r.visita.logo));
    const bloques=filas.map((r,i)=>{const names=versus?[wrap(r.local.nombre,350,28),wrap(r.visita.nombre,350,28)]:[wrap(`${r.local.nombre}  vs  ${r.visita.nombre}`,820,25)];const detail=wrap(programacion(r.p),880,22,400),status=versus?[]:wrap(r.pendiente.etiqueta,830,21);const group=wrap(`JORNADA ${r.numero}  /  ${r.categoria}`,860,20);return {r,i,names,detail,status,group,h:versus?332+Math.max(...names.map(n=>n.length))*34+detail.length*29+group.length*24:110+names[0].length*32+detail.length*29+status.length*27+group.length*24};});
    const pages=[[]];let used=0;for(const b of bloques){if(used+b.h>2250&&pages.at(-1).length){pages.push([]);used=0;}pages.at(-1).push(b);used+=b.h;}
    const sub=wrap(subtitulo,790,24,400),head=262+sub.length*30,blobs=[];
    function box(x,y,w,h,fill,stroke=null,r=16){ctx.beginPath();ctx.roundRect(x,y,w,h,r);ctx.fillStyle=fill;ctx.fill();if(stroke){ctx.strokeStyle=stroke;ctx.lineWidth=1.5;ctx.stroke();}}
    function text(s,x,y,n=24,color=tinta,b=400,align="left"){font(n,b);ctx.fillStyle=color;ctx.textAlign=align;ctx.textBaseline="top";ctx.fillText(s,x,y);}
    function lines(ls,x,y,n,color,b=400,align="left",step=n+7){ls.forEach((s,i)=>text(s,x,y+i*step,n,color,b,align));}
    function badge(e,x,y,size){box(x-size/2-10,y-10,size+20,size+20,"#fffdf5","#d9c48c",24);const im=logos.get(e.logo);if(im){const z=Math.min(size/im.naturalWidth,size/im.naturalHeight);ctx.drawImage(im,x-im.naturalWidth*z/2,y+(size-im.naturalHeight*z)/2,im.naturalWidth*z,im.naturalHeight*z);}else{text(e.nombre.split(/\s+/).slice(0,2).map(s=>s[0]).join(""),x,y+size/2-22,44,verde,700,"center");}}
    const palette={sin:["#a34e20","#fff0df"],parcial:["#996716","#fbf0d4"],programado:["#176553","#e4efe8"],cedula:["#a44232","#fae9e3"],revision:["#a44232","#fae9e3"]};
    for(let pi=0;pi<pages.length;pi++){
        const H=head+pages[pi].reduce((a,b)=>a+b.h,0)+120;canvas.width=W;canvas.height=H;
        ctx.fillStyle=crema;ctx.fillRect(0,0,W,H);ctx.fillStyle=verde;ctx.fillRect(0,0,W,head-28);
        ctx.strokeStyle="#ffffff12";ctx.lineWidth=2;for(let x=-H;x<W;x+=90){ctx.beginPath();ctx.moveTo(x,0);ctx.lineTo(x+H,H);ctx.stroke();}
        ctx.fillStyle=oro;ctx.fillRect(40,35,64,5);text("LIGA MUNICIPAL DE FÚTBOL",40,58,20,"#e9d5a2",700);text("RÍO GRANDE",40,90,42,"#fff8e7",700);
        text(versus?"ROL DE JUEGO":"CONTROL DE JORNADAS",40,151,16,"#d8c394",700);
        const title=wrap(titulo,820,36);lines(title,40,179,36,"#fff8e7",700);lines(sub,40,224,24,"#e5eadd",400,"left",30);
        const logo=logos.get("imagenes/logo.png");if(logo){const z=Math.min(115/logo.naturalWidth,115/logo.naturalHeight);ctx.drawImage(logo,900+(115-logo.naturalWidth*z)/2,48,logo.naturalWidth*z,logo.naturalHeight*z);}
        let y=head;
        for(const b of pages[pi]){const {r}=b;const bh=b.h-18;box(32,y+5,1016,bh,"#e4dcc7",null,22);box(32,y,1016,bh,"#fffaf0","#d7c79f",22);
            if(versus){box(48,y+16,984,36+b.group.length*24,verde,null,12);lines(b.group,70,y+31,20,"#f2dfb2",700,"left",24);let top=y+72+b.group.length*24;
                badge(r.local,285,top,126);badge(r.visita,795,top,126);
                text("LOCAL",285,top+150,15,"#75745d",700,"center");text("VISITANTE",795,top+150,15,"#75745d",700,"center");
                box(493,top+36,94,64,verde,null,18);text("VS",540,top+48,34,"#e6c878",700,"center");
                lines(b.names[0],285,top+179,28,verde,700,"center",34);lines(b.names[1],795,top+179,28,verde,700,"center",34);
                const dy=top+193+Math.max(...b.names.map(n=>n.length))*34;box(52,dy,976,24+b.detail.length*29,"#eee8d6",null,10);lines(b.detail,540,dy+12,22,tinta,400,"center",29);
            }else{const [color,bg]=palette[r.pendiente.tipo]||palette.parcial;box(32,y,7,bh,color,null,3);text(String(b.i+1).padStart(2,"0"),63,y+24,27,oro,700);lines(b.group,120,y+24,20,"#61756a",700,"left",24);let yy=y+34+b.group.length*24;lines(b.names[0],120,yy,25,verde,700,"left",32);yy+=b.names[0].length*32+12;box(110,yy,894,b.status.length*27+18,bg,null,9);lines(b.status,124,yy+9,21,color,700,"left",27);yy+=b.status.length*27+29;lines(b.detail,120,yy,22,"#506459",400,"left",29);}
            y+=b.h;
        }
        ctx.fillStyle=oro;ctx.fillRect(40,H-86,1000,2);text(`RÍO GRANDE · ${filas.length} PARTIDOS`,40,H-65,18,verde,700);text(`${pi+1} / ${pages.length}`,1038,H-65,18,verde,700,"right");
        text(`Consulta: ${consulta||new Date().toLocaleDateString("es-MX")}${faltantes?" · Escudos no disponibles: iniciales":""}`,40,H-36,15,"#627264");
        blobs.push(await new Promise((resolve,reject)=>canvas.toBlob(b=>b?resolve(b):reject(Error("No se pudo crear la imagen.")),"image/png")));
    }
    return {blobs,faltantes};
}
