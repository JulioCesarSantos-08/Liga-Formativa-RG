import {puedeCorregirPenales} from "../penalesPermisos.js";
import {collection,doc,runTransaction,serverTimestamp} from "https://www.gstatic.com/firebasejs/12.2.1/firebase-firestore.js";
import {auth,db} from "../firebase.js";
import {validarPenales,repartoPuntos,requierePenales} from "../puntosPartido.js";
import {esCedulaOficial,revisionCedula} from "../cedulasRevisionReglas.js";

export async function corregirPenales(partidoId,revision,penalesLocal,penalesVisitante,motivo) {
    const uid = auth.currentUser?.uid;
    if (!uid) throw new Error("Inicia sesión para corregir los penales.");
    motivo = String(motivo || "").trim();
    if (motivo.length < 8 || motivo.length > 1000) throw new Error("Escribe el motivo de la corrección (8 a 1000 caracteres).");
    const valores = {huboPenales:true,penalesLocal,penalesVisitante};
    validarPenales({...valores,golesLocal:0,golesVisitante:0});
    const pr = doc(db,"partidos",partidoId), cr = doc(db,"cedulas",partidoId), control = doc(db,"controlCedulas","general");
    const archivo = doc(collection(db,"historialCedulas")), auditoria = doc(collection(db,"auditoria"));
    return runTransaction(db,async tx => {
        const [u,p,c,g,config] = await Promise.all([tx.get(doc(db,"usuarios",uid)),tx.get(pr),tx.get(cr),tx.get(control),tx.get(doc(db,"configuracionLiga","general"))]);
        if (auth.currentUser?.uid !== uid || !u.exists() || u.data().activo === false) throw new Error("La sesión ya no está disponible.");
        if (!p.exists() || !c.exists()) throw new Error("No se encontró el partido o su cédula.");
        const partido = p.data(), cedula = c.data();
        if (!requierePenales(partido) || !requierePenales(cedula)) throw new Error("Solo se registran penales cuando el partido terminó empatado.");
        if (!puedeCorregirPenales(u.data(),uid,config.exists()?config.data():{},partido,cedula)) throw new Error("Solo el árbitro de esta cédula puede completar sus penales pendientes; el presidente de árbitros y administración pueden corregir todos.");
        if (!esCedulaOficial(cedula) || cedula.resueltoPorDefault || partido.resueltoPorDefault || partido.devolucionCedula?.activa || ["cancelado","cancelada","suspendido","suspendida"].includes(partido.estado)) throw new Error("Solo se corrigen penales de un partido jugado con cédula oficial.");
        if (revisionCedula(cedula) !== revision) throw new Error("La cédula cambió. Recarga antes de corregirla.");
        if (cedula.golesLocal !== partido.golesLocal || cedula.golesVisitante !== partido.golesVisitante) throw new Error("Los marcadores de partido y cédula no coinciden. Usa Editar cédula para revisarlos.");
        const nombre = u.data().nombreCompleto || u.data().nombre || "Administrador", fecha = serverTimestamp();
        tx.set(archivo,{partidoId,accion:"CORREGIR PENALES",motivo,revisionAnterior:revision,cedula,partido,porUid:uid,porNombre:nombre,fecha,jugadoresRevisarDisciplina:[]});
        tx.update(cr,{...valores,revisionCedula:revision+1,actualizadoEn:fecha,ultimaModificacionPor:uid,ultimaModificacionNombre:nombre});
        tx.update(pr,{...valores,cedulaRevision:revision+1,cedulaActualizadaEn:fecha});
        tx.set(control,{version:Number(g.exists()?g.data().version || 0:0)+1,actualizadoEn:fecha});
        tx.set(auditoria,{usuarioId:uid,usuarioNombre:nombre,usuarioRol:u.data().rol,modulo:"CÉDULAS",accion:"CORREGIR PENALES",descripcion:motivo,entidadTipo:"partidos",entidadId:partidoId,fecha});
    });
}

export function abrirCorreccionPenales(partido,cedula,alGuardar = () => location.reload()) {
    if (!requierePenales(partido) || !requierePenales(cedula)) throw new Error("Los penales solo aplican a partidos empatados.");
    const dialogo = document.createElement("dialog");
    dialogo.id = "correccionPenales";
    dialogo.style.cssText = "max-width:480px;width:calc(100% - 32px);box-sizing:border-box;background:#fff4db;color:#143e35;border:2px solid #b48b36;border-radius:16px;padding:20px";
    dialogo.innerHTML = `<form><h2>Corregir penales</h2><p>Se conserva el marcador del partido, goles, tarjetas, alineaciones y suspensiones. La clasificación se recalcula al consultarla.</p><label>Penales del local<input name="local" type="number" min="0" max="99" step="1" required></label><label>Penales del visitante<input name="visitante" type="number" min="0" max="99" step="1" required></label><p data-resumen role="status"></p><label>Motivo de la corrección<textarea name="motivo" required minlength="8" maxlength="1000" rows="3"></textarea></label><p data-error role="alert"></p><div class="cr-acciones"><button type="button">Cancelar</button><button type="submit">Guardar penales</button></div></form>`;
    const form = dialogo.querySelector("form"), local = form.elements.local, visitante = form.elements.visitante;
    local.value = cedula.penalesLocal ?? "";
    visitante.value = cedula.penalesVisitante ?? "";
    for (const campo of dialogo.querySelectorAll("input,textarea")) campo.style.cssText = "display:block;box-sizing:border-box;width:100%;padding:12px;margin:6px 0 14px;background:#fffaf0;border:1px solid #a68c50;border-radius:8px;color:#173e35";
    const resumen = () => {
        const puntos = repartoPuntos({...cedula,huboPenales:true,penalesLocal:local.value,penalesVisitante:visitante.value});
        dialogo.querySelector("[data-resumen]").textContent = `${partido.localNombre || "Local"}: ${puntos.local} puntos · ${partido.visitanteNombre || "Visitante"}: ${puntos.visitante} puntos${puntos.pendiente ? " · Falta un ganador de penales" : ""}`;
    };
    form.addEventListener("input",resumen);
    let guardando = false;
    dialogo.addEventListener("cancel",e => {if (guardando) e.preventDefault();});
    dialogo.addEventListener("close",() => dialogo.remove(),{once:true});
    form.querySelector('[type="button"]').onclick = () => {if (!guardando) dialogo.close();};
    form.onsubmit = async e => {
        e.preventDefault(); if (guardando) return;
        guardando = true;
        for (const b of form.querySelectorAll("button")) b.disabled = true;
        const error = dialogo.querySelector("[data-error]"); error.textContent = "Guardando…";
        try {
            validarPenales({...cedula,huboPenales:true,penalesLocal:local.value,penalesVisitante:visitante.value});
            await corregirPenales(partido.id,revisionCedula(cedula),Number(local.value),Number(visitante.value),form.elements.motivo.value);
            dialogo.close();
            alGuardar();
        } catch (e) {
            error.textContent = e.message; guardando = false;
            for (const b of form.querySelectorAll("button")) b.disabled = false;
        }
    };
    document.body.append(dialogo);resumen();dialogo.showModal();local.focus();
}
