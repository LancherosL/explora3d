-- Explora3D: esquema inicial
create extension if not exists pgcrypto;

-- Miembros y correos invitados
create table public.miembros (
  user_id uuid primary key references auth.users(id) on delete cascade,
  email text not null,
  nombre text,
  rol text not null default 'miembro' check (rol in ('duena','miembro')),
  created_at timestamptz not null default now()
);

create table public.invitados (
  email text primary key,
  nombre text,
  invitado_por uuid default auth.uid(),
  created_at timestamptz not null default now()
);

create or replace function public.es_miembro()
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.miembros where user_id = auth.uid());
$$;

create or replace function public.es_duena()
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.miembros where user_id = auth.uid() and rol = 'duena');
$$;

-- Antes de crear la cuenta: solo correos invitados (o la primera cuenta, que es la dueña).
-- Las cuentas invitadas quedan confirmadas de una, sin correo de confirmación.
create or replace function public.antes_de_crear_cuenta()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if exists (select 1 from public.invitados where lower(email) = lower(new.email))
     or (not exists (select 1 from public.miembros) and not exists (select 1 from public.invitados)) then
    new.email_confirmed_at := coalesce(new.email_confirmed_at, now());
    return new;
  end if;
  raise exception 'EXPLORA3D_NO_INVITADA';
end;
$$;

create or replace function public.despues_de_crear_cuenta()
returns trigger language plpgsql security definer set search_path = public as $$
declare
  primera boolean := not exists (select 1 from public.miembros);
begin
  insert into public.miembros (user_id, email, nombre, rol)
  values (
    new.id,
    lower(new.email),
    coalesce(nullif(new.raw_user_meta_data->>'nombre',''), (select nombre from public.invitados where lower(email) = lower(new.email))),
    case when primera then 'duena' else 'miembro' end
  )
  on conflict (user_id) do nothing;
  return new;
end;
$$;

create trigger explora3d_antes_cuenta before insert on auth.users
  for each row execute function public.antes_de_crear_cuenta();
create trigger explora3d_despues_cuenta after insert on auth.users
  for each row execute function public.despues_de_crear_cuenta();

-- Ajustes (clave/valor)
create table public.ajustes (
  clave text primary key,
  valor jsonb not null,
  updated_at timestamptz not null default now(),
  updated_by uuid default auth.uid()
);

-- Clientes
create table public.clientes (
  id uuid primary key default gen_random_uuid(),
  nombre text not null,
  tipo text not null default 'persona' check (tipo in ('persona','negocio')),
  contacto text,
  notas text,
  created_by uuid default auth.uid(),
  created_at timestamptz not null default now()
);

-- Rollos de filamento
create table public.rollos (
  id uuid primary key default gen_random_uuid(),
  material text not null default 'PLA',
  marca text,
  color text,
  color_hex text,
  peso_inicial_g numeric(10,1) not null default 1000,
  ajuste_g numeric(10,1) not null default 0,
  costo numeric(12,2) not null default 0,
  fecha_compra date,
  estado text not null default 'nuevo' check (estado in ('nuevo','abierto','terminado')),
  aviso_g numeric(10,1) not null default 150,
  compra_id uuid,
  notas text,
  created_by uuid default auth.uid(),
  created_at timestamptz not null default now()
);

-- Pedidos
create table public.pedidos (
  id uuid primary key default gen_random_uuid(),
  cliente_id uuid references public.clientes(id) on delete set null,
  titulo text not null,
  descripcion text,
  producto text,
  cantidad integer not null default 1,
  estado text not null default 'cotizado'
    check (estado in ('cotizado','imprimiendo','listo','entregado','pagado','cancelado')),
  fecha_entrega date,
  precio numeric(12,2) not null default 0,
  costo_estimado numeric(12,2),
  cotizacion jsonb,
  notas text,
  created_by uuid default auth.uid(),
  created_at timestamptz not null default now()
);

-- Pagos de pedidos (ingresos)
create table public.pagos (
  id uuid primary key default gen_random_uuid(),
  pedido_id uuid references public.pedidos(id) on delete cascade,
  fecha date not null default current_date,
  monto numeric(12,2) not null,
  metodo text,
  notas text,
  created_by uuid default auth.uid(),
  created_at timestamptz not null default now()
);

-- Impresiones
create table public.impresiones (
  id uuid primary key default gen_random_uuid(),
  fecha date not null default current_date,
  pieza text not null,
  pedido_id uuid references public.pedidos(id) on delete set null,
  producto text,
  consumos jsonb not null default '[]'::jsonb, -- [{rollo_id, gramos}]
  gramos numeric(10,1) not null default 0,
  horas numeric(8,2) not null default 0,
  resultado text not null default 'bien' check (resultado in ('bien','falla','a_medias')),
  motivo_falla text,
  costo numeric(12,2),
  fotos text[] not null default '{}',
  notas text,
  created_by uuid default auth.uid(),
  created_at timestamptz not null default now()
);

-- Compras
create table public.compras (
  id uuid primary key default gen_random_uuid(),
  fecha date not null default current_date,
  categoria text not null default 'filamento'
    check (categoria in ('filamento','nfc','platos','repuestos','empaque','herramientas','otro')),
  descripcion text not null,
  proveedor text,
  cantidad numeric(10,2) not null default 1,
  monto numeric(12,2) not null default 0,
  foto_recibo text,
  notas text,
  created_by uuid default auth.uid(),
  created_at timestamptz not null default now()
);

-- Mantenimiento
create table public.mant_tareas (
  id uuid primary key default gen_random_uuid(),
  grupo text not null, -- semanal, mensual, trimestral, rollos
  nombre text not null,
  detalle text,
  unidad text not null check (unidad in ('semanas','meses','rollos')),
  cada integer not null,
  desde date not null default current_date,
  orden integer not null default 0,
  activa boolean not null default true,
  created_at timestamptz not null default now()
);

create table public.mant_registros (
  id uuid primary key default gen_random_uuid(),
  tarea_id uuid not null references public.mant_tareas(id) on delete cascade,
  fecha date not null default current_date,
  gramos_acumulados numeric(12,1) not null default 0,
  notas text,
  hecho_por uuid default auth.uid(),
  created_at timestamptz not null default now()
);

-- Diario
create table public.diario (
  id uuid primary key default gen_random_uuid(),
  fecha date not null default current_date,
  tipo text not null default 'nota' check (tipo in ('falla','ajuste','aprendizaje','idea','nota')),
  titulo text,
  texto text,
  fotos text[] not null default '{}',
  impresion_id uuid references public.impresiones(id) on delete set null,
  para_redes boolean not null default false,
  created_by uuid default auth.uid(),
  created_at timestamptz not null default now()
);

-- Cotizaciones
create table public.cotizaciones (
  id uuid primary key default gen_random_uuid(),
  nombre text not null,
  cliente text,
  datos jsonb not null,
  resultado jsonb not null,
  precio_elegido numeric(12,2),
  pedido_id uuid references public.pedidos(id) on delete set null,
  created_by uuid default auth.uid(),
  created_at timestamptz not null default now()
);

-- Seguridad: solo las miembros ven y cambian los datos del negocio
alter table public.miembros enable row level security;
alter table public.invitados enable row level security;
alter table public.ajustes enable row level security;
alter table public.clientes enable row level security;
alter table public.rollos enable row level security;
alter table public.pedidos enable row level security;
alter table public.pagos enable row level security;
alter table public.impresiones enable row level security;
alter table public.compras enable row level security;
alter table public.mant_tareas enable row level security;
alter table public.mant_registros enable row level security;
alter table public.diario enable row level security;
alter table public.cotizaciones enable row level security;

create policy miembros_ver on public.miembros for select to authenticated using (public.es_miembro());
create policy miembros_editar_propio on public.miembros for update to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid() and rol = (select m.rol from public.miembros m where m.user_id = auth.uid()));
create policy miembros_borrar_duena on public.miembros for delete to authenticated using (public.es_duena() and user_id <> auth.uid());

create policy invitados_ver on public.invitados for select to authenticated using (public.es_miembro());
create policy invitados_crear on public.invitados for insert to authenticated with check (public.es_miembro());
create policy invitados_borrar on public.invitados for delete to authenticated using (public.es_duena());

do $$
declare t text;
begin
  foreach t in array array['ajustes','clientes','rollos','pedidos','pagos','impresiones','compras','mant_tareas','mant_registros','diario','cotizaciones'] loop
    execute format('create policy %I on public.%I for all to authenticated using (public.es_miembro()) with check (public.es_miembro())', t || '_miembros', t);
  end loop;
end $$;

-- Fotos (privadas)
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('fotos', 'fotos', false, 5242880, array['image/jpeg','image/png','image/webp'])
on conflict (id) do nothing;

create policy fotos_ver on storage.objects for select to authenticated using (bucket_id = 'fotos' and public.es_miembro());
create policy fotos_subir on storage.objects for insert to authenticated with check (bucket_id = 'fotos' and public.es_miembro());
create policy fotos_borrar on storage.objects for delete to authenticated using (bucket_id = 'fotos' and public.es_miembro());

-- Las funciones de seguridad no se llaman desde fuera
revoke execute on function public.antes_de_crear_cuenta() from public, anon, authenticated;
revoke execute on function public.despues_de_crear_cuenta() from public, anon, authenticated;
