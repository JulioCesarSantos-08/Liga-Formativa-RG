export function leerPenales(valor) {
    if (typeof valor === "string" && /^\d+$/.test(valor.trim())) valor = Number(valor);
    return Number.isSafeInteger(valor) && valor >= 0 && valor <= 99 ? valor : null;
}
export function repartoPuntos(partido) {
    const gl = leerPenales(partido.golesLocal), gv = leerPenales(partido.golesVisitante);
    if (gl === null || gv === null) return {local:0,visitante:0,pendiente:true};
    if (partido.resueltoPorDefault === true) return {local:partido.ganadorId === partido.localId ? 3 : 0,visitante:partido.ganadorId === partido.visitanteId ? 3 : 0,pendiente:false};
    let local = gl > gv ? 2 : gl === gv ? 1 : 0;
    let visitante = gv > gl ? 2 : gl === gv ? 1 : 0;
    const pl = leerPenales(partido.penalesLocal), pv = leerPenales(partido.penalesVisitante);
    const pendiente = ![true,"true"].includes(partido.huboPenales) || pl === null || pv === null || pl === pv;
    if (!pendiente) { if (pl > pv) local++; else visitante++; }
    return {local,visitante,pendiente};
}
export function sumarPuntosPartido(partido,local,visitante) {
    const puntos = repartoPuntos(partido);
    local.pts += puntos.local;
    visitante.pts += puntos.visitante;
}
export function sumarPuntosEmpate(partido,local,visitante) {
    sumarPuntosPartido({...partido,golesLocal:0,golesVisitante:0},local,visitante);
}
export function validarPenales(partido) {
    const a = leerPenales(partido.penalesLocal), b = leerPenales(partido.penalesVisitante);
    if (partido.huboPenales !== true || a === null || b === null || a === b) throw new Error("Registra la serie de penales obligatoria, con marcador de 0 a 99 y un ganador, aunque el partido no haya terminado empatado.");
}
export function partidoFueraDeClasificacion(partido) {
    const estado = String(partido.estado || partido.estatus || partido.status || "").trim().toLowerCase();
    return Boolean(partido.devolucionCedula?.activa) ||
        ["cancelado", "cancelada", "suspendido", "suspendida"].includes(estado) ||
        (partido.partidoDisputado === false && partido.resueltoPorDefault !== true);
}
