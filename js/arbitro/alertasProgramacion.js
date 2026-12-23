export function crearAlertasProgramacion() {
    const vistas = new Set();
    let partidos = [];
    let jugadores = [];
    let prestamos = [];
    let categorias = [];
    let historial = [];
    let cargando = false;
    let error = false;
    let cache = false;
    let version = 0;

    const enlace = document.createElement("link");
    enlace.rel = "stylesheet";
    enlace.href = new URL("../../css/alertasProgramacion.css", import.meta.url).href;
    document.head.append(enlace);

    const elemento = (tag, texto) => {
        const nodo = document.createElement(tag);
        nodo.textContent = texto;
        return nodo;
    };

    function pintar(vista) {
        const {partido, nodo} = vista;
        const categoria = categorias.find(c => c.id === partido.categoriaId);
        const alertas = error ? [] : alertasDelPartido(partido, jugadores, prestamos, categorias, historial);
        const sinCategoria = !cargando && !error && !categoria;
        nodo.replaceChildren();
        nodo.dataset.estado = error || cache || sinCategoria ? "error" : cargando ? "carga" : alertas.length ? "alerta" : "bien";
        nodo.append(elemento("h3", error || cache || sinCategoria ? "Alertas sin verificar con el servidor"
            : cargando ? "Consultando alertas de jugadores…"
            : alertas.length ? `No habilitados: ${alertas.length} jugador(es) con alerta` : "Sin impedimentos detectados"));
        if (alertas.length) {
            nodo.append(elemento("p", "Revisa los motivos de cada jugador antes de autorizar su participación. Las alertas de registro las retira administración; las suspensiones se cumplen con partidos de su equipo en esta categoría."));
            const lista = document.createElement("ul");
            for (const j of alertas) {
                const fila = document.createElement("li");
                const dorsal = String(j.numero ?? j.dorsal ?? "").trim() || "Sin asignar";
                fila.append(elemento("strong", j.nombreCompleto || j.nombre || "Jugador"));
                fila.append(elemento("span", `${j.equipoAvisoId === partido.localId ? partido.localNombre || "Local" : partido.visitanteNombre || "Visitante"} · Dorsal: ${dorsal}${j.esRefuerzo ? " · Refuerzo" : ""}`));
                fila.append(elemento("p", j.motivoAviso));
                lista.append(fila);
            }
            nodo.append(lista);
        } else if (!cargando && !error && !cache && !sinCategoria) {
            nodo.append(elemento("p", "Registro, edad y disciplina consultados. Confirma identidad, credencial y alineación en el pase de lista. Los partidos futuros todavía no descuentan suspensiones."));
        }
        if (error || cache || sinCategoria) nodo.append(elemento("p", "La información puede estar incompleta o desactualizada. Revisa tu conexión y recarga antes del pase de lista."));
        if (!cargando && !error && !cache && !sinCategoria) nodo.append(elemento("p", "Estado actual de los jugadores, incluidas suspensiones. Puede cambiar antes del encuentro; no describe la habilitación histórica de partidos anteriores."));
    }

    function actualizar() {
        for (const vista of vistas) {
            if (!vista.nodo.isConnected) vistas.delete(vista);
            else pintar(vista);
        }
    }

    const grupos = valores => {
        const salida = [];
        for (let i = 0; i < valores.length; i += 30) salida.push(valores.slice(i, i + 30));
        return salida;
    };

    async function consultar(columna, campo, ids) {
        const referencia = collection(db, columna);
        const snapshots = await Promise.all(grupos(ids).map(grupo => getDocs(query(
            referencia,
            where(campo, "in", grupo)
        ))));
        return snapshots.flatMap(snapshot => {
            cache ||= snapshot.metadata.fromCache;
            return snapshot.docs.map(d => ({...d.data(), id: d.id}));
        });
    }

    async function cargarDatos(miVersion, lista) {
        try {
            const idsEquipos = [...new Set(lista.flatMap(p => [p.localId, p.visitanteId]).filter(Boolean))];
            const idsCategorias = [...new Set(lista.map(p => p.categoriaId).filter(Boolean))];
            const [snapshotCategorias, jugadoresEquipos, prestamosDestino, prestamosOrigen, docsHistorial] = await Promise.all([
                getDocs(collection(db, "categorias")),
                idsEquipos.length ? consultar("jugadores", "equipoId", idsEquipos) : [],
                idsEquipos.length ? consultar("prestamosJugadores", "equipoDestinoId", idsEquipos) : [],
                idsEquipos.length ? consultar("prestamosJugadores", "equipoId", idsEquipos) : [],
                idsCategorias.length ? consultar("cedulas", "categoriaId", idsCategorias) : []
            ]);
            if (miVersion !== version) return;

            cache ||= snapshotCategorias.metadata.fromCache;
            categorias = snapshotCategorias.docs.map(d => ({...d.data(), id: d.id}));
            historial = docsHistorial;
            prestamos = [...new Map([...prestamosDestino, ...prestamosOrigen].map(p => [p.id, p])).values()];

            const jugadoresPorId = new Map(jugadoresEquipos.map(j => [j.id, j]));
            const idsRefuerzos = [...new Set(prestamos
                .filter(p => p.activo === true && String(p.estado || "").trim().toLowerCase() === "activo")
                .map(p => p.jugadorId)
                .filter(id => typeof id === "string" && id && !id.includes("/")))]
                .filter(id => !jugadoresPorId.has(id));
            const documentosRefuerzo = await Promise.all(grupos(idsRefuerzos).map(grupo => getDocs(query(
                collection(db, "jugadores"),
                where(documentId(), "in", grupo)
            ))));
            if (miVersion !== version) return;
            for (const snapshot of documentosRefuerzo) {
                cache ||= snapshot.metadata.fromCache;
                for (const d of snapshot.docs) jugadoresPorId.set(d.id, {...d.data(), id: d.id});
            }

            const faltanRefuerzos = idsRefuerzos.some(id => !jugadoresPorId.has(id));
            jugadores = [...jugadoresPorId.values()];
            error = faltanRefuerzos;
            cargando = false;
            actualizar();
        } catch (consultaError) {
            if (miVersion !== version) return;
            console.error("No se pudieron consultar las alertas del partido", consultaError);
            error = true;
            cargando = false;
            actualizar();
        }
    }

    function detener() {
        version++;
        partidos = [];
        jugadores = [];
        prestamos = [];
        categorias = [];
        historial = [];
        cargando = false;
        error = false;
        cache = false;
        actualizar();
    }

    return {
        cargar(lista) {
            version++;
            const miVersion = version;
            partidos = [...lista];
            jugadores = [];
            prestamos = [];
            categorias = [];
            historial = [];
            error = false;
            cache = false;
            cargando = partidos.length > 0;
            actualizar();
            if (cargando) cargarDatos(miVersion, partidos);
        },
        crearAviso(partido) {
            const nodo = document.createElement("section");
            nodo.className = "alertas-programacion";
            nodo.setAttribute("aria-label", "Impedimentos de participación de los jugadores");
            const vista = {partido, nodo};
            vistas.add(vista);
            pintar(vista);
            return nodo;
        },
        detener
    };
}
