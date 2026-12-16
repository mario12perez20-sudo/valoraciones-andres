-- =====================================================================
--  Base de datos: Valoraciones de clientes · Andrés Lemus
--  Pegar TODO este archivo en Supabase → SQL Editor → New query → Run
-- =====================================================================

-- ---------- Clientes ----------
create table if not exists public.clientes (
  id           uuid primary key default gen_random_uuid(),
  owner        uuid not null default auth.uid() references auth.users(id) on delete cascade,
  nombre       text not null,
  telefono     text,
  correo       text,
  objetivo     text,
  fecha_inicio date,
  -- token largo y aleatorio para el link de progreso que se comparte al cliente
  share_token  text not null unique default replace(gen_random_uuid()::text, '-', ''),
  creado       timestamptz not null default now()
);

-- ---------- Valoraciones (una cada 3 meses) ----------
create table if not exists public.valoraciones (
  id          uuid primary key default gen_random_uuid(),
  owner       uuid not null default auth.uid() references auth.users(id) on delete cascade,
  cliente_id  uuid not null references public.clientes(id) on delete cascade,
  fecha       date not null,
  peso        numeric,
  grasa       numeric,
  medidas     jsonb not null default '{}'::jsonb,   -- cinta métrica (cm)
  pliegues    jsonb not null default '{}'::jsonb,   -- plicómetro (mm)
  fotos       jsonb not null default '{}'::jsonb,   -- {frontal, lateral, posterior}: ruta en Storage
  notas       text,
  creado      timestamptz not null default now()
);
create index if not exists valoraciones_cliente_fecha on public.valoraciones (cliente_id, fecha);

-- ---------- Seguridad: solo el dueño (Andrés) ve y edita lo suyo ----------
-- Acceso por la API solo para usuarios con sesión (los visitantes anónimos no tocan las tablas)
revoke all on public.clientes, public.valoraciones from anon;
grant select, insert, update, delete on public.clientes, public.valoraciones to authenticated;

alter table public.clientes     enable row level security;
alter table public.valoraciones enable row level security;

drop policy if exists "clientes del dueño" on public.clientes;
create policy "clientes del dueño" on public.clientes
  for all to authenticated
  using (owner = auth.uid()) with check (owner = auth.uid());

drop policy if exists "valoraciones del dueño" on public.valoraciones;
create policy "valoraciones del dueño" on public.valoraciones
  for all to authenticated
  using (owner = auth.uid()) with check (owner = auth.uid());

-- ---------- Link de progreso: el cliente ve SOLO lo suyo con su token ----------
create or replace function public.progreso_cliente(p_token text)
returns json
language sql
security definer
set search_path = public
stable
as $$
  select json_build_object(
    'cliente', json_build_object(
      'nombre', c.nombre, 'objetivo', c.objetivo, 'fecha_inicio', c.fecha_inicio),
    'valoraciones', coalesce((
      select json_agg(json_build_object(
        'id', v.id, 'fecha', v.fecha, 'peso', v.peso, 'grasa', v.grasa,
        'medidas', v.medidas, 'pliegues', v.pliegues, 'fotos', v.fotos, 'notas', v.notas)
        order by v.fecha)
      from public.valoraciones v where v.cliente_id = c.id), '[]'::json))
  from public.clientes c
  where c.share_token = p_token and length(p_token) >= 32;
$$;
revoke all on function public.progreso_cliente(text) from public;
grant execute on function public.progreso_cliente(text) to anon, authenticated;

-- ---------- Fotos ----------
-- Carpeta "fotos". Cada foto queda en  <id de Andrés>/<id cliente>/<código aleatorio>.jpg
-- Nadie puede listar la carpeta; solo quien tenga el link exacto de la foto la ve.
insert into storage.buckets (id, name, public)
values ('fotos', 'fotos', true)
on conflict (id) do nothing;

drop policy if exists "subir fotos propias" on storage.objects;
create policy "subir fotos propias" on storage.objects
  for insert to authenticated
  with check (bucket_id = 'fotos' and (storage.foldername(name))[1] = auth.uid()::text);

-- (Supabase pide permiso de lectura para poder borrar; solo Andrés y solo su carpeta)
drop policy if exists "ver fotos propias" on storage.objects;
create policy "ver fotos propias" on storage.objects
  for select to authenticated
  using (bucket_id = 'fotos' and (storage.foldername(name))[1] = auth.uid()::text);

drop policy if exists "borrar fotos propias" on storage.objects;
create policy "borrar fotos propias" on storage.objects
  for delete to authenticated
  using (bucket_id = 'fotos' and (storage.foldername(name))[1] = auth.uid()::text);
