import {collection, doc, query, where, onSnapshot} from "https://www.gstatic.com/firebasejs/12.2.1/firebase-firestore.js";
import {db} from "../firebase.js";
import {alertasDelPartido} from "../alertasParticipacion.js";

export function crearAlertasProgramacion() {
    const equipos = new Map();
    const vistas = new Set();
    const generales = new Map();
    let paradas = [];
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
        const datos = [partido.localId, partido.visitanteId].map(id => equipos.get(id));
        const fuentes = [...generales.values(), ...datos.flatMap(d => d ? [...d.fuentes.values(), ...[...d.refuerzos.values()].map(r => r.fuente)] : [{lista:[], pendiente:true}])];
        const pendiente = fuentes.some(f => f.pendiente);
        let error = fuentes.some(f => f.error);
        const cache = fuentes.some(f => f.cache);
        const jugadores = new Map();
        const prestamos = new Map();
        for (const d of datos.filter(Boolean)) {
            for (const j of d.fuentes.get("jugadores").lista) jugadores.set(j.id,j);
            for (const tipo of ["destino", "legado"]) {
                for (const p of d.fuentes.get(tipo).lista) prestamos.set(p.id,p);
            }
            for (const r of d.refuerzos.values()) for (const j of r.fuente.lista) jugadores.set(j.id,j);
        }
        const categorias = generales.get("categorias")?.lista || [];
        if (!pendiente && !categorias.some(c => c.id === partido.categoriaId)) error = true;
        for (const d of datos.filter(Boolean)) for (const r of d.refuerzos.values()) {
            if (!r.fuente.pendiente && !r.fuente.lista.length) error = true;
        }
        const historial = [...generales].filter(([k]) => k !== "categorias").flatMap(([,f]) => f.lista);
        const alertas = alertasDelPartido(partido,[...jugadores.values()],[...prestamos.values()],categorias,historial);
        nodo.replaceChildren();
        nodo.dataset.estado = error || cache ? "error" : pendiente ? "carga" : alertas.length ? "alerta" : "bien";
        nodo.append(elemento("h3", error || cache ? "Alertas sin verificar con el servidor"
            : pendiente ? "Consultando alertas de jugadores…"
            : alertas.length ? `No habilitados: ${alertas.length} jugador(es) con alerta` : "Sin impedimentos detectados"));
        if (alertas.length) {
            nodo.append(elemento("p", "Revisa los motivos de cada jugador antes de autorizar su participación. Las alertas de registro las retira administración; las suspensiones se cumplen con partidos de su equipo en esta categoría."));
            const lista = document.createElement("ul");
            for (const j of alertas) {
                const fila = document.createElement("li");
                const dorsal = String(j.numero ?? j.dorsal ?? "").trim() || "Sin asignar";
                fila.append(elemento("strong",j.nombreCompleto || j.nombre || "Jugador"));
                fila.append(elemento("span",`${j.equipoAvisoId === partido.localId ? partido.localNombre || "Local" : partido.visitanteNombre || "Visitante"} · Dorsal: ${dorsal}${j.esRefuerzo ? " · Refuerzo" : ""}`));
                fila.append(elemento("p",j.motivoAviso));
                lista.append(fila);
            }
            nodo.append(lista);
        } else if (!pendiente && !error && !cache) {
            nodo.append(elemento("p","Registro, edad y disciplina consultados. Confirma identidad, credencial y alineación en el pase de lista. Los partidos futuros todavía no descuentan suspensiones."));
        }
        if (error || cache) nodo.append(elemento("p","La información puede estar incompleta o desactualizada. Revisa tu conexión y recarga antes del pase de lista."));
        else if (pendiente && alertas.length) nodo.append(elemento("p","Todavía se están consultando otros registros."));
        if (!pendiente && !error && !cache) nodo.append(elemento("p","Estado actual de los jugadores, incluidas suspensiones. Puede cambiar antes del encuentro; no describe la habilitación histórica de partidos anteriores."));
    }
    function actualizar() {
        for (const vista of vistas) {
            if (!vista.nodo.isConnected) vistas.delete(vista);
            else pintar(vista);
        }
    }
    function observar(referencia, fuente, despues) {
        return onSnapshot(referencia,{includeMetadataChanges:true},snapshot => {
            fuente.lista = snapshot.docs
                ? snapshot.docs.map(s => ({...s.data(),id:s.id}))
                : snapshot.exists() ? [{...snapshot.data(),id:snapshot.id}] : [];
            fuente.pendiente = false;
            fuente.error = false;
            fuente.cache = snapshot.metadata.fromCache;
            despues?.();
            actualizar();
        },error => {
            console.error("No se pudieron consultar las alertas del partido",error);
            fuente.error = true;
            fuente.pendiente = false;
            actualizar();
        });
    }
    function detener() {
        for (const parar of paradas) parar();
        for (const d of equipos.values()) for (const r of d.refuerzos.values()) r.parar();
        paradas = [];
        equipos.clear();
        generales.clear();
    }
    return {
        cargar(partidos) {
            detener();
            const categorias = {lista:[],pendiente:true};
            generales.set("categorias",categorias);
            paradas.push(observar(collection(db,"categorias"),categorias));
            for (const id of new Set(partidos.map(p => p.categoriaId).filter(Boolean))) {
                const fuente = {lista:[],pendiente:true};
                generales.set(id,fuente);
                paradas.push(observar(query(collection(db,"cedulas"),where("categoriaId","==",id)),fuente));
            }
            for (const id of new Set(partidos.flatMap(p => [p.localId,p.visitanteId]).filter(Boolean))) {
                const d = {fuentes:new Map(),refuerzos:new Map()};
                for (const tipo of ["jugadores","destino","legado"]) d.fuentes.set(tipo,{lista:[],pendiente:true});
                equipos.set(id,d);
                const sincronizar = () => {
                    const ids = new Set(["destino","legado"].flatMap(tipo => d.fuentes.get(tipo).lista)
                        .filter(p => p.activo === true && String(p.estado || "").trim().toLowerCase() === "activo")
                        .map(p => p.jugadorId).filter(id => typeof id === "string" && id && !id.includes("/")));
                    for (const [id,r] of d.refuerzos) if (!ids.has(id)) {r.parar();d.refuerzos.delete(id);}
                    for (const jugadorId of ids) if (!d.refuerzos.has(jugadorId)) {
                        const fuente = {lista:[],pendiente:true};
                        const r = {fuente,parar:()=>{}};
                        d.refuerzos.set(jugadorId,r);
                        r.parar = observar(doc(db,"jugadores",jugadorId),fuente);
                    }
                };
                for (const [tipo,columna,campo] of [["jugadores","jugadores","equipoId"],["destino","prestamosJugadores","equipoDestinoId"],["legado","prestamosJugadores","equipoId"]]) {
                    paradas.push(observar(query(collection(db,columna),where(campo,"==",id)),d.fuentes.get(tipo),tipo === "jugadores" ? null : sincronizar));
                }
            }
            actualizar();
        },
        crearAviso(partido) {
            const nodo = document.createElement("section");
            nodo.className = "alertas-programacion";
            nodo.setAttribute("aria-label","Impedimentos de participación de los jugadores");
            const vista = {partido,nodo};
            vistas.add(vista);
            pintar(vista);
            return nodo;
        },
        detener
    };
}
