# Valoraciones · Andrés Lemus

Web para que Andrés registre las valoraciones trimestrales de sus clientes (medidas,
pliegues, % de grasa y 3 fotos), les mande el PDF por WhatsApp y les comparta un
link donde ven su progreso, sin usuario ni clave.

- **Web:** archivos de esta carpeta (se publica gratis en GitHub Pages).
- **Datos y fotos:** Supabase (plan gratis). Nada se guarda en el navegador.

---

## 1. Crear la base de datos en Supabase (una sola vez)

1. Entra a https://supabase.com y crea una cuenta gratis.
2. **New project** → ponle un nombre (ej. `valoraciones-andres`), crea una clave para la
   base de datos (guárdala) y elige la región **East US** o **South America (São Paulo)**.
3. Cuando termine de crearse: menú izquierdo **SQL Editor** → **New query** →
   pega TODO el contenido de [`supabase/schema.sql`](supabase/schema.sql) → **Run**.
   Debe decir "Success".
   Luego, en otra consulta, pega y corre [`supabase/002_admins_compartidos.sql`](supabase/002_admins_compartidos.sql)
   (hace que todos los administradores vean todos los clientes).
4. **Authentication → Users → Add user → Create new user**: el correo y la clave de
   cada administrador (marca *Auto Confirm User*). Ese es su acceso a la web.
   La primera vez que entra, la web le pregunta su nombre; así sale en cada cliente
   como «A cargo de Mario». Todos los administradores ven y editan todos los clientes.
5. **Authentication → Sign In / Providers**: desactiva **Allow new users to sign up**,
   para que nadie más pueda crearse una cuenta.
6. **Project Settings → API** (o el botón **Connect**): copia
   - **Project URL**
   - la clave **anon public** (también llamada *publishable*).

   Pégalas en [`config.js`](config.js). La clave *anon* es pública por diseño; la
   seguridad la dan las reglas de la base de datos. **Nunca** uses la clave `service_role`.

## 2. Publicar en GitHub Pages

1. Crea un repositorio en GitHub (ej. `valoraciones`) y sube el contenido de esta carpeta
   `web/` (que `index.html` quede en la raíz del repositorio).
2. En el repositorio: **Settings → Pages → Branch: main / (root) → Save**.
3. En 1–2 minutos queda en `https://TU-USUARIO.github.io/valoraciones/`.
4. En Supabase: **Authentication → URL Configuration → Site URL** = esa dirección.

En el celular de Andrés: abrir la dirección → menú del navegador → **Agregar a la
pantalla de inicio**. Queda como una app.

## 3. Cómo la usa Andrés

1. **+ Nuevo cliente**: nombre, WhatsApp, objetivo, fecha de inicio.
2. **+ Nueva valoración** (al inicio y cada 3 meses): peso, % grasa, medidas, pliegues
   y las 3 fotos (frontal, lateral, posterior) con la cámara. Debajo de cada casilla
   aparece el valor anterior para comparar al momento.
3. En la ficha del cliente ve la tabla con lo que subió (▲) o bajó (▼) y las fotos lado a lado.
4. **📄 Enviar PDF por WhatsApp**: en el celular abre el menú de compartir → WhatsApp →
   el cliente. En el PC descarga el PDF y abre el chat para adjuntarlo.
5. **🔗 Enviar link por WhatsApp**: el cliente abre su página de progreso, sin usuario.

## Privacidad

- Solo Andrés (con su correo y clave) puede ver, crear o borrar datos.
- Cada cliente tiene un link con un código largo y aleatorio; solo ve lo suyo.
- Las fotos no se pueden listar; solo se ven con su dirección exacta.
- Las fotos corporales son datos sensibles: pedirle a cada cliente su autorización
  para guardarlas y compartirlas por este medio.

## Probar sin base de datos

Si `config.js` está vacío la web entra en **MODO DEMO** (banner rojo): todo queda
solo en ese navegador. Sirve únicamente para ver cómo funciona.
