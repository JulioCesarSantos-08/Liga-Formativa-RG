export function instalarNotaPuntos() {
    const agregar = () => {
        if (document.getElementById("notaRepartoPuntos")) return;
        const nota = document.createElement("p");
        nota.id = "notaRepartoPuntos";
        nota.textContent = "Puntos: victoria 3; empate 1 por equipo y 1 adicional al ganador de penales. Default: 3 al ganador. Solo los empates sin penales válidos dejan un punto pendiente. Los goles de penales no cuentan para el marcador ni para los goleadores.";
        nota.style.cssText = "padding:14px;margin:16px;border:1px solid #b68b39;border-radius:12px;background:#fff3cf;color:#173e35;line-height:1.5";
        (document.querySelector("main") || document.body).prepend(nota);
    };
    if (document.readyState === "loading") document.addEventListener("DOMContentLoaded",agregar,{once:true}); else agregar();
}
