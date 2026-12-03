import {collection,doc,query,where,onSnapshot} from "https://www.gstatic.com/firebasejs/12.2.1/firebase-firestore.js";
import {auth,db} from "../firebase.js";
import {obtenerUsuarioActual} from "../roles.js";
import {usuarioTieneRol} from "../permisosUsuario.js";
import {pendientePenales,accesoGeneralPenales,arbitroCedula} from "../penalesPermisos.js";
import {abrirCorreccionPenales} from "../admin/penalesCedula.js";

const usuario = await obtenerUsuarioActual();
if (usuario?.uid) iniciar(usuario.uid);
function iniciar(uid) {
    const enlace=document.createElement("link");enlace.rel="stylesheet";
    enlace.href=new URL("../../css/pendientesPenales.css",import.meta.url).href;document.head.append(enlace);
    const panel=document.createElement("section");panel.className="pp-panel";panel.setAttribute("aria-label","Empates con penales pendientes");
    const bienvenida=document.querySelector(".bienvenida");
    if(bienvenida) bienvenida.after(panel);else (document.querySelector("main") || document.body).prepend(panel);
    let cuenta=null,config=null,clave="",general=false,generacion=0,cancelaciones=[];
    const controles=new Map(),fuentes=new Map(),partidos=new Map(),cedulas=new Map(),individuales=new Map();
    const elemento=(tag,texto)=>{const n=document.createElement(tag);n.textContent=texto;return n;};
    function pintar() {
        panel.replaceChildren();
        panel.append(elemento("h2","Empates con penales pendientes"));
        const estados=[...controles.values(),...fuentes.values(),...[...individuales.values()].map(x=>x.estado)];
        const verificando=!clave || estados.some(e=>!e.listo || e.cache || e.error);
        if(auth.currentUser?.uid!==uid || cuenta?.activo===false || (cuenta && cuenta.rol!=="admin" && !usuarioTieneRol(cuenta,"arbitro"))) {
            panel.append(elemento("p","Tu cuenta no tiene acceso a estas correcciones."));return;
        }
        panel.append(elemento("p",general?"Todas las categorías y todos los árbitros. Solo aparecen partidos empatados. Completar los penales conserva el marcador del partido.":"Completa los penales de tus cédulas con marcador empatado. El marcador del partido ya registrado se conserva."));
        const lista=[...cedulas].flatMap(([id,c])=>{
            const p=partidos.get(id);
            return p && (general || arbitroCedula(p,c)===uid) && pendientePenales(p,c) ? [{p:{...p,id},c}]:[];
        }).sort((a,b)=>String(a.p.fecha || "").localeCompare(String(b.p.fecha || "")) || a.p.id.localeCompare(b.p.id));
        const estado=elemento("p",verificando?"Verificando pendientes con el servidor… Si no termina, revisa tu conexión o los permisos de lectura.":`${lista.length} empate(s) con penales pendientes.`);
        estado.setAttribute("role","status");panel.append(estado);
        if(!lista.length && !verificando) panel.append(elemento("p","No tienes series de penales pendientes de completar."));
        for(const {p,c} of lista) {
            const tarjeta=elemento("article","");tarjeta.className="pp-tarjeta";
            tarjeta.append(elemento("strong",`${p.localNombre || c.localNombre || "Local"} vs ${p.visitanteNombre || c.visitanteNombre || "Visitante"}`));
            tarjeta.append(elemento("p",[p.categoriaNombre || c.categoriaNombre,p.jornadaNombre || c.jornadaNombre,p.fecha,p.hora,p.campo].filter(Boolean).join(" · ")));
            tarjeta.append(elemento("p",`Marcador: ${c.golesLocal ?? "—"} – ${c.golesVisitante ?? "—"} · Árbitro: ${c.arbitroNombre || p.arbitroNombre || "Sin nombre registrado"}`));
            const boton=elemento("button","Completar penales pendientes");boton.type="button";boton.disabled=verificando;
            boton.onclick=()=>abrirCorreccionPenales(p,c,()=>{estado.textContent="Penales guardados. Actualizando pendientes…";});
            tarjeta.append(boton);panel.append(tarjeta);
        }
    }
    function estadoSnapshot(s){return {listo:true,cache:s.metadata.fromCache,error:false};}
    function limpiar(){generacion++;for(const fn of cancelaciones)fn();cancelaciones=[];for(const r of individuales.values())r.parar();individuales.clear();fuentes.clear();partidos.clear();cedulas.clear();}
    function configurar() {
        if(!cuenta || !config){pintar();return;}
        const permitido=cuenta.activo!==false && (cuenta.rol==="admin" || usuarioTieneRol(cuenta,"arbitro"));
        general=accesoGeneralPenales(cuenta,uid,config);
        const nueva=permitido?`${uid}:${general}`:"denegado";
        if(nueva===clave){pintar();return;}
        limpiar();clave=nueva;
        if(!permitido){pintar();return;}
        const turno=generacion;
        function observarLista(tipo,referencia,mapa,despues) {
            fuentes.set(tipo,{listo:false});
            cancelaciones.push(onSnapshot(referencia,{includeMetadataChanges:true},s=>{
                if(turno!==generacion)return;
                mapa.clear();for(const d of s.docs)mapa.set(d.id,{...d.data(),id:d.id});
                fuentes.set(tipo,estadoSnapshot(s));despues?.();pintar();
            },()=>{if(turno!==generacion)return;fuentes.set(tipo,{listo:true,error:true});pintar();}));
        }
        if(general) {
            observarLista("partidos",collection(db,"partidos"),partidos);
            observarLista("cedulas",collection(db,"cedulas"),cedulas);
        } else {
            observarLista("cedulas",query(collection(db,"cedulas"),where("arbitroId","==",uid)),cedulas,()=>{
                for(const [id,r] of individuales)if(!cedulas.has(id)){r.parar();individuales.delete(id);partidos.delete(id);}
                for(const id of cedulas.keys())if(!individuales.has(id)) {
                    const r={estado:{listo:false},parar:()=>{}};individuales.set(id,r);
                    r.parar=onSnapshot(doc(db,"partidos",id),{includeMetadataChanges:true},s=>{
                        if(turno!==generacion || !individuales.has(id))return;
                        r.estado=estadoSnapshot(s);
                        if(s.exists())partidos.set(id,{...s.data(),id});else {partidos.delete(id);r.estado.error=true;}
                        pintar();
                    },()=>{if(turno!==generacion)return;r.estado={listo:true,error:true};pintar();});
                }
            });
        }
        pintar();
    }
    const pararControles=[];
    for(const [tipo,referencia] of [["cuenta",doc(db,"usuarios",uid)],["config",doc(db,"configuracionLiga","general")]]) {
        controles.set(tipo,{listo:false});
        pararControles.push(onSnapshot(referencia,{includeMetadataChanges:true},s=>{
            controles.set(tipo,estadoSnapshot(s));
            if(tipo==="cuenta")cuenta=s.exists()?s.data():{activo:false};else config=s.exists()?s.data():{};
            configurar();
        },()=>{controles.set(tipo,{listo:true,error:true});limpiar();clave="";pintar();}));
    }
    window.addEventListener("pagehide",e=>{if(!e.persisted){limpiar();for(const fn of pararControles)fn();}});
    pintar();
}
