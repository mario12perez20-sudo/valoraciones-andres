-- =====================================================================
--  Cambio 002: todos los administradores ven todos los clientes,
--  y cada cliente queda "a cargo de" un administrador (columna owner).
--  Pegar en Supabase → SQL Editor → Run (después de schema.sql).
--  Seguridad: solo pueden entrar los usuarios creados a mano en
--  Authentication → Users (el registro público está desactivado).
-- =====================================================================

-- ---------- Administradores (nombre que ven los demás) ----------
create table if not exists public.admins (
  id      uuid primary key default auth.uid() references auth.users(id) on delete cascade,
  nombre  text not null,
  creado  timestamptz not null default now()
);
revoke all on public.admins from anon;
grant select, insert, update on public.admins to authenticated;
alter table public.admins enable row level security;

drop policy if exists "admins se ven entre sí" on public.admins;
create policy "admins se ven entre sí" on public.admins
  for select to authenticated using (true);

drop policy if exists "cada admin pone su nombre" on public.admins;
create policy "cada admin pone su nombre" on public.admins
  for insert to authenticated with check (id = auth.uid());

drop policy if exists "cada admin cambia su nombre" on public.admins;
create policy "cada admin cambia su nombre" on public.admins
  for update to authenticated using (id = auth.uid()) with check (id = auth.uid());

-- ---------- Clientes y valoraciones compartidos entre admins ----------
drop policy if exists "clientes del dueño" on public.clientes;
drop policy if exists "clientes compartidos entre admins" on public.clientes;
create policy "clientes compartidos entre admins" on public.clientes
  for all to authenticated using (true) with check (true);

drop policy if exists "valoraciones del dueño" on public.valoraciones;
drop policy if exists "valoraciones compartidas entre admins" on public.valoraciones;
create policy "valoraciones compartidas entre admins" on public.valoraciones
  for all to authenticated using (true) with check (true);

-- ---------- Fotos: cualquier admin puede subir y borrar ----------
drop policy if exists "subir fotos propias" on storage.objects;
drop policy if exists "ver fotos propias" on storage.objects;
drop policy if exists "borrar fotos propias" on storage.objects;

drop policy if exists "admins suben fotos" on storage.objects;
create policy "admins suben fotos" on storage.objects
  for insert to authenticated with check (bucket_id = 'fotos');

drop policy if exists "admins ven fotos" on storage.objects;
create policy "admins ven fotos" on storage.objects
  for select to authenticated using (bucket_id = 'fotos');

drop policy if exists "admins borran fotos" on storage.objects;
create policy "admins borran fotos" on storage.objects
  for delete to authenticated using (bucket_id = 'fotos');
