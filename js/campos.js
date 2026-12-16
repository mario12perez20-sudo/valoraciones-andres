// Campos de la valoración (tal cual el formato de Andrés) y utilidades compartidas.
window.CAMPOS = {
  MEDIDAS: [
    ["cuello", "Cuello"], ["torax", "Tórax"],
    ["brazo_der", "Brazo derecho"], ["brazo_izq", "Brazo izquierdo"],
    ["abdomen", "Zona abdominal"], ["gluteos", "Glúteos"],
    ["muslo_der", "Muslo derecho"], ["muslo_izq", "Muslo izquierdo"],
    ["pantorrilla_der", "Pantorrilla derecha"], ["pantorrilla_izq", "Pantorrilla izquierda"],
  ],
  PLIEGUES: [
    ["bicipital", "Bicipital"], ["subescapular", "Subescapular"], ["tricipital", "Tricipital"],
    ["abdominal", "Abdominal"], ["cuadricipital", "Cuadricipital"], ["peroneal", "Peroneal"],
    ["suprailiaco", "Suprailíaco"],
  ],
  FOTOS: [["frontal", "Frontal"], ["lateral", "Lateral"], ["posterior", "Posterior"]],
};

window.U = (() => {
  const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) =>
    ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

  const num = (v) => {
    if (v === null || v === undefined || v === "") return null;
    const n = typeof v === "number" ? v : parseFloat(String(v).replace(",", "."));
    return Number.isFinite(n) ? n : null;
  };

  const fmt = (n, d = 1) => (n === null || n === undefined) ? "" :
    Number(n).toLocaleString("es-CO", { minimumFractionDigits: d, maximumFractionDigits: d });

  const fmtFecha = (iso) => {
    if (!iso) return "";
    const [y, m, d] = String(iso).slice(0, 10).split("-");
    return `${d}/${m}/${y}`;
  };

  const hoyISO = () => {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
  };

  const masMeses = (iso, meses = 3) => {
    if (!iso) return null;
    const [y, m, d] = iso.slice(0, 10).split("-").map(Number);
    const f = new Date(y, m - 1 + meses, d);
    return `${f.getFullYear()}-${String(f.getMonth() + 1).padStart(2, "0")}-${String(f.getDate()).padStart(2, "0")}`;
  };

  const sumaPliegues = (v) => {
    const vals = CAMPOS.PLIEGUES.map(([k]) => num(v.pliegues?.[k])).filter((x) => x !== null);
    return vals.length ? vals.reduce((a, b) => a + b, 0) : null;
  };

  // Filas de la tabla de progreso (mismo orden que el formato en papel)
  const filas = () => [
    { sec: "Datos generales" },
    { label: "Peso", unit: "kg", get: (v) => num(v.peso) },
    { label: "% Grasa corporal", unit: "%", get: (v) => num(v.grasa) },
    { sec: "Medidas corporales (cm) · cinta métrica" },
    ...CAMPOS.MEDIDAS.map(([k, l]) => ({ label: l, unit: "cm", get: (v) => num(v.medidas?.[k]) })),
    { sec: "Pliegues cutáneos (mm) · plicómetro" },
    ...CAMPOS.PLIEGUES.map(([k, l]) => ({ label: l, unit: "mm", get: (v) => num(v.pliegues?.[k]) })),
    { label: "Suma de pliegues", unit: "mm", get: sumaPliegues, bold: true },
  ];

  // Cambio entre el último valor y uno anterior (ignora vacíos)
  const cambios = (fila, vals) => {
    const serie = vals.map(fila.get).filter((x) => x !== null);
    if (serie.length < 2) return { ant: null, tot: null };
    const ult = serie[serie.length - 1];
    return { ant: ult - serie[serie.length - 2], tot: ult - serie[0] };
  };

  const deltaHTML = (d) => {
    if (d === null) return '<span class="d">—</span>';
    const r = Math.round(d * 10) / 10;
    if (r === 0) return '<span class="d eq">= 0,0</span>';
    return r > 0 ? `<span class="d up">▲ ${fmt(r)}</span>` : `<span class="d down">▼ ${fmt(-r)}</span>`;
  };

  const tablaProgreso = (vals) => {
    if (!vals.length) return "";
    const cols = vals.map((v, i) => `<th>${i === 0 ? "Inicio" : `Mes ${i * 3}`}<small>${fmtFecha(v.fecha)}</small></th>`).join("");
    const body = filas().map((f) => {
      if (f.sec) return `<tr class="sec"><td colspan="${vals.length + 3}">${esc(f.sec)}</td></tr>`;
      const c = cambios(f, vals);
      return `<tr class="${f.bold ? "b" : ""}"><th>${esc(f.label)} <small>${f.unit}</small></th>${
        vals.map((v) => `<td>${fmt(f.get(v))}</td>`).join("")}<td class="ch">${deltaHTML(c.ant)}</td><td class="ch">${deltaHTML(c.tot)}</td></tr>`;
    }).join("");
    return `<div class="tabla-wrap"><table class="tabla"><thead><tr><th>Medición</th>${cols}<th class="ch">Cambio vs. anterior</th><th class="ch">Cambio total</th></tr></thead><tbody>${body}</tbody></table></div>`;
  };

  const galeria = (vals, urlFoto) => {
    const conFotos = vals.filter((v) => v.fotos && Object.values(v.fotos).some(Boolean));
    if (!conFotos.length) return '<p class="muted">Todavía no hay fotos.</p>';
    return CAMPOS.FOTOS.map(([k, l]) => `
      <div class="foto-fila"><h4>${l}</h4><div class="foto-scroll">${conFotos.map((v) => {
        const i = vals.indexOf(v);
        const ref = v.fotos?.[k];
        return `<figure>${ref ? `<a href="${esc(urlFoto(ref))}" target="_blank" rel="noopener"><img loading="lazy" src="${esc(urlFoto(ref))}" alt="${l}"></a>` : '<div class="sin-foto">Sin foto</div>'}
          <figcaption>${i === 0 ? "Inicio" : `Mes ${i * 3}`} · ${fmtFecha(v.fecha)}</figcaption></figure>`;
      }).join("")}</div></div>`).join("");
  };

  // Número para wa.me: solo dígitos, con indicativo de país
  const waNumero = (tel) => {
    let d = String(tel || "").replace(/\D/g, "");
    if (!d) return "";
    const cp = window.APP_CONFIG?.CODIGO_PAIS || "";
    if (cp && !d.startsWith(cp) && d.length <= 10) d = cp + d;
    return d;
  };

  return { esc, num, fmt, fmtFecha, hoyISO, masMeses, sumaPliegues, filas, cambios, deltaHTML, tablaProgreso, galeria, waNumero };
})();
