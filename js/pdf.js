// PDF con la marca de Andrés: resumen, tabla de cambios y fotos comparadas.
window.PDF = (() => {
  const NEGRO = [17, 17, 17], ROJO = [215, 38, 46], GRIS = [110, 110, 110], CLARO = [243, 243, 243];
  const { fmt, fmtFecha, num } = U;

  const signo = (d) => {
    if (d === null) return "—";
    const r = Math.round(d * 10) / 10;
    return r === 0 ? "0,0" : (r > 0 ? "+" : "-") + fmt(Math.abs(r));
  };

  async function cargarImagen(url) {
    const blob = await (await fetch(url)).blob();
    const dataUrl = await new Promise((res) => { const r = new FileReader(); r.onload = () => res(r.result); r.readAsDataURL(blob); });
    const dims = await new Promise((res, rej) => { const i = new Image(); i.onload = () => res([i.naturalWidth, i.naturalHeight]); i.onerror = rej; i.src = dataUrl; });
    return { dataUrl, w: dims[0], h: dims[1] };
  }

  function encabezado(doc, CFG, subtitulo) {
    doc.setFillColor(...NEGRO); doc.rect(0, 0, 210, 26, "F");
    doc.setFillColor(...ROJO); doc.rect(0, 26, 210, 1.2, "F");
    doc.setTextColor(255, 255, 255); doc.setFont("helvetica", "bold"); doc.setFontSize(17);
    doc.text(CFG.ENTRENADOR.toUpperCase(), 12, 12.5);
    doc.setTextColor(...ROJO); doc.setFontSize(9.5);
    doc.text("ENTRENADOR PERSONALIZADO", 12, 19.5);
    doc.setTextColor(255, 255, 255); doc.setFont("helvetica", "normal"); doc.setFontSize(10);
    doc.text(subtitulo, 198, 12.5, { align: "right" });
  }

  function pie(doc, CFG, pagina, total) {
    doc.setDrawColor(220); doc.line(12, 284, 198, 284);
    doc.setFont("helvetica", "bold"); doc.setFontSize(8); doc.setTextColor(...ROJO);
    doc.text(CFG.ESLOGAN.toUpperCase(), 12, 289);
    doc.setFont("helvetica", "normal"); doc.setTextColor(...GRIS);
    doc.text(`Página ${pagina} de ${total}`, 198, 289, { align: "right" });
  }

  async function generar(cliente, vals, link) {
    const CFG = window.APP_CONFIG;
    const { jsPDF } = window.jspdf;
    const doc = new jsPDF({ unit: "mm", format: "a4" });
    const n = vals.length;
    const ult = vals[n - 1];

    // Columnas: inicio, anterior (si hay 3+), actual (si hay 2+)
    const idxs = n === 1 ? [0] : n === 2 ? [0, 1] : [0, n - 2, n - 1];
    const etq = (i) => (i === 0 ? "Inicio" : `Mes ${i * 3}`);

    // ---------- Página 1 ----------
    encabezado(doc, CFG, `Valoración ${etq(n - 1).toLowerCase()} · ${fmtFecha(ult.fecha)}`);
    let y = 38;
    doc.setTextColor(...NEGRO); doc.setFont("helvetica", "bold"); doc.setFontSize(16);
    doc.text(cliente.nombre, 12, y);
    doc.setFont("helvetica", "normal"); doc.setFontSize(9.5); doc.setTextColor(...GRIS);
    const datos = [cliente.objetivo && `Objetivo: ${cliente.objetivo}`,
      cliente.fecha_inicio && `Inicio del proceso: ${fmtFecha(cliente.fecha_inicio)}`,
      `${n} valoracion${n === 1 ? "" : "es"}`].filter(Boolean).join("   ·   ");
    doc.text(datos, 12, y + 6);

    // Tarjetas resumen
    y = 50;
    const filas = U.filas();
    const fPeso = filas[1], fGrasa = filas[2], fSuma = filas[filas.length - 1];
    const tarjetas = [
      ["Peso actual", ult.peso !== null && ult.peso !== undefined ? `${fmt(num(ult.peso))} kg` : "—"],
      ["Cambio de peso total", n > 1 ? `${signo(U.cambios(fPeso, vals).tot)} kg` : "—"],
      ["% Grasa actual", num(ult.grasa) !== null ? `${fmt(num(ult.grasa))} %` : "—"],
      ["Cambio suma de pliegues", n > 1 ? `${signo(U.cambios(fSuma, vals).tot)} mm` : "—"],
    ];
    const tw = (186 - 3 * 4) / 4;
    tarjetas.forEach(([t, v], i) => {
      const x = 12 + i * (tw + 4);
      doc.setFillColor(...CLARO); doc.roundedRect(x, y, tw, 17, 2, 2, "F");
      doc.setFillColor(...ROJO); doc.rect(x, y, 1.2, 17, "F");
      doc.setFontSize(7.5); doc.setTextColor(...GRIS); doc.setFont("helvetica", "normal");
      doc.text(t.toUpperCase(), x + 4, y + 6);
      doc.setFontSize(13); doc.setTextColor(...NEGRO); doc.setFont("helvetica", "bold");
      doc.text(v, x + 4, y + 13.5);
    });

    // Tabla
    y = 75;
    const conCambio = n > 1;
    const anchos = conCambio
      ? [58, ...idxs.map(() => (186 - 58 - 2 * 30) / idxs.length), 30, 30]
      : [58, 128];
    const xs = anchos.reduce((a, w, i) => (a.push(i ? a[i - 1] + anchos[i - 1] : 12), a), []);
    const H = 6.4;
    const celda = (txt, i, yy, opts = {}) => {
      const cx = i === 0 ? xs[0] + 2.5 : xs[i] + anchos[i] / 2;
      doc.text(String(txt), cx, yy, { align: i === 0 ? "left" : "center", ...opts });
    };

    // Encabezado de tabla
    doc.setFillColor(...NEGRO); doc.rect(12, y, 186, H + 3.5, "F");
    doc.setTextColor(255, 255, 255); doc.setFont("helvetica", "bold"); doc.setFontSize(8.5);
    const heads = ["Medición", ...idxs.map((i) => etq(i)), ...(conCambio ? ["Cambio vs. anterior", "Cambio total"] : [])];
    heads.forEach((h, i) => celda(h, i, y + 4.3));
    doc.setFont("helvetica", "normal"); doc.setFontSize(7);
    idxs.forEach((vi, k) => celda(fmtFecha(vals[vi].fecha), k + 1, y + 8.2));
    y += H + 3.5;

    let alt = false;
    filas.forEach((f) => {
      if (f.sec) {
        doc.setFillColor(...ROJO); doc.rect(12, y, 186, H, "F");
        doc.setTextColor(255, 255, 255); doc.setFont("helvetica", "bold"); doc.setFontSize(8.5);
        doc.text(f.sec, 14.5, y + 4.4);
        y += H; alt = false; return;
      }
      if (alt) { doc.setFillColor(...CLARO); doc.rect(12, y, 186, H, "F"); }
      alt = !alt;
      doc.setTextColor(...NEGRO); doc.setFontSize(9);
      doc.setFont("helvetica", f.bold ? "bold" : "normal");
      celda(`${f.label} (${f.unit})`, 0, y + 4.4);
      idxs.forEach((vi, k) => celda(fmt(f.get(vals[vi])) || "—", k + 1, y + 4.4));
      if (conCambio) {
        const c = U.cambios(f, vals);
        doc.setFont("helvetica", "bold");
        celda(signo(c.ant), idxs.length + 1, y + 4.4);
        celda(signo(c.tot), idxs.length + 2, y + 4.4);
      }
      y += H;
    });
    doc.setDrawColor(210); doc.rect(12, 75, 186, y - 75);

    // Observaciones
    if (ult.notas) {
      y += 7;
      doc.setFont("helvetica", "bold"); doc.setFontSize(10); doc.setTextColor(...NEGRO);
      doc.text("Observaciones", 12, y);
      doc.setFont("helvetica", "normal"); doc.setFontSize(9.5); doc.setTextColor(60);
      const lineas = doc.splitTextToSize(ult.notas, 186).slice(0, 5);
      doc.text(lineas, 12, y + 5.5);
      y += 5.5 + lineas.length * 4.5;
    }

    // Link de progreso
    if (link && y < 268) {
      y = Math.max(y + 8, 266);
      doc.setFillColor(...CLARO); doc.roundedRect(12, y - 5, 186, 11, 2, 2, "F");
      doc.setFont("helvetica", "bold"); doc.setFontSize(9); doc.setTextColor(...NEGRO);
      doc.text("Mira todo tu progreso y tus fotos aquí:", 15, y + 1.8);
      doc.setTextColor(...ROJO); doc.setFont("helvetica", "normal");
      doc.textWithLink("Abrir mi progreso", 85, y + 1.8, { url: link });
    }

    // ---------- Página 2: fotos ----------
    const fotoCols = idxs.filter((i) => vals[i].fotos && Object.values(vals[i].fotos).some(Boolean));
    if (fotoCols.length) {
      doc.addPage();
      encabezado(doc, CFG, "Fotos de progreso");
      doc.setTextColor(...NEGRO); doc.setFont("helvetica", "bold"); doc.setFontSize(14);
      doc.text(`${cliente.nombre} · fotos de progreso`, 12, 37);
      const lblW = 22, gap = 3;
      const cw = (186 - lblW - gap * (fotoCols.length - 1)) / fotoCols.length;
      const ch = 74;
      let yy = 43;
      doc.setFontSize(9);
      fotoCols.forEach((vi, k) => {
        const x = 12 + lblW + k * (cw + gap);
        doc.setFillColor(...NEGRO); doc.rect(x, yy, cw, 8, "F");
        doc.setTextColor(255, 255, 255); doc.setFont("helvetica", "bold");
        doc.text(`${etq(vi)} · ${fmtFecha(vals[vi].fecha)}`, x + cw / 2, yy + 5.3, { align: "center" });
      });
      yy += 10;
      for (const [k, l] of CAMPOS.FOTOS) {
        doc.setTextColor(...NEGRO); doc.setFont("helvetica", "bold"); doc.setFontSize(9);
        doc.text(l, 12, yy + ch / 2);
        for (let j = 0; j < fotoCols.length; j++) {
          const x = 12 + lblW + j * (cw + gap);
          doc.setFillColor(...CLARO); doc.rect(x, yy, cw, ch, "F");
          const ref = vals[fotoCols[j]].fotos?.[k];
          if (!ref) {
            doc.setTextColor(...GRIS); doc.setFont("helvetica", "normal");
            doc.text("Sin foto", x + cw / 2, yy + ch / 2, { align: "center" });
            continue;
          }
          try {
            const im = await cargarImagen(DB.urlFoto(ref));
            const s = Math.min(cw / im.w, ch / im.h);
            const w = im.w * s, h = im.h * s;
            doc.addImage(im.dataUrl, "JPEG", x + (cw - w) / 2, yy + (ch - h) / 2, w, h, undefined, "FAST");
          } catch {
            doc.setTextColor(...GRIS); doc.text("No se pudo cargar", x + cw / 2, yy + ch / 2, { align: "center" });
          }
        }
        yy += ch + 3;
      }
    }

    const total = doc.getNumberOfPages();
    for (let p = 1; p <= total; p++) { doc.setPage(p); pie(doc, CFG, p, total); }
    return doc.output("blob");
  }

  return { generar };
})();
