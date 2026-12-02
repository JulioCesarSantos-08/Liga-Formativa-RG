export function instalarNotaPuntos() {
    const agregar = () => {
        if (document.getElementById("notaRepartoPuntos")) return;
        const nota = document.createElement("p");
        nota.id = "notaRepartoPuntos";
        nota.textContent = "Puntos: victoria 2, empate 1 por equipo y 1 adicional al ganador de penales. Default: 3 al ganador. Si faltan los penales de un resultado antiguo, ese punto queda pendiente de revisión administrativa.";
        nota.style.cssText = "padding:14px;margin:16px;border:1px solid #b68b39;border-radius:12px;background:#fff3cf;color:#173e35;line-height:1.5";
        (document.querySelector("main") || document.body).prepend(nota);
    };
    if (document.readyState === "loading") document.addEventListener("DOMContentLoaded",agregar,{once:true}); else agregar();
}
