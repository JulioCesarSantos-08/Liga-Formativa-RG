import {usuarioTieneRol} from "./permisosUsuario.js";
import {repartoPuntos,requierePenales} from "./puntosPartido.js";
import {esCedulaOficial} from "./cedulasRevisionReglas.js";

export function pendientePenales(partido,cedula) {
    if (!requierePenales(partido) || !requierePenales(cedula)) return false;
    if (!esCedulaOficial(cedula) || partido.resueltoPorDefault === true || cedula.resueltoPorDefault === true || partido.partidoDisputado === false || cedula.partidoDisputado === false || partido.devolucionCedula?.activa || cedula.devolucionCedula?.activa || ["cancelado","cancelada","suspendido","suspendida"].includes(String(partido.estado || "").toLowerCase())) return false;
    return repartoPuntos(partido).pendiente || repartoPuntos(cedula).pendiente || Number(partido.penalesLocal) !== Number(cedula.penalesLocal) || Number(partido.penalesVisitante) !== Number(cedula.penalesVisitante);
}
export function accesoGeneralPenales(cuenta,uid,config) {
    return cuenta?.activo !== false && (cuenta?.rol === "admin" || (usuarioTieneRol(cuenta,"arbitro") && config?.jefeArbitrosId === uid));
}
export function arbitroCedula(partido,cedula) {
    return cedula?.arbitroId || partido?.arbitroId || "";
}
export function puedeCorregirPenales(cuenta,uid,config,partido,cedula) {
    if (!uid || !cuenta || cuenta.activo === false) return false;
    if (accesoGeneralPenales(cuenta,uid,config)) return true;
    return usuarioTieneRol(cuenta,"arbitro") && arbitroCedula(partido,cedula) === uid && pendientePenales(partido,cedula);
}
