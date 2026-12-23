const texto = v => typeof v === "string" ? v.trim() : "";
export const clave = v => String(v ?? "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().trim();
const primero = (...valores) => valores.map(texto).find(Boolean) || "";
const dato = v => /^(pendiente|sin .+|.+ por definir|.+ pendiente)$/i.test(texto(v)) ? "" : texto(v);
export function numeroJornada(j = {}) {
    for (const v of [j.numero,j.numeroJornada,j.jornadaNumero,j.orden,j.jornada]) {
        const n = Number(v);
        if (Number.isInteger(n) && n > 0 && n < 10000) return n;
    }
    return Number(primero(j.nombreJornada,j.jornadaNombre,j.nombre).match(/\b\d+\b/)?.[0]) || 0;
}
export const categoriaJornada = j => primero(j.categoriaId,j.idCategoria,j.categoria?.id);
export const temporada = x => primero(x.temporadaId,x.idTemporada,x.temporada?.id,x.temporadaNombre,x.nombreTemporada,typeof x.temporada === "string" ? x.temporada : "");
export const fase = x => primero(x.vuelta,x.fase);
export const ambito = x => JSON.stringify([temporada(x),fase(x)]);
export const nombreAmbito = x => [temporada(x) || "Temporada sin etiqueta",fase(x)].filter(Boolean).join(" · ");
export const nombreCategoria = c => primero(c?.nombre,c?.nombreCategoria) || "Categoría sin identificar";
export function fechaISO(p) {
    const valor = p.fecha || p.fechaPartido || p.dia || p.fechaHora;
    if (typeof valor === "string" && /^\d{4}-\d{2}-\d{2}$/.test(valor)) {
        const d = new Date(valor + "T12:00:00Z");
        return Number.isFinite(+d) && d.toISOString().slice(0,10) === valor ? valor : "";
    }
    const d = valor?.toDate ? valor.toDate() : typeof valor?.seconds === "number" ? new Date(valor.seconds*1000) : typeof valor === "string" && /^\d{4}-\d{2}-\d{2}T/.test(valor) ? new Date(valor) : null;
    if (!d || !Number.isFinite(+d)) return "";
    return new Intl.DateTimeFormat("en-CA",{timeZone:"America/Mexico_City",year:"numeric",month:"2-digit",day:"2-digit"}).format(d);
}
export function horaPartido(p) {
    const h = dato(primero(p.hora,p.horaPartido,p.horario));
    const m = h.match(/^(\d{1,2}):(\d{2})$/);
    return m && Number(m[1]) < 24 && Number(m[2]) < 60 ? `${Number(m[1]) % 12 || 12}:${m[2]} ${Number(m[1]) >= 12 ? "PM" : "AM"}` : h;
}
export function fechaTexto(p) {
    const iso = fechaISO(p);
    return iso ? new Intl.DateTimeFormat("es-MX",{timeZone:"America/Mexico_City",weekday:"short",day:"numeric",month:"long",year:"numeric"}).format(new Date(iso+"T12:00:00-06:00")) : "";
}
export const sedePartido = p => dato(primero(p.campo,p.sede,p.cancha,p.campoNombre,p.sedeNombre));
export function programacion(p) {
    if (p.resueltoPorDefault === true) return marcador(p);
    if (p.partidoDisputado === false || p.noSeJuega === true || /^(cancelad[oa]|no jugad[oa])$/.test(clave(p.estado))) return "No se juega";
    return [fechaTexto(p) || "Fecha pendiente",horaPartido(p) || "Hora pendiente",sedePartido(p) || "Sede pendiente"].join(" · ");
}
export function estadoPendiente(p,c,ahora = new Date()) {
    const estado = clave(p.estado || p.estatus || p.status);
    if (p.resueltoPorDefault === true || c?.resueltoPorDefault === true || /^(cancelad[oa]|no jugad[oa])$/.test(estado) || p.noSeJuega === true) return null;
    if (p.devolucionCedula?.activa || c?.devolucionCedula?.activa || p.enRevision === true) return {tipo:"revision",etiqueta:"Cédula devuelta / en revisión"};
    if (["registrada","enviada"].includes(c?.estado) || p.resultadoRegistrado === true) return null;
    if (p.partidoDisputado === false) return null;
    if (/^suspendid[oa]$/.test(estado)) return {tipo:"reprogramar",etiqueta:"Suspendido · por reprogramar"};
    if (p.partidoDisputado === true || /^(jugad[oa]|finalizad[oa]|terminad[oa])$/.test(estado)) return {tipo:"cedula",etiqueta:"Jugado según registro · cédula pendiente"};
    const f = fechaISO(p), h = horaPartido(p), s = sedePartido(p);
    const hoy = new Intl.DateTimeFormat("en-CA",{timeZone:"America/Mexico_City",year:"numeric",month:"2-digit",day:"2-digit"}).format(ahora);
    if (f && f < hoy) return {tipo:"cedula",etiqueta:"Fecha pasada · cédula pendiente; confirmar si se jugó"};
    if (!f && !h && !s) return {tipo:"sin",etiqueta:"Sin programar"};
    if (!f || !h || !s) return {tipo:"parcial",etiqueta:"Programación incompleta"};
    return {tipo:"programado",etiqueta:"Programado · por jugar / registrar cédula"};
}
export function equipoPartido(p,lado,equipos) {
    const id = primero(p[lado+"Id"],p["equipo"+(lado==="local"?"Local":"Visitante")+"Id"],p[lado==="local"?"idEquipoLocal":"idEquipoVisitante"],p[lado==="local"?"equipoLocal":"equipoVisitante"]?.id);
    const e = equipos.find(e => e.id === id) || {};
    return {id,nombre:primero(e.nombre,e.nombreEquipo,p[lado+"Nombre"],p[lado==="local"?"equipoLocalNombre":"equipoVisitanteNombre"],p[lado==="local"?"nombreLocal":"nombreVisitante"],p[lado]) || "Equipo sin identificar",logo:primero(e.logo,e.logoUrl,e.logoURL,e.escudo,e.escudoUrl,e.imagen,e.imagenUrl)};
}
export function prepararFilas(base) {
    const porId = new Map(base.jornadas.map(j=>[j.id,j]));
    const cedulas = new Map();
    for (const c of base.cedulas) {
        const id = c.partidoId || c.id;
        const anterior = cedulas.get(id);
        if (!anterior || ["registrada","enviada"].includes(c.estado)) cedulas.set(id,c);
    }
    return base.partidos.map(p=>{
        const jid = primero(p.jornadaId,p.idJornada,p.jornada?.id);
        let j = porId.get(jid);
        if (!j && !jid) {
            const candidatos = base.jornadas.filter(x=>numeroJornada(x)===numeroJornada(p) && (!categoriaJornada(x) || categoriaJornada(x)===p.categoriaId) && (!temporada(p) || temporada(x)===temporada(p)));
            if (candidatos.length === 1) j=candidatos[0];
        }
        const categoriaId = p.categoriaId || categoriaJornada(j || {});
        const categoria = base.categorias.find(c=>c.id===categoriaId);
        const alcance = {...p,...j};
        const c = cedulas.get(p.id) || base.cedulas.find(c=>c.id===p.cedulaId);
        return {p,c,j,categoriaId,categoria:nombreCategoria(categoria) === "Categoría sin identificar" ? p.categoriaNombre || "Categoría sin identificar" : nombreCategoria(categoria),numero:j ? numeroJornada(j) : numeroJornada(p),ambito:ambito(alcance),alcance,local:equipoPartido(p,"local",base.equipos),visita:equipoPartido(p,"visitante",base.equipos)};
    }).sort((a,b)=>a.numero-b.numero || a.categoria.localeCompare(b.categoria,"es") || a.local.nombre.localeCompare(b.local.nombre,"es"));
}
export function filtrarPendientes(filas,{desde,hasta,categoriaId="",alcance},ahora = new Date()) {
    if (!Number.isInteger(desde) || !Number.isInteger(hasta) || desde<1 || hasta<desde || hasta>9999) throw Error("Elige un rango válido de jornadas.");
    return filas.filter(r=>r.numero>=desde && r.numero<=hasta && r.ambito===alcance && (!categoriaId || r.categoriaId===categoriaId)).map(r=>({...r,pendiente:estadoPendiente(r.p,r.c,ahora)})).filter(r=>r.pendiente);
}
export function marcador(p) {
    if (p.resueltoPorDefault) return p.tipoResultado === "doble_default" || p.dobleDefault === true ? "Doble default" : p.ganadorId && p.ganadorId === p.localId ? "Default: ganó local" : p.ganadorId && p.ganadorId === p.visitanteId ? "Default: ganó visitante" : "Resuelto por default";
    const a = p.golesLocal ?? p.marcadorLocal, b = p.golesVisitante ?? p.marcadorVisitante;
    return a !== null && a !== undefined && a !== "" && b !== null && b !== undefined && b !== "" ? `${a} - ${b}` : "";
}
