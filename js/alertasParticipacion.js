export function motivoAlertaParticipacion(jugador) {
    return jugador?.alertaRevisionIdentidad?.activa === true
        ? (String(jugador.alertaRevisionIdentidad.motivo || "").trim() || "Registro pendiente de corregir con administración.")
        : "";
}

export function alertasDelPartido(partido, jugadores, prestamos) {
    const salida = [];
    for (const equipoId of [partido.localId, partido.visitanteId].filter(Boolean)) {
        const propios = jugadores.filter(j => j.equipoId === equipoId);
        const refuerzos = prestamos.filter(p =>
            (p.equipoDestinoId || p.equipoId) === equipoId &&
            p.activo === true && String(p.estado || "").trim().toLowerCase() === "activo" &&
            (!p.categoriaDestinoId || p.categoriaDestinoId === partido.categoriaId)
        ).flatMap(p => {
            const j = jugadores.find(j => j.id === p.jugadorId);
            return j && p.equipoOrigenId && j.equipoId === p.equipoOrigenId && p.equipoOrigenId !== equipoId
                ? [{...j, esRefuerzo: true, numero: p.dorsalRefuerzo ?? j.numero ?? j.dorsal}]
                : [];
        });
        const unicos = new Map();
        for (const j of [...propios, ...refuerzos]) {
            if (j.activo === false || !motivoAlertaParticipacion(j) || unicos.has(j.id)) continue;
            unicos.set(j.id, {...j, equipoAvisoId: equipoId, motivoAviso: motivoAlertaParticipacion(j)});
        }
        salida.push(...[...unicos.values()].sort((a,b) =>
            String(a.nombreCompleto || a.nombre || "").localeCompare(String(b.nombreCompleto || b.nombre || ""), "es")
        ));
    }
    return salida;
}
