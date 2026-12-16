// Acceso a datos. Con Supabase configurado todo se guarda en la base de datos.
// Sin configurar, entra en MODO DEMO (solo para probar la web; avisa con un banner rojo).
window.DB = (() => {
  const CFG = window.APP_CONFIG || {};
  const DEMO = !CFG.SUPABASE_URL || !CFG.SUPABASE_ANON_KEY;
  const BUCKET = "fotos";
  const sb = DEMO ? null : window.supabase.createClient(CFG.SUPABASE_URL, CFG.SUPABASE_ANON_KEY);

  const ok = ({ data, error }) => { if (error) throw new Error(error.message); return data; };

  // ---------- modo demo (localStorage) ----------
  const KEY = "demo-valoraciones";
  const load = () => JSON.parse(localStorage.getItem(KEY) || '{"clientes":[],"valoraciones":[]}');
  const save = (d) => {
    try { localStorage.setItem(KEY, JSON.stringify(d)); }
    catch { throw new Error("Modo demo lleno: el navegador no guarda más fotos. Conecta Supabase."); }
  };
  const nuevoId = () => crypto.randomUUID();
  const token = () => crypto.randomUUID().replace(/-/g, "") + crypto.randomUUID().replace(/-/g, "");

  let userId = null;
  async function uid() {
    if (DEMO) return "demo";
    if (userId) return userId;
    const { data } = await sb.auth.getUser();
    userId = data?.user?.id || null;
    return userId;
  }

  return {
    demo: DEMO,

    // ---------- sesión ----------
    async sesion() {
      if (DEMO) return { user: { email: "demo" } };
      return ok(await sb.auth.getSession()).session;
    },
    async entrar(email, password) {
      if (DEMO) return;
      ok(await sb.auth.signInWithPassword({ email, password }));
      userId = null;
    },
    async salir() { if (!DEMO) await sb.auth.signOut(); userId = null; },

    // ---------- administradores ----------
    async miId() { return uid(); },
    async admins() {
      if (DEMO) return [{ id: "demo", nombre: "Demo" }];
      return ok(await sb.from("admins").select("id,nombre").order("nombre"));
    },
    async guardarMiNombre(nombre) {
      if (DEMO) return;
      ok(await sb.from("admins").upsert({ id: await uid(), nombre }));
    },

    // ---------- clientes ----------
    async clientes() {
      if (DEMO) return load().clientes.sort((a, b) => a.nombre.localeCompare(b.nombre));
      return ok(await sb.from("clientes").select("*").order("nombre"));
    },
    async cliente(id) {
      if (DEMO) {
        const c = load().clientes.find((x) => x.id === id);
        if (!c) throw new Error("Cliente no encontrado");
        return c;
      }
      return ok(await sb.from("clientes").select("*").eq("id", id).single());
    },
    async guardarCliente(c) {
      const campos = { nombre: c.nombre, telefono: c.telefono || null, correo: c.correo || null,
        objetivo: c.objetivo || null, fecha_inicio: c.fecha_inicio || null };
      if (c.owner) campos.owner = c.owner;   // admin a cargo
      else if (DEMO) campos.owner = "demo";
      if (DEMO) {
        const d = load();
        let row = d.clientes.find((x) => x.id === c.id);
        if (row) Object.assign(row, campos);
        else { row = { id: nuevoId(), share_token: token(), creado: new Date().toISOString(), ...campos }; d.clientes.push(row); }
        save(d); return row;
      }
      if (c.id) return ok(await sb.from("clientes").update(campos).eq("id", c.id).select().single());
      return ok(await sb.from("clientes").insert(campos).select().single());
    },
    async borrarCliente(id) {
      const vals = await this.valoraciones(id);
      await this.borrarFotos(vals.flatMap((v) => Object.values(v.fotos || {})));
      if (DEMO) {
        const d = load();
        d.clientes = d.clientes.filter((x) => x.id !== id);
        d.valoraciones = d.valoraciones.filter((x) => x.cliente_id !== id);
        return save(d);
      }
      ok(await sb.from("clientes").delete().eq("id", id));
    },

    // Fechas de todas las valoraciones (para la lista de clientes)
    async resumen() {
      if (DEMO) return load().valoraciones.map(({ cliente_id, fecha }) => ({ cliente_id, fecha }));
      return ok(await sb.from("valoraciones").select("cliente_id,fecha"));
    },

    // ---------- valoraciones ----------
    async valoraciones(clienteId) {
      if (DEMO) return load().valoraciones.filter((v) => v.cliente_id === clienteId)
        .sort((a, b) => a.fecha.localeCompare(b.fecha));
      return ok(await sb.from("valoraciones").select("*").eq("cliente_id", clienteId)
        .order("fecha").order("creado"));
    },
    async guardarValoracion(v) {
      const campos = { cliente_id: v.cliente_id, fecha: v.fecha, peso: v.peso, grasa: v.grasa,
        medidas: v.medidas, pliegues: v.pliegues, fotos: v.fotos, notas: v.notas || null };
      if (DEMO) {
        const d = load();
        let row = d.valoraciones.find((x) => x.id === v.id);
        if (row) Object.assign(row, campos);
        else { row = { id: nuevoId(), creado: new Date().toISOString(), ...campos }; d.valoraciones.push(row); }
        save(d); return row;
      }
      if (v.id) return ok(await sb.from("valoraciones").update(campos).eq("id", v.id).select().single());
      return ok(await sb.from("valoraciones").insert(campos).select().single());
    },
    async borrarValoracion(v) {
      await this.borrarFotos(Object.values(v.fotos || {}));
      if (DEMO) {
        const d = load();
        d.valoraciones = d.valoraciones.filter((x) => x.id !== v.id);
        return save(d);
      }
      ok(await sb.from("valoraciones").delete().eq("id", v.id));
    },

    // ---------- fotos ----------
    async subirFoto(blob, clienteId) {
      if (DEMO) {
        return await new Promise((res) => { const r = new FileReader(); r.onload = () => res(r.result); r.readAsDataURL(blob); });
      }
      const path = `${await uid()}/${clienteId}/${crypto.randomUUID()}.jpg`;
      ok(await sb.storage.from(BUCKET).upload(path, blob, { contentType: "image/jpeg", upsert: false }));
      return path;
    },
    urlFoto(ref) {
      if (!ref) return "";
      if (ref.startsWith("data:") || DEMO) return ref;
      return sb.storage.from(BUCKET).getPublicUrl(ref).data.publicUrl;
    },
    async borrarFotos(refs) {
      const paths = refs.filter((r) => r && !r.startsWith("data:"));
      if (DEMO || !paths.length) return;
      const { error } = await sb.storage.from(BUCKET).remove(paths);
      if (error) console.warn("No se pudieron borrar algunas fotos:", error.message);
    },

    // ---------- página pública del cliente ----------
    async progreso(tok) {
      if (DEMO) {
        const d = load();
        const c = d.clientes.find((x) => x.share_token === tok);
        if (!c) return null;
        return { cliente: c, valoraciones: d.valoraciones.filter((v) => v.cliente_id === c.id)
          .sort((a, b) => a.fecha.localeCompare(b.fecha)) };
      }
      return ok(await sb.rpc("progreso_cliente", { p_token: tok }));
    },
  };
})();
