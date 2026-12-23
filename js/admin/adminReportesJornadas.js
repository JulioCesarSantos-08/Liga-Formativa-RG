import {collection,getDocsFromServer} from "https://www.gstatic.com/firebasejs/12.2.1/firebase-firestore.js";
import {onAuthStateChanged} from "https://www.gstatic.com/firebasejs/12.2.1/firebase-auth.js";
import {db,auth} from "../firebase.js";
import {protegerPagina} from "../roles.js";
import {prepararCartel,crearPNG} from "./cartelJornadasAdmin.js";
import {ladoGanadorDefault} from "../resultadosDefault.js";
import {crearListadoPNG} from "./reportesJornadasImagen.js";
import {prepararFilas,filtrarPendientes,numeroJornada,categoriaJornada,nombreCategoria,nombreAmbito,ambito,fechaTexto,horaPartido,sedePartido,programacion,marcador} from "./reportesJornadasReglas.js";
const $=id=>document.getElementById(id);
let base=null,filas=[],pendientes=[],ocupado=false,urls=[],uid="",actualizado="";
const nodo=(tag,contenido,clase)=>{const e=document.createElement(tag);if(contenido!==undefined)e.textContent=contenido;if(clase)e.className=clase;return e;};
function estado(texto,error=false){$("estado").textContent=texto;$("estado").classList.toggle("error",error);}
function controles(){document.querySelectorAll("main button,main select,main input").forEach(e=>e.disabled=ocupado||!base);$("actualizar").disabled=ocupado||!uid;$("versus").disabled=ocupado||!base||!$("categoria").value;$("pngPendientes").disabled=ocupado||!pendientes.length;}
function opciones(select,items,valor){select.replaceChildren(...items.map(([v,n])=>{const o=nodo("option",n);o.value=v;return o;}));if(items.some(([v])=>v===valor))select.value=valor;}
function limpiarImagen(){urls.forEach(u=>URL.revokeObjectURL(u));urls=[];$("imagenes").replaceChildren();$("descargas").replaceChildren();}
function mostrarImagen(blobs,nombre){if(!base || !uid || auth.currentUser?.uid!==uid)throw Error("La sesión cambió. Inicia sesión otra vez.");limpiarImagen();blobs.forEach((blob,i)=>{const url=URL.createObjectURL(blob);urls.push(url);const a=nodo("a",blobs.length>1?`Descargar página ${i+1}`:"Descargar PNG");a.href=url;a.download=`${nombre}${blobs.length>1?"-"+(i+1):""}.png`;$("descargas").append(a);const img=nodo("img");img.src=url;img.alt=nombre+" · página "+(i+1);$("imagenes").append(img);});$("imagen").showModal();}
function invalidar(){pendientes=[];$("pendientes").replaceChildren();$("resumen").textContent="Selecciona el rango y pulsa Ver pendientes.";$("vistaJornada").replaceChildren();controles();}
function actualizarJornadas(){
    const alcance=$("ambito").value,cat=$("categoria").value;
    const numeros=[...new Set(filas.filter(r=>r.ambito===alcance&&(!cat||r.categoriaId===cat)).map(r=>r.numero).filter(Boolean))].sort((a,b)=>a-b);
    opciones($("jornada"),numeros.map(n=>[String(n),`Jornada ${n}`]),$("jornada").value);invalidar();
}
async function cargar(){
    if(ocupado)return;ocupado=true;controles();estado("Consultando datos actualizados…");
    const valores={ambito:$("ambito").value,categoria:$("categoria").value};
    try{
        const usuario=await protegerPagina(["admin"]);if(!usuario)throw Error("No se pudo verificar el acceso de administrador.");uid=usuario.uid;
        const nombres=["categorias","equipos","jornadas","partidos","cedulas"];
        const datos=await Promise.all(nombres.map(n=>getDocsFromServer(collection(db,n))));
        if(auth.currentUser?.uid!==uid)throw Error("La sesión cambió. Vuelve a iniciar sesión.");
        base=Object.fromEntries(nombres.map((n,i)=>[n,datos[i].docs.map(d=>({...d.data(),id:d.id}))]));filas=prepararFilas(base);
        const ambitos=new Map(filas.map(r=>[r.ambito,nombreAmbito(r.alcance)]));
        opciones($("ambito"),[...ambitos],valores.ambito);
        opciones($("categoria"),[["","Todas las categorías"],...base.categorias.map(c=>[c.id,nombreCategoria(c)]).sort((a,b)=>a[1].localeCompare(b[1],"es"))],valores.categoria);
        actualizado=new Intl.DateTimeFormat("es-MX",{timeZone:"America/Mexico_City",dateStyle:"short",timeStyle:"short"}).format(new Date());
        $("contenido").hidden=false;actualizarJornadas();
        const sinJornada=filas.filter(r=>!r.numero||!r.j).length;
        estado(`Datos actualizados: ${actualizado}. ${filas.length} partidos registrados.${sinJornada?` Atención: ${sinJornada} sin vínculo válido a una jornada; revisa Partidos.`:""} No se incluyen cruces que aún no están registrados.`);
    }catch(e){base=null;filas=[];pendientes=[];$("contenido").hidden=true;estado("No se pudieron cargar los datos. "+e.message,true);}finally{ocupado=false;controles();}
}
function seleccion(){return filas.filter(r=>r.ambito===$("ambito").value&&r.numero===Number($("jornada").value)&&(!$("categoria").value||r.categoriaId===$("categoria").value));}
function datosCartel(){
    const elegidos=seleccion();if(!elegidos.length)throw Error("No hay partidos registrados para esta selección.");
    const primera=elegidos[0];if(elegidos.some(r=>!r.j || !base.categorias.some(c=>c.id===r.categoriaId)))throw Error("Corrige la jornada del partido antes de generar su cartel.");
    const rondas=[...new Map(elegidos.filter(r=>r.j).map(r=>[r.j.id,r.j])).values()];
    return {categorias:base.categorias.filter(c=>!$("categoria").value||c.id===$("categoria").value),jornadas:rondas,categoriaId:primera.categoriaId,jornadaId:primera.j.id,numero:numeroJornada,nombreCategoria,nombreJornada:j=>`Jornada ${numeroJornada(j)}`,categoriaJornada,partidos:(id,cat)=>elegidos.filter(r=>r.j?.id===id&&r.categoriaId===cat).map(r=>r.p),equipo:(p,lado)=>{const r=elegidos.find(r=>r.p===p);return lado==="local"?r.local.nombre:r.visita.nombre;},fecha:fechaTexto,hora:horaPartido,sede:sedePartido,estado:p=>p.partidoDisputado===false||p.noSeJuega===true||["cancelado","cancelada"].includes(p.estado)?"cancelado":p.estado,marcador:p=>p.tipoResultado==="doble_default"||p.dobleDefault===true?"Doble default":(()=>{const lado=ladoGanadorDefault(p);return lado?"Default: ganó "+lado:marcador(p);})()};
}
function logoEquipo(e){const cont=nodo("div",undefined,"equipo");if(e.logo){const img=nodo("img");try{const u=new URL(e.logo,location.href);if(["https:","http:"].includes(u.protocol)){img.src=u.href;img.alt="";img.loading="lazy";img.onerror=()=>img.remove();cont.append(img);}}catch{}}cont.append(nodo("strong",e.nombre));return cont;}
function mostrarCruces(rs){const vista=$("vistaJornada");vista.replaceChildren();rs.forEach(r=>{const a=nodo("article",undefined,"partido");a.append(nodo("small",`Jornada ${r.numero} · ${r.categoria}`));const vs=nodo("div",undefined,"escudos");vs.append(logoEquipo(r.local),nodo("b","VS"),logoEquipo(r.visita));a.append(vs,nodo("p",programacion(r.p)));vista.append(a);});}
async function imagen(accion){if(ocupado||!base)return;ocupado=true;controles();estado("Preparando imagen…");try{await accion();estado(`Imagen preparada con datos de ${actualizado}.`);}catch(e){estado(e.message,true);}finally{ocupado=false;controles();}}
$("programacion").onclick=()=>imagen(async()=>{const m=prepararCartel(datosCartel(),true,false);if(!m)throw Error("No hay datos para crear la imagen.");mostrarImagen([await crearPNG(m,"imagenes/logo.png")],`programacion-j${$("jornada").value}`);});
$("resultados").onclick=()=>imagen(async()=>{const m=prepararCartel(datosCartel(),true,true);if(!m)throw Error("No hay datos para crear la imagen.");mostrarImagen([await crearPNG(m,"imagenes/logo.png")],`resultados-j${$("jornada").value}`);});
$("versus").onclick=()=>imagen(async()=>{if(!$("categoria").value)throw Error("Selecciona una categoría.");const rs=seleccion();if(!rs.length)throw Error("No hay partidos para esta selección.");mostrarCruces(rs);const {blobs}=await crearListadoPNG(rs,{titulo:`VERSUS · JORNADA ${$("jornada").value}`,subtitulo:rs[0].categoria,versus:true,consulta:actualizado});mostrarImagen(blobs,`versus-j${$("jornada").value}`);});
$("consultar").onclick=()=>{try{
    pendientes=filtrarPendientes(filas,{desde:Number($("desde").value),hasta:Number($("hasta").value),categoriaId:$("categoria").value,alcance:$("ambito").value});
    $("pendientes").replaceChildren();let grupo=null,anterior="";
    for(const r of pendientes){const key=`${r.numero}|${r.categoriaId}`;if(key!==anterior){grupo=nodo("section",undefined,"grupo");grupo.append(nodo("h3",`Jornada ${r.numero} · ${r.categoria}`));$("pendientes").append(grupo);anterior=key;}const art=nodo("article",undefined,"partido");art.append(nodo("strong",`${r.local.nombre} vs ${r.visita.nombre}`),nodo("span",r.pendiente.etiqueta,`etiqueta ${r.pendiente.tipo}`),nodo("p",programacion(r.p)));if(r.p.arbitroNombre)art.append(nodo("p","Árbitro: "+r.p.arbitroNombre));grupo.append(art);}
    $("resumen").textContent=pendientes.length?`${pendientes.length} partidos pendientes · Datos de ${actualizado}.`:"No hay partidos pendientes registrados en este rango y categoría.";
}catch(e){pendientes=[];$("pendientes").replaceChildren();$("resumen").textContent=e.message;}controles();};
$("pngPendientes").onclick=()=>imagen(async()=>{if(!pendientes.length)throw Error("Consulta primero los pendientes.");const {blobs}=await crearListadoPNG(pendientes,{titulo:"PARTIDOS PENDIENTES",consulta:actualizado,subtitulo:`Jornadas ${$("desde").value} a ${$("hasta").value} · ${$("categoria").selectedOptions[0].textContent}`});mostrarImagen(blobs,`pendientes-j${$("desde").value}-j${$("hasta").value}`);});
$("ambito").onchange=actualizarJornadas;$("categoria").onchange=actualizarJornadas;$("jornada").onchange=()=>$("vistaJornada").replaceChildren();$("desde").oninput=invalidar;$("hasta").oninput=invalidar;$("actualizar").onclick=cargar;$("cerrar").onclick=()=>$("imagen").close();$("imagen").addEventListener("close",limpiarImagen);
const usuario=await protegerPagina(["admin"]);
if(usuario){uid=usuario.uid;onAuthStateChanged(auth,u=>{if(u?.uid!==uid){base=null;filas=[];pendientes=[];$("contenido").hidden=true;$("imagen").close();limpiarImagen();uid="";estado("La sesión cambió. Recarga e inicia sesión.",true);controles();}});await cargar();}
