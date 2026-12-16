// Panel de Andrés: clientes, valoraciones, PDF y WhatsApp.
(() => {
  const { esc, fmt, fmtFecha, num } = U;
  const $app = document.getElementById("app");
  const CFG = window.APP_CONFIG;

  // ---------- utilidades de interfaz ----------
  const go = (h) => { if (location.hash === "#" + h) route(); else location.hash = h; };

  function toast(msg, tipo = "ok") {
    const t = document.createElement("div");
    t.className = `toast ${tipo}`;
    t.textContent = msg;
    document.body.appendChild(t);
    setTimeout(() => t.classList.add("show"), 10);
    setTimeout(() => { t.classList.remove("show"); setTimeout(() => t.remove(), 300); }, tipo === "error" ? 6000 : 2600);
  }

  const cargando = () => { $app.innerHTML = '<div class="cargando"><span class="spin"></span>Cargando…</div>'; };

  const linkProgreso = (c) => {
    const u = new URL("ver.html", location.href);
    u.hash = ""; u.search = `?t=${c.share_token}`;
    return u.href;
  };

  const etiquetaVal = (i) => (i === 0 ? "Inicio" : `Mes ${i * 3}`);

  // ---------- administradores ----------
  let ADMINS = [], YO = null;
  const nombreAdmin = (id) => ADMINS.find((a) => a.id === id)?.nombre || "sin asignar";
  const varios = () => ADMINS.length > 1;
  async function cargarAdmins() {
    [ADMINS, YO] = await Promise.all([DB.admins(), DB.miId()]);
    const yo = document.getElementById("yo");
    const mio = ADMINS.find((a) => a.id === YO);
    yo.hidden = DB.demo || !mio;
    if (mio) yo.textContent = mio.nombre;
  }

  // Comprime la foto en el celular antes de subirla (más rápida y ocupa poco)
  async function comprimir(file, max = DB.demo ? 640 : 1280, calidad = 0.82) {
    let src;
    try { src = await createImageBitmap(file, { imageOrientation: "from-image" }); }
    catch {
      src = await new Promise((res, rej) => {
        const img = new Image(); img.onload = () => res(img); img.onerror = rej;
        img.src = URL.createObjectURL(file);
      });
    }
    const w = src.width, h = src.height, k = Math.min(1, max / Math.max(w, h));
    const cv = document.createElement("canvas");
    cv.width = Math.round(w * k); cv.height = Math.round(h * k);
    cv.getContext("2d").drawImage(src, 0, 0, cv.width, cv.height);
    return await new Promise((res) => cv.toBlob(res, "image/jpeg", calidad));
  }

  // ---------- router ----------
  async function route() {
    const h = location.hash.slice(1) || "/";
    const p = h.split("/").filter(Boolean);
    document.getElementById("btn-salir").hidden = DB.demo;
    try {
      if (!DB.demo) {
        const s = await DB.sesion();
        if (!s && p[0] !== "login") return go("/login");
        if (s && p[0] === "login") return go("/");
      }
      window.scrollTo(0, 0);
      if (p[0] === "login") return vLogin();
      await cargarAdmins();
      if (!DB.demo && !ADMINS.some((a) => a.id === YO)) return vPerfil(true);
      if (p[0] === "perfil") return vPerfil(false);
      if (!p.length) return vClientes();
      if (p[0] === "nuevo-cliente") return vClienteForm(null);
      if (p[0] === "c" && p[1]) {
        if (p[2] === "editar") return vClienteForm(p[1]);
        if (p[2] === "v") return vValoracionForm(p[1], p[3] === "nueva" ? null : p[3]);
        return vCliente(p[1]);
      }
      go("/");
    } catch (e) {
      console.error(e);
      $app.innerHTML = `<div class="card error"><h2>Algo salió mal</h2><p>${esc(e.message)}</p>
        <a class="btn" href="#/">Volver al inicio</a></div>`;
    }
  }
  window.addEventListener("hashchange", route);

  // ---------- Login ----------
  function vLogin() {
    document.getElementById("btn-salir").hidden = true;
    $app.innerHTML = `
      <div class="login card">
        <h1>Bienvenido, ${esc(CFG.ENTRENADOR.split(" ")[0])}</h1>
        <p class="muted">Entra para ver a tus clientes.</p>
        <form id="f">
          <label>Correo<input name="email" type="email" autocomplete="username" required></label>
          <label>Clave<input name="password" type="password" autocomplete="current-password" required></label>
          <button class="btn primary full" type="submit">Entrar</button>
        </form>
      </div>`;
    document.getElementById("f").onsubmit = async (e) => {
      e.preventDefault();
      const b = e.target.querySelector("button"); b.disabled = true; b.textContent = "Entrando…";
      try {
        const fd = new FormData(e.target);
        await DB.entrar(fd.get("email").trim(), fd.get("password"));
        go("/");
      } catch (err) {
        toast(/invalid/i.test(err.message) ? "Correo o clave incorrectos" : err.message, "error");
        b.disabled = false; b.textContent = "Entrar";
      }
    };
  }

  // ---------- Nombre del administrador ----------
  function vPerfil(primeraVez) {
    const mio = ADMINS.find((a) => a.id === YO);
    $app.innerHTML = `
      ${primeraVez ? "" : '<a class="volver" href="#/">← Mis clientes</a>'}
      <div class="login card">
        <h1>${primeraVez ? "¿Cómo te llamas?" : "Tu nombre"}</h1>
        <p class="muted">Así te verán los demás administradores, por ejemplo: <b>«A cargo de ${esc(mio?.nombre || "Mario")}»</b>.</p>
        <form id="f">
          <label>Nombre<input name="nombre" required maxlength="40" autocomplete="given-name" value="${esc(mio?.nombre)}"></label>
          <button class="btn primary full" type="submit">${primeraVez ? "Continuar" : "Guardar"}</button>
        </form>
      </div>`;
    document.getElementById("f").onsubmit = async (e) => {
      e.preventDefault();
      const b = e.target.querySelector("button"); b.disabled = true;
      try {
        await DB.guardarMiNombre(new FormData(e.target).get("nombre").trim());
        toast("Listo");
        go("/");
      } catch (err) { toast(err.message, "error"); b.disabled = false; }
    };
  }

  // ---------- Lista de clientes ----------
  async function vClientes() {
    cargando();
    const [clientes, res] = await Promise.all([DB.clientes(), DB.resumen()]);
    const hoy = U.hoyISO();
    const info = (c) => {
      const fechas = res.filter((r) => r.cliente_id === c.id).map((r) => r.fecha).sort();
      const ult = fechas[fechas.length - 1] || null;
      const prox = ult ? U.masMeses(ult) : null;
      return { n: fechas.length, ult, prox, vencida: prox && prox <= hoy };
    };
    const items = clientes.map((c) => ({ c, ...info(c) }));
    const pendientes = items.filter((x) => x.vencida).length;
    const mios = clientes.filter((c) => c.owner === YO).length;
    let filtro = varios() ? (localStorage.getItem("filtro-clientes") || "todos") : "todos";

    $app.innerHTML = `
      <div class="head-row">
        <div><h1>${varios() ? "Clientes" : "Mis clientes"}</h1>
          <p class="muted">${clientes.length} cliente${clientes.length === 1 ? "" : "s"}${pendientes ? ` · <b class="rojo">${pendientes} con valoración pendiente</b>` : ""}</p></div>
        <a class="btn primary" href="#/nuevo-cliente">+ Nuevo cliente</a>
      </div>
      ${varios() && clientes.length ? `
        <div class="tabs" role="tablist">
          <button type="button" data-f="todos">Todos <span>${clientes.length}</span></button>
          <button type="button" data-f="mios">A mi cargo <span>${mios}</span></button>
        </div>` : ""}
      ${clientes.length > 4 ? '<input id="buscar" class="buscar" type="search" placeholder="Buscar cliente…">' : ""}
      <div id="lista" class="lista">
        ${items.length ? items.map(({ c, n, ult, prox, vencida }) => `
          <a class="cliente-card" href="#/c/${c.id}" data-nombre="${esc(c.nombre.toLowerCase())}" data-mio="${c.owner === YO ? 1 : 0}">
            <span class="avatar">${esc(c.nombre.trim().split(/\s+/).map((w) => w[0]).slice(0, 2).join("").toUpperCase())}</span>
            <span class="cc-txt"><b>${esc(c.nombre)}</b>
              <small>${n ? `${n} valoración${n === 1 ? "" : "es"} · última ${fmtFecha(ult)}` : "Sin valoraciones todavía"}</small>
              ${varios() ? `<small class="encargado">A cargo de ${esc(c.owner === YO ? "ti" : nombreAdmin(c.owner))}</small>` : ""}</span>
            ${prox ? `<span class="badge ${vencida ? "rojo" : ""}">${vencida ? "Toca valorar" : "Próxima"}<br>${fmtFecha(prox)}</span>` : '<span class="badge rojo">Primera<br>valoración</span>'}
          </a>`).join("") : `
          <div class="vacio card"><h2>Aún no tienes clientes</h2>
            <p class="muted">Agrega el primero para empezar a registrar sus valoraciones.</p>
            <a class="btn primary" href="#/nuevo-cliente">+ Agregar cliente</a></div>`}
      </div>`;
    const b = document.getElementById("buscar");
    const aplicar = () => {
      const q = (b?.value || "").toLowerCase().trim();
      document.querySelectorAll(".cliente-card").forEach((el) => {
        el.hidden = (q && !el.dataset.nombre.includes(q)) || (filtro === "mios" && el.dataset.mio !== "1");
      });
      document.querySelectorAll(".tabs button").forEach((t) => t.classList.toggle("activo", t.dataset.f === filtro));
    };
    if (b) b.oninput = aplicar;
    document.querySelectorAll(".tabs button").forEach((t) => {
      t.onclick = () => { filtro = t.dataset.f; localStorage.setItem("filtro-clientes", filtro); aplicar(); };
    });
    aplicar();
  }

  // ---------- Formulario de cliente ----------
  async function vClienteForm(id) {
    cargando();
    const c = id ? await DB.cliente(id) : { fecha_inicio: U.hoyISO() };
    $app.innerHTML = `
      <a class="volver" href="${id ? `#/c/${id}` : "#/"}">← Volver</a>
      <h1>${id ? "Editar cliente" : "Nuevo cliente"}</h1>
      <form id="f" class="card form">
        <label>Nombre completo *<input name="nombre" required value="${esc(c.nombre)}" autocomplete="off"></label>
        <label>WhatsApp<input name="telefono" type="tel" inputmode="tel" placeholder="Ej: 300 123 4567" value="${esc(c.telefono)}"></label>
        <label>Correo<input name="correo" type="email" value="${esc(c.correo)}"></label>
        <label>Objetivo<input name="objetivo" placeholder="Ej: bajar grasa, ganar masa muscular…" value="${esc(c.objetivo)}"></label>
        <label>Fecha de inicio del proceso<input name="fecha_inicio" type="date" value="${esc(c.fecha_inicio)}"></label>
        ${varios() ? `<label>A cargo de<select name="owner">${ADMINS.map((a) => `
          <option value="${esc(a.id)}" ${a.id === (c.owner || YO) ? "selected" : ""}>${esc(a.nombre)}${a.id === YO ? " (yo)" : ""}</option>`).join("")}
        </select></label>` : ""}
        <div class="acciones">
          <button class="btn primary" type="submit">Guardar</button>
          ${id ? '<button class="btn peligro" type="button" id="borrar">Eliminar cliente</button>' : ""}
        </div>
      </form>`;
    const f = document.getElementById("f");
    f.onsubmit = async (e) => {
      e.preventDefault();
      const b = f.querySelector("[type=submit]"); b.disabled = true; b.textContent = "Guardando…";
      try {
        const fd = Object.fromEntries(new FormData(f));
        const row = await DB.guardarCliente({ ...fd, id, nombre: fd.nombre.trim() });
        toast("Cliente guardado");
        go(`/c/${row.id}`);
      } catch (err) { toast(err.message, "error"); b.disabled = false; b.textContent = "Guardar"; }
    };
    const del = document.getElementById("borrar");
    if (del) del.onclick = async () => {
      if (!confirm(`¿Eliminar a ${c.nombre} con TODAS sus valoraciones y fotos?\nEsto no se puede deshacer.`)) return;
      del.disabled = true;
      try { await DB.borrarCliente(id); toast("Cliente eliminado"); go("/"); }
      catch (err) { toast(err.message, "error"); del.disabled = false; }
    };
  }

  // ---------- Ficha del cliente ----------
  async function vCliente(id) {
    cargando();
    const [c, vals] = await Promise.all([DB.cliente(id), DB.valoraciones(id)]);
    const ult = vals[vals.length - 1];
    const prox = ult ? U.masMeses(ult.fecha) : null;
    const peso = U.filas()[1];
    const camb = U.cambios(peso, vals);
    const link = linkProgreso(c);
    const wa = U.waNumero(c.telefono);

    $app.innerHTML = `
      <a class="volver" href="#/">← Mis clientes</a>
      <div class="card ficha">
        <div class="head-row">
          <div><h1>${esc(c.nombre)}</h1>
            ${varios() ? `<p class="encargado">A cargo de <b>${esc(c.owner === YO ? `${nombreAdmin(YO)} (tú)` : nombreAdmin(c.owner))}</b></p>` : ""}
            <p class="muted">${[c.objetivo && `Objetivo: ${esc(c.objetivo)}`, c.fecha_inicio && `Inicio: ${fmtFecha(c.fecha_inicio)}`, c.telefono && `📱 ${esc(c.telefono)}`].filter(Boolean).join(" · ") || "Sin datos adicionales"}</p></div>
          <a class="btn ghost sm" href="#/c/${id}/editar">Editar</a>
        </div>
        <div class="stats">
          <div><small>Valoraciones</small><b>${vals.length}</b></div>
          <div><small>Peso actual</small><b>${ult && num(ult.peso) !== null ? `${fmt(ult.peso)} kg` : "—"}</b></div>
          <div><small>Cambio de peso</small><b>${U.deltaHTML(camb.tot)}</b></div>
          <div><small>Próxima valoración</small><b>${prox ? fmtFecha(prox) : "—"}</b></div>
        </div>
        <div class="acciones">
          <a class="btn primary" href="#/c/${id}/v/nueva">+ Nueva valoración</a>
          ${vals.length ? `
            <button class="btn wa" id="pdf-wa">📄 Enviar PDF por WhatsApp</button>
            <button class="btn ghost" id="link-wa">🔗 Enviar link por WhatsApp</button>
            <button class="btn ghost" id="copiar">Copiar link de progreso</button>
            <button class="btn ghost" id="pdf-dl">Descargar PDF</button>` : ""}
        </div>
        ${vals.length && !wa ? '<p class="aviso">Agrega el WhatsApp del cliente (botón Editar) para abrir su chat directo.</p>' : ""}
      </div>

      ${vals.length ? `
        <h2>Progreso</h2>
        <div class="card">${U.tablaProgreso(vals)}</div>
        <h2>Fotos</h2>
        <div class="card">${U.galeria(vals, DB.urlFoto)}</div>
        <h2>Valoraciones</h2>
        <div class="card lista-vals">${vals.map((v, i) => `
          <a href="#/c/${id}/v/${v.id}"><b>${etiquetaVal(i)}</b><span>${fmtFecha(v.fecha)}</span>
            <span class="muted">${num(v.peso) !== null ? `${fmt(v.peso)} kg` : ""}${varios() && v.owner ? ` · por ${esc(nombreAdmin(v.owner))}` : ""}</span><span class="editar">Editar →</span></a>`).reverse().join("")}
        </div>` : `
        <div class="card vacio"><h2>Sin valoraciones</h2>
          <p class="muted">Registra la valoración de inicio con las medidas, los pliegues y las 3 fotos.</p>
          <a class="btn primary" href="#/c/${id}/v/nueva">+ Valoración de inicio</a></div>`}`;

    if (!vals.length) return;
    const fechaUlt = fmtFecha(ult.fecha);
    const texto = `Hola ${c.nombre.split(" ")[0]} 💪, aquí está tu valoración del ${fechaUlt}.\n\nMira todo tu progreso aquí: ${link}\n\n${CFG.ESLOGAN} — ${CFG.ENTRENADOR}`;
    const nombreArchivo = `Valoracion_${c.nombre.replace(/[^\wáéíóúñÁÉÍÓÚÑ]+/g, "_")}_${ult.fecha}.pdf`;

    const abrirWA = (msg) => {
      const url = wa ? `https://wa.me/${wa}?text=${encodeURIComponent(msg)}` : `https://wa.me/?text=${encodeURIComponent(msg)}`;
      window.open(url, "_blank", "noopener");
    };
    const descargar = (blob) => {
      const a = document.createElement("a");
      a.href = URL.createObjectURL(blob); a.download = nombreArchivo;
      document.body.appendChild(a); a.click(); a.remove();
      setTimeout(() => URL.revokeObjectURL(a.href), 4000);
    };
    const generar = async (btn) => {
      const txt = btn.textContent; btn.disabled = true; btn.textContent = "Creando PDF…";
      try { return await PDF.generar(c, vals, link); }
      finally { btn.disabled = false; btn.textContent = txt; }
    };

    document.getElementById("pdf-wa").onclick = async (e) => {
      try {
        const blob = await generar(e.currentTarget);
        const file = new File([blob], nombreArchivo, { type: "application/pdf" });
        if (navigator.canShare && navigator.canShare({ files: [file] })) {
          try { await navigator.share({ files: [file], text: texto }); }
          catch (err) { if (err.name !== "AbortError") throw err; }
        } else {
          descargar(blob);
          toast("PDF descargado. Adjúntalo en el chat que se abrió.");
          abrirWA(texto);
        }
      } catch (err) { console.error(err); toast("No se pudo crear el PDF: " + err.message, "error"); }
    };
    document.getElementById("pdf-dl").onclick = async (e) => {
      try { descargar(await generar(e.currentTarget)); } catch (err) { toast(err.message, "error"); }
    };
    document.getElementById("link-wa").onclick = () => abrirWA(texto);
    document.getElementById("copiar").onclick = async () => {
      try { await navigator.clipboard.writeText(link); toast("Link copiado"); }
      catch { prompt("Copia este link:", link); }
    };
  }

  // ---------- Formulario de valoración ----------
  async function vValoracionForm(cid, vid) {
    cargando();
    const [c, vals] = await Promise.all([DB.cliente(cid), DB.valoraciones(cid)]);
    const v = vid ? vals.find((x) => x.id === vid) : null;
    if (vid && !v) throw new Error("Valoración no encontrada");
    const idx = v ? vals.indexOf(v) : vals.length;
    const anterior = idx > 0 ? vals[idx - 1] : null;
    const fechaDef = v ? v.fecha : (vals.length ? U.hoyISO() : (c.fecha_inicio || U.hoyISO()));
    const val = (n) => (n === null || n === undefined ? "" : String(n).replace(".", ","));
    const pista = (x) => (x !== null && x !== undefined && x !== "" ? `<small class="ant">antes: ${fmt(num(x))}</small>` : "");

    const campo = (name, label, valor, ant, unidad) => `
      <label class="num"><span>${label} <small>${unidad}</small></span>
        <input name="${name}" inputmode="decimal" autocomplete="off" value="${esc(val(valor))}" placeholder="—">${pista(ant)}</label>`;

    const fotos = { ...(v?.fotos || {}) };   // refs actuales
    const nuevas = {};                       // blobs por subir
    const quitar = new Set();

    $app.innerHTML = `
      <a class="volver" href="#/c/${cid}">← ${esc(c.nombre)}</a>
      <h1>${v ? "Editar" : "Nueva"} valoración · ${etiquetaVal(idx)}</h1>
      <form id="f" class="form-val">
        <div class="card">
          <h3>Datos generales</h3>
          <div class="grid">
            <label class="num"><span>Fecha</span><input name="fecha" type="date" required value="${esc(fechaDef)}"></label>
            ${campo("peso", "Peso", v?.peso, anterior?.peso, "kg")}
            ${campo("grasa", "% Grasa corporal", v?.grasa, anterior?.grasa, "%")}
          </div>
        </div>
        <div class="card">
          <h3>Medidas corporales <small>cm · cinta métrica</small></h3>
          <div class="grid">${CAMPOS.MEDIDAS.map(([k, l]) => campo(`m_${k}`, l, v?.medidas?.[k], anterior?.medidas?.[k], "cm")).join("")}</div>
        </div>
        <div class="card">
          <h3>Pliegues cutáneos <small>mm · plicómetro</small></h3>
          <div class="grid">${CAMPOS.PLIEGUES.map(([k, l]) => campo(`p_${k}`, l, v?.pliegues?.[k], anterior?.pliegues?.[k], "mm")).join("")}</div>
          <p class="muted suma">Suma de pliegues: <b id="suma">—</b></p>
        </div>
        <div class="card">
          <h3>Fotos <small>frontal, lateral y posterior</small></h3>
          <div class="fotos-input">${CAMPOS.FOTOS.map(([k, l]) => `
            <div class="foto-slot" data-k="${k}">
              <label class="foto-box">
                <input type="file" accept="image/*" hidden>
                <img alt="" ${fotos[k] ? `src="${esc(DB.urlFoto(fotos[k]))}"` : "hidden"}>
                <span class="ph">📷<br>${l}</span>
              </label>
              <button type="button" class="quitar" ${fotos[k] ? "" : "hidden"}>Quitar</button>
              <small>${l}</small>
            </div>`).join("")}
          </div>
        </div>
        <div class="card">
          <h3>Observaciones <small>salen en el PDF y en el link del cliente</small></h3>
          <textarea name="notas" rows="3" placeholder="Ej: buen avance, ajustar alimentación los fines de semana…">${esc(v?.notas)}</textarea>
        </div>
        <div class="barra-guardar">
          ${v ? '<button type="button" class="btn peligro" id="borrar">Eliminar</button>' : ""}
          <button class="btn primary" type="submit">Guardar valoración</button>
        </div>
      </form>`;

    const f = document.getElementById("f");

    // Suma de pliegues en vivo
    const actualizarSuma = () => {
      const vs = CAMPOS.PLIEGUES.map(([k]) => num(f.elements[`p_${k}`].value)).filter((x) => x !== null);
      document.getElementById("suma").textContent = vs.length ? `${fmt(vs.reduce((a, b) => a + b, 0))} mm` : "—";
    };
    f.addEventListener("input", (e) => { if (e.target.name?.startsWith("p_")) actualizarSuma(); });
    actualizarSuma();

    // Fotos
    f.querySelectorAll(".foto-slot").forEach((slot) => {
      const k = slot.dataset.k;
      const inp = slot.querySelector("input"), img = slot.querySelector("img"), q = slot.querySelector(".quitar");
      inp.onchange = async () => {
        const file = inp.files[0]; if (!file) return;
        slot.classList.add("procesando");
        try {
          nuevas[k] = await comprimir(file);
          quitar.delete(k);
          img.src = URL.createObjectURL(nuevas[k]); img.hidden = false; q.hidden = false;
        } catch { toast("No se pudo leer esa foto", "error"); }
        slot.classList.remove("procesando");
        inp.value = "";
      };
      q.onclick = () => {
        delete nuevas[k];
        if (fotos[k]) quitar.add(k);
        img.hidden = true; img.removeAttribute("src"); q.hidden = true;
      };
    });

    f.onsubmit = async (e) => {
      e.preventDefault();
      const fd = new FormData(f);
      const numeros = (pref, lista) => Object.fromEntries(lista
        .map(([k]) => [k, num(fd.get(`${pref}_${k}`))]).filter(([, x]) => x !== null));
      const datos = {
        id: v?.id, cliente_id: cid, fecha: fd.get("fecha"),
        peso: num(fd.get("peso")), grasa: num(fd.get("grasa")),
        medidas: numeros("m", CAMPOS.MEDIDAS), pliegues: numeros("p", CAMPOS.PLIEGUES),
        notas: (fd.get("notas") || "").trim(),
      };
      const malos = [...f.querySelectorAll("input[inputmode=decimal]")].filter((i) => i.value.trim() && num(i.value) === null);
      if (malos.length) { malos[0].focus(); return toast("Hay un número mal escrito", "error"); }

      const b = f.querySelector("[type=submit]"); b.disabled = true;
      const subidas = [];
      try {
        const finales = { ...fotos };
        const viejas = [];
        const ks = Object.keys(nuevas);
        for (let i = 0; i < ks.length; i++) {
          b.textContent = `Subiendo foto ${i + 1} de ${ks.length}…`;
          const ref = await DB.subirFoto(nuevas[ks[i]], cid);
          subidas.push(ref);
          if (finales[ks[i]]) viejas.push(finales[ks[i]]);
          finales[ks[i]] = ref;
        }
        quitar.forEach((k) => { if (finales[k]) viejas.push(finales[k]); delete finales[k]; });
        b.textContent = "Guardando…";
        await DB.guardarValoracion({ ...datos, fotos: finales });
        await DB.borrarFotos(viejas);
        toast("Valoración guardada");
        go(`/c/${cid}`);
      } catch (err) {
        console.error(err);
        await DB.borrarFotos(subidas).catch(() => {});
        toast("No se guardó: " + err.message, "error");
        b.disabled = false; b.textContent = "Guardar valoración";
      }
    };

    const del = document.getElementById("borrar");
    if (del) del.onclick = async () => {
      if (!confirm(`¿Eliminar la valoración del ${fmtFecha(v.fecha)} con sus fotos?\nEsto no se puede deshacer.`)) return;
      del.disabled = true;
      try { await DB.borrarValoracion(v); toast("Valoración eliminada"); go(`/c/${cid}`); }
      catch (err) { toast(err.message, "error"); del.disabled = false; }
    };
  }

  // ---------- arranque ----------
  document.getElementById("btn-salir").onclick = async () => { await DB.salir(); go("/login"); };
  if (DB.demo) document.getElementById("demo").hidden = false;
  route();
})();
