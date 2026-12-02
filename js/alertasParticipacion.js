import {evaluarJugadorCategoria} from "./reglasParticipacion.js";
import {estadoCategoria,textoDisciplina,temporadaDisciplina} from "./disciplinaCategoria.js";

export function motivosImpedimento(jugador, categoria, historial = [], partido = {}) {
    const motivos = [];
    const alerta = motivoAlertaParticipacion(jugador);
    if (alerta) motivos.push("Alerta de registro: " + alerta);
    if (jugador.activo === false) motivos.push("Jugador inactivo");
    if (!String(jugador.numero ?? jugador.dorsal ?? "").trim()) motivos.push("Dorsal sin asignar");
    if (!String(jugador.curp || "").trim()) motivos.push("CURP sin registrar");
    if (!String(jugador.curpArchivoUrl || "").trim()) motivos.push("Falta el documento de CURP");
    if (!String(jugador.fotoUrl || "").trim()) motivos.push("Falta la fotografía");
    if (!categoria) motivos.push("No se pudo verificar la categoría; requiere revisión");
    else {
        const edad = evaluarJugadorCategoria(jugador,categoria,{permitirMenores:true});
        if (!edad.valido) motivos.push(edad.mensaje);
    }
    const estado = estadoCategoria(jugador,partido.categoriaId || categoria?.id,historial,temporadaDisciplina(partido));
    if (estado.suspendido) motivos.push(textoDisciplina(estado));
    if (estado.incidencias.length || estado.revisionManualNecesaria) motivos.push("Historial de disciplina con incidencias; requiere revisión administrativa");
    return [...new Set(motivos)];
}

export function motivoAlertaParticipacion(jugador) {
    return jugador?.alertaRevisionIdentidad?.activa === true
        ? (String(jugador.alertaRevisionIdentidad.motivo || "").trim() || "Registro pendiente de corregir con administración.")
        : "";
}

export function alertasDelPartido(partido, jugadores, prestamos, categorias = [], historial = []) {
    const salida = [];
    for (const equipoId of [partido.localId, partido.visitanteId].filter(Boolean)) {
        const propios = jugadores.filter(j => j.equipoId === equipoId);
        const refuerzos = prestamos.filter(p =>
            (p.equipoDestinoId || p.equipoId) === equipoId &&
            p.activo === true && String(p.estado || "").trim().toLowerCase() === "activo" &&
            (!p.categoriaDestinoId || p.categoriaDestinoId === partido.categoriaId)
        ).flatMap(p => {
            const j = jugadores.find(j => j.id === p.jugadorId);
            return j && p.equipoOrigenId && j.equipoId === p.equipoOrigenId && p.equipoOrigenId !== equipoId && (!p.categoriaOrigenId || !j.categoriaId || p.categoriaOrigenId === j.categoriaId)
                ? [{...j, esRefuerzo: true, prestamoId:p.id, equipoOrigenPrestamoId:p.equipoOrigenId, categoriaOrigenPrestamo:categorias.find(c => c.id === (j.categoriaId || p.categoriaOrigenId)), numero: p.dorsalRefuerzo ?? j.numero ?? j.dorsal}]
                : [];
        });
        const unicos = new Map();
        for (const j of [...propios, ...refuerzos]) {
            if (unicos.has(j.id)) continue;
            const motivos = motivosImpedimento(j,categorias.find(c => c.id === partido.categoriaId),historial,partido);
            if (!motivos.length) continue;
            unicos.set(j.id, {...j, equipoAvisoId: equipoId, motivoAviso: motivos.join(" · ")});
        }
        salida.push(...[...unicos.values()].sort((a,b) =>
            String(a.nombreCompleto || a.nombre || "").localeCompare(String(b.nombreCompleto || b.nombre || ""), "es")
        ));
    }
    return salida;
}
