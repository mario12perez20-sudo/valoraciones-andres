// Página que ve el cliente con su link (sin usuario ni clave).
(async () => {
  const { esc, fmt, fmtFecha, num } = U;
  const $app = document.getElementById("app");
  const tok = new URLSearchParams(location.search).get("t") || "";
  const noHay = (msg) => {
    $app.innerHTML = `<div class="card vacio"><h2>Link no válido</h2><p class="muted">${msg}</p></div>`;
  };
  if (tok.length < 32) return noHay("Pídele a tu entrenador que te envíe el link otra vez.");

  try {
    const data = await DB.progreso(tok);
    if (!data) return noHay("Este link no existe o fue cambiado. Pídele uno nuevo a tu entrenador.");
    const { cliente: c, valoraciones: vals } = data;
    document.title = `${c.nombre} · Mi progreso`;
    const ult = vals[vals.length - 1];
    const f = U.filas();
    const cPeso = U.cambios(f[1], vals), cGrasa = U.cambios(f[2], vals), cSuma = U.cambios(f[f.length - 1], vals);

    $app.innerHTML = `
      <div class="card ficha">
        <p class="muted">Hola,</p>
        <h1>${esc(c.nombre)}</h1>
        <p class="muted">${[c.objetivo && `Objetivo: ${esc(c.objetivo)}`, c.fecha_inicio && `Inicio: ${fmtFecha(c.fecha_inicio)}`].filter(Boolean).join(" · ")}</p>
        ${vals.length ? `
        <div class="stats">
          <div><small>Peso actual</small><b>${num(ult.peso) !== null ? `${fmt(ult.peso)} kg` : "—"}</b></div>
          <div><small>Cambio de peso</small><b>${U.deltaHTML(cPeso.tot)}</b></div>
          <div><small>Cambio % grasa</small><b>${U.deltaHTML(cGrasa.tot)}</b></div>
          <div><small>Cambio pliegues</small><b>${U.deltaHTML(cSuma.tot)}</b></div>
        </div>` : ""}
      </div>
      ${vals.length ? `
        ${ult.notas ? `<div class="card nota"><h3>Comentario de tu entrenador · ${fmtFecha(ult.fecha)}</h3><p>${esc(ult.notas).replace(/\n/g, "<br>")}</p></div>` : ""}
        <h2>Tus medidas</h2>
        <div class="card">${U.tablaProgreso(vals)}</div>
        <h2>Tus fotos</h2>
        <div class="card">${U.galeria(vals, DB.urlFoto)}</div>`
      : '<div class="card vacio"><p class="muted">Todavía no hay valoraciones registradas.</p></div>'}`;
  } catch (e) {
    console.error(e);
    noHay("No se pudo cargar tu progreso. Revisa tu conexión e inténtalo de nuevo.");
  }
})();
