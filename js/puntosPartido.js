export function leerPenales(valor) {
    if (typeof valor === "string" && /^\d+$/.test(valor.trim())) valor = Number(valor);
    return Number.isSafeInteger(valor) && valor >= 0 && valor <= 99 ? valor : null;
}
export function requierePenales(partido) {
    const a = leerPenales(partido.golesLocal), b = leerPenales(partido.golesVisitante);
    return partido.resueltoPorDefault !== true && partido.partidoDisputado !== false && a !== null && b !== null && a === b;
}
export function repartoPuntos(partido) {
    if (partido.resueltoPorDefault === true && (partido.tipoResultado === "doble_default" || partido.dobleDefault === true)) return {local:0,visitante:0,pendiente:false};
    const gl = leerPenales(partido.golesLocal), gv = leerPenales(partido.golesVisitante);
    if (gl === null || gv === null) return {local:0,visitante:0,pendiente:true};
    if (partido.resueltoPorDefault === true) return {local:partido.ganadorId === partido.localId ? 3 : 0,visitante:partido.ganadorId === partido.visitanteId ? 3 : 0,pendiente:false};
    if (gl !== gv) return {local:gl > gv ? 3 : 0,visitante:gv > gl ? 3 : 0,pendiente:false};
    let local = 1;
    let visitante = 1;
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
    if (!requierePenales(partido)) return;
    const a = leerPenales(partido.penalesLocal), b = leerPenales(partido.penalesVisitante);
    if (partido.huboPenales !== true || a === null || b === null || a === b) throw new Error("El partido terminó empatado. Registra los penales con marcador de 0 a 99 y un ganador para asignar el punto extra.");
}
export function partidoFueraDeClasificacion(partido) {
    const estado = String(partido.estado || partido.estatus || partido.status || "").trim().toLowerCase();
    return Boolean(partido.devolucionCedula?.activa) ||
        ["cancelado", "cancelada", "suspendido", "suspendida"].includes(estado) ||
        (partido.partidoDisputado === false && partido.resueltoPorDefault !== true);
}
