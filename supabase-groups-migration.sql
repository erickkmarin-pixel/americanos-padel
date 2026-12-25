-- =====================================================================
-- PádelClub · Migración Multi-Grupos / Comunidades (Idempotente y Segura)
--
-- QUÉ HACE ESTE SCRIPT:
--   1. Crea las tablas `groups` y `group_members`.
--   2. Agrega `group_id` a `tournaments` y `is_guest` / `created_by_user` a `profiles`.
--   3. MIGRA AUTOMÁTICAMENTE todos tus datos actuales (jugadores, fotos,
--      torneos, partidos y configuración) a tu primer grupo privado sin perder nada.
--   4. Activa aislamiento real por grupo (Row Level Security): cada persona
--      solo ve y edita los grupos a los que pertenece.
--   5. Crea funciones seguras (RPC) para crear grupos, unirse por código,
--      agregar invitados rápidos, reclamar perfiles de invitado, gestionar roles
--      y compartir un torneo puntual en modo solo lectura.
--
-- CÓMO EJECUTARLO:
--   Supabase Dashboard → SQL Editor → New Query → Pegar todo → Run.
-- =====================================================================

-- 1. Columnas adicionales en profiles y tournaments
alter table public.profiles add column if not exists is_guest boolean not null default false;
alter table public.profiles add column if not exists created_by_user uuid references auth.users(id) on delete set null;

-- 2. Tabla de Grupos / Clubes
create table if not exists public.groups (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  invite_code text unique not null,
  scoring_mode text check (scoring_mode in ('admin', 'approval', 'open')) default 'approval',
  court_theme text default 'sunset',
  default_courts text[] default array['Cancha 1 · Central', 'Cancha 2 · Panorámica', 'Cancha 3 · Techada', 'Cancha 4 · Cristal'],
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz default now()
);

-- 3. Membresías (Usuario/Perfil ↔ Grupo con rol por grupo)
create table if not exists public.group_members (
  id uuid primary key default gen_random_uuid(),
  group_id uuid not null references public.groups(id) on delete cascade,
  profile_id uuid not null references public.profiles(id) on delete cascade,
  role text check (role in ('admin', 'member')) not null default 'member',
  joined_at timestamptz default now(),
  unique (group_id, profile_id)
);

create index if not exists idx_group_members_group on public.group_members(group_id);
create index if not exists idx_group_members_profile on public.group_members(profile_id);

-- 4. Vincular torneos a un grupo
alter table public.tournaments add column if not exists group_id uuid references public.groups(id) on delete cascade;
create index if not exists idx_tournaments_group on public.tournaments(group_id);

-- 5. Generador de códigos de invitación legibles (sin 0/O/1/I para evitar confusiones)
create or replace function public.generate_invite_code()
returns text language plpgsql as $$
declare
  chars constant text := 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  code text;
  i int;
begin
  loop
    code := '';
    for i in 1..6 loop
      code := code || substr(chars, 1 + floor(random() * length(chars))::int, 1);
    end loop;
    exit when not exists (select 1 from public.groups where invite_code = code);
  end loop;
  return code;
end;
$$;

-- 6. MIGRACIÓN AUTOMÁTICA SIN PÉRDIDA DE DATOS EXISTENTES
do $$
declare
  first_group_id uuid;
  cfg record;
  first_admin_user uuid;
begin
  -- Marcar perfiles sin user_id como invitados
  update public.profiles set is_guest = true where user_id is null and is_guest = false;

  -- Si aún no existe ningún grupo y hay datos previos, crear el grupo inicial
  if not exists (select 1 from public.groups) then
    select * into cfg from public.club_settings where id = 1;
    select user_id into first_admin_user from public.profiles where role = 'admin' and user_id is not null order by created_at asc limit 1;

    insert into public.groups (name, invite_code, scoring_mode, court_theme, default_courts, created_by)
    values (
      coalesce(nullif(trim(cfg.club_name), ''), 'PádelClub · Principal'),
      public.generate_invite_code(),
      coalesce(cfg.scoring_mode, 'approval'),
      coalesce(cfg.court_theme, 'sunset'),
      coalesce(cfg.default_courts, array['Cancha 1 · Central', 'Cancha 2 · Panorámica', 'Cancha 3 · Techada', 'Cancha 4 · Cristal']),
      first_admin_user
    )
    returning id into first_group_id;

    -- Migrar todos los perfiles existentes al grupo inicial manteniendo a los admins
    insert into public.group_members (group_id, profile_id, role)
    select first_group_id, p.id, case when p.role = 'admin' then 'admin' else 'member' end
    from public.profiles p
    on conflict (group_id, profile_id) do nothing;

    -- Asociar todos los torneos existentes al grupo inicial
    update public.tournaments set group_id = first_group_id where group_id is null;
  else
    -- Asegurar que ningún torneo antiguo quede sin grupo
    select id into first_group_id from public.groups order by created_at asc limit 1;
    update public.tournaments set group_id = first_group_id where group_id is null;
  end if;
end $$;

-- 7. TRIGGER DE NUEVO USUARIO (Multi-grupo: crea solo su perfil personal; si trae invite_code, lo une a ese grupo)
create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = public as $$
declare
  display_name text;
  new_profile_id uuid;
  inv_code text;
  target_group_id uuid;
begin
  display_name := coalesce(
    nullif(trim(new.raw_user_meta_data->>'name'), ''),
    split_part(new.email, '@', 1),
    'Jugador'
  );

  insert into public.profiles (user_id, name, nickname, role, is_guest, color_idx)
  values (
    new.id,
    display_name,
    split_part(display_name, ' ', 1),
    'player',
    false,
    floor(random() * 8)::int
  )
  on conflict (user_id) do update set name = excluded.name
  returning id into new_profile_id;

  inv_code := upper(trim(coalesce(new.raw_user_meta_data->>'invite_code', '')));
  if inv_code <> '' then
    select id into target_group_id from public.groups where upper(invite_code) = inv_code limit 1;
    if target_group_id is not null then
      insert into public.group_members (group_id, profile_id, role)
      values (target_group_id, new_profile_id, 'member')
      on conflict (group_id, profile_id) do nothing;
    end if;
  end if;

  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- 8. FUNCIONES AUXILIARES DE SEGURIDAD POR GRUPO (sin recursión en RLS)
create or replace function public.my_profile_id()
returns uuid language sql security definer stable set search_path = public as $$
  select id from public.profiles where user_id = auth.uid() limit 1;
$$;

create or replace function public.is_group_member(gid uuid)
returns boolean language sql security definer stable set search_path = public as $$
  select exists (
    select 1
    from public.group_members gm
    join public.profiles p on p.id = gm.profile_id
    where gm.group_id = gid and p.user_id = auth.uid()
  );
$$;

create or replace function public.is_group_admin(gid uuid)
returns boolean language sql security definer stable set search_path = public as $$
  select exists (
    select 1
    from public.group_members gm
    join public.profiles p on p.id = gm.profile_id
    where gm.group_id = gid and p.user_id = auth.uid() and gm.role = 'admin'
  );
$$;

create or replace function public.shares_group_with(target_profile_id uuid)
returns boolean language sql security definer stable set search_path = public as $$
  select exists (
    select 1
    from public.group_members gm1
    join public.group_members gm2 on gm1.group_id = gm2.group_id
    join public.profiles me on me.id = gm1.profile_id
    where me.user_id = auth.uid() and gm2.profile_id = target_profile_id
  );
$$;

-- Helper interno: garantiza que el usuario autenticado tenga perfil
create or replace function public.ensure_my_profile()
returns uuid language plpgsql security definer set search_path = public as $$
declare
  pid uuid;
  u record;
  dname text;
begin
  if auth.uid() is null then
    raise exception 'Debes iniciar sesión primero.';
  end if;
  select id into pid from public.profiles where user_id = auth.uid() limit 1;
  if pid is not null then return pid; end if;

  select email, raw_user_meta_data into u from auth.users where id = auth.uid();
  dname := coalesce(nullif(trim(u.raw_user_meta_data->>'name'), ''), split_part(u.email, '@', 1), 'Jugador');
  insert into public.profiles (user_id, name, nickname, role, is_guest, color_idx)
  values (auth.uid(), dname, split_part(dname, ' ', 1), 'player', false, floor(random() * 8)::int)
  returning id into pid;
  return pid;
end;
$$;

-- 9. FUNCIONES RPC SEGURAS PARA GESTIÓN DE GRUPOS E INVITADOS

-- 9a. Vista previa pública de un grupo por código de invitación (antes de iniciar sesión)
create or replace function public.get_group_preview_by_code(p_code text)
returns jsonb language plpgsql security definer set search_path = public as $$
declare
  g record;
  mc int;
begin
  select id, name, invite_code into g
  from public.groups
  where upper(invite_code) = upper(trim(coalesce(p_code, '')))
  limit 1;

  if g.id is null then return null; end if;
  select count(*) into mc from public.group_members where group_id = g.id;
  return jsonb_build_object('id', g.id, 'name', g.name, 'inviteCode', g.invite_code, 'memberCount', mc);
end;
$$;

-- 9b. Crear un grupo nuevo (quien lo crea queda automáticamente como Admin del grupo)
create or replace function public.create_group(p_name text)
returns jsonb language plpgsql security definer set search_path = public as $$
declare
  pid uuid;
  g record;
  clean_name text := trim(coalesce(p_name, ''));
begin
  if auth.uid() is null then raise exception 'Inicia sesión para crear un grupo.'; end if;
  if length(clean_name) < 2 then raise exception 'Escribe un nombre válido para el grupo.'; end if;
  pid := public.ensure_my_profile();

  insert into public.groups (name, invite_code, created_by)
  values (clean_name, public.generate_invite_code(), auth.uid())
  returning * into g;

  insert into public.group_members (group_id, profile_id, role)
  values (g.id, pid, 'admin')
  on conflict (group_id, profile_id) do update set role = 'admin';

  return jsonb_build_object('id', g.id, 'name', g.name, 'inviteCode', g.invite_code, 'role', 'admin');
end;
$$;

-- 9c. Unirse a un grupo mediante código de invitación
create or replace function public.join_group_by_code(p_code text)
returns jsonb language plpgsql security definer set search_path = public as $$
declare
  pid uuid;
  g record;
begin
  if auth.uid() is null then raise exception 'Inicia sesión para unirte a un grupo.'; end if;
  pid := public.ensure_my_profile();

  select * into g from public.groups
  where upper(invite_code) = upper(trim(coalesce(p_code, '')))
  limit 1;
  if g.id is null then raise exception 'Código de invitación no encontrado. Revisa las letras y números.'; end if;

  insert into public.group_members (group_id, profile_id, role)
  values (g.id, pid, 'member')
  on conflict (group_id, profile_id) do nothing;

  return jsonb_build_object('id', g.id, 'name', g.name, 'inviteCode', g.invite_code);
end;
$$;

-- 9d. Agregar jugador invitado rápido (sin cuenta) dentro de un grupo
create or replace function public.create_guest_player(p_group_id uuid, p_name text)
returns jsonb language plpgsql security definer set search_path = public as $$
declare
  clean_name text := trim(coalesce(p_name, ''));
  new_p record;
begin
  if not public.is_group_member(p_group_id) then
    raise exception 'No perteneces a este grupo.';
  end if;
  if length(clean_name) < 2 then
    raise exception 'Escribe el nombre del invitado.';
  end if;

  insert into public.profiles (user_id, name, nickname, side, hand, bio, role, is_guest, created_by_user, color_idx)
  values (null, clean_name, split_part(clean_name, ' ', 1), 'Indiferente', 'Diestro', '', 'player', true, auth.uid(), floor(random() * 8)::int)
  returning * into new_p;

  insert into public.group_members (group_id, profile_id, role)
  values (p_group_id, new_p.id, 'member');

  return jsonb_build_object('id', new_p.id, 'name', new_p.name, 'colorIdx', new_p.color_idx, 'isGuest', true);
end;
$$;

-- 9e. Reclamar un perfil de invitado (fusiona historial, partidos y estadísticas con tu cuenta)
create or replace function public.claim_guest_profile(p_group_id uuid, p_guest_profile_id uuid)
returns jsonb language plpgsql security definer set search_path = public as $$
declare
  my_pid uuid;
  guest_rec record;
begin
  if not public.is_group_member(p_group_id) then
    raise exception 'Debes ser miembro del grupo para reclamar un perfil.';
  end if;
  my_pid := public.my_profile_id();
  if my_pid is null or my_pid = p_guest_profile_id then
    raise exception 'Perfil inválido.';
  end if;

  select p.* into guest_rec
  from public.profiles p
  join public.group_members gm on gm.profile_id = p.id
  where gm.group_id = p_group_id and p.id = p_guest_profile_id and p.user_id is null
  limit 1;

  if guest_rec.id is null then
    raise exception 'Este perfil ya pertenece a una cuenta registrada o no existe en este grupo.';
  end if;

  -- Reemplazar en torneos del grupo (evitando duplicados en player_ids)
  update public.tournaments
  set player_ids = array(
    select distinct case when x = p_guest_profile_id then my_pid else x end
    from unnest(player_ids) as x
  )
  where group_id = p_group_id and p_guest_profile_id = any(player_ids);

  update public.tournaments
  set created_by_profile = my_pid
  where group_id = p_group_id and created_by_profile = p_guest_profile_id;

  -- Reemplazar en partidos del grupo
  update public.matches m
  set team_a = array_replace(team_a, p_guest_profile_id, my_pid),
      team_b = array_replace(team_b, p_guest_profile_id, my_pid)
  from public.tournaments t
  where m.tournament_id = t.id
    and t.group_id = p_group_id
    and (p_guest_profile_id = any(m.team_a) or p_guest_profile_id = any(m.team_b));

  -- Reemplazar descansos evitando colisión de clave primaria
  delete from public.round_rests rr
  using public.tournaments t
  where rr.tournament_id = t.id
    and t.group_id = p_group_id
    and rr.player_id = p_guest_profile_id
    and exists (
      select 1 from public.round_rests rr2
      where rr2.tournament_id = rr.tournament_id
        and rr2.round_number = rr.round_number
        and rr2.player_id = my_pid
    );

  update public.round_rests rr
  set player_id = my_pid
  from public.tournaments t
  where rr.tournament_id = t.id
    and t.group_id = p_group_id
    and rr.player_id = p_guest_profile_id;

  -- Remover invitado del grupo y borrar perfil si ya no está en ningún otro grupo
  delete from public.group_members where group_id = p_group_id and profile_id = p_guest_profile_id;
  if not exists (select 1 from public.group_members where profile_id = p_guest_profile_id) then
    delete from public.profiles where id = p_guest_profile_id and user_id is null;
  end if;

  return jsonb_build_object('claimed', true, 'mergedInto', my_pid);
end;
$$;

-- 9f. Cambiar rol de un miembro dentro del grupo (Admin / Miembro)
create or replace function public.set_group_member_role(p_group_id uuid, p_profile_id uuid, p_role text)
returns void language plpgsql security definer set search_path = public as $$
declare
  admins_count int;
  target_is_guest boolean;
begin
  if not public.is_group_admin(p_group_id) then
    raise exception 'Solo un Administrador del grupo puede cambiar roles.';
  end if;
  if p_role not in ('admin', 'member') then
    raise exception 'Rol inválido.';
  end if;

  select (user_id is null) into target_is_guest from public.profiles where id = p_profile_id;
  if p_role = 'admin' and coalesce(target_is_guest, true) then
    raise exception 'Un invitado sin cuenta no puede ser Administrador.';
  end if;

  if p_role = 'member' then
    select count(*) into admins_count from public.group_members where group_id = p_group_id and role = 'admin';
    if admins_count <= 1 and exists (select 1 from public.group_members where group_id = p_group_id and profile_id = p_profile_id and role = 'admin') then
      raise exception 'El grupo debe tener al menos un Administrador.';
    end if;
  end if;

  update public.group_members
  set role = p_role
  where group_id = p_group_id and profile_id = p_profile_id;
end;
$$;

-- 9g. Quitar a un miembro del grupo (o salir del grupo)
create or replace function public.remove_group_member(p_group_id uuid, p_profile_id uuid)
returns void language plpgsql security definer set search_path = public as $$
declare
  my_pid uuid := public.my_profile_id();
  admins_count int;
  is_target_admin boolean;
  is_target_guest boolean;
begin
  if not public.is_group_admin(p_group_id) and my_pid <> p_profile_id then
    raise exception 'Solo un Administrador puede quitar jugadores del grupo.';
  end if;

  select (role = 'admin') into is_target_admin from public.group_members where group_id = p_group_id and profile_id = p_profile_id;
  if coalesce(is_target_admin, false) then
    select count(*) into admins_count from public.group_members where group_id = p_group_id and role = 'admin';
    if admins_count <= 1 then
      raise exception 'Nombra a otro Administrador antes de salir o quitar al único Admin del grupo.';
    end if;
  end if;

  delete from public.group_members where group_id = p_group_id and profile_id = p_profile_id;

  -- Si era invitado sin cuenta y no aparece en torneos ni en otros grupos, limpiar su fila
  select (user_id is null) into is_target_guest from public.profiles where id = p_profile_id;
  if coalesce(is_target_guest, false)
     and not exists (select 1 from public.group_members where profile_id = p_profile_id)
     and not exists (select 1 from public.tournaments where p_profile_id = any(player_ids)) then
    delete from public.profiles where id = p_profile_id and user_id is null;
  end if;
end;
$$;

-- 9h. Regenerar código de invitación del grupo (solo Admin del grupo)
create or replace function public.regenerate_group_invite_code(p_group_id uuid)
returns text language plpgsql security definer set search_path = public as $$
declare
  new_code text;
begin
  if not public.is_group_admin(p_group_id) then
    raise exception 'Solo un Administrador del grupo puede regenerar el código.';
  end if;
  new_code := public.generate_invite_code();
  update public.groups set invite_code = new_code where id = p_group_id;
  return new_code;
end;
$$;

-- 9i. Guardar configuración del grupo (solo Admin del grupo)
create or replace function public.update_group_settings(
  p_group_id uuid,
  p_name text,
  p_scoring_mode text,
  p_court_theme text,
  p_default_courts text[]
)
returns void language plpgsql security definer set search_path = public as $$
begin
  if not public.is_group_admin(p_group_id) then
    raise exception 'Solo un Administrador del grupo puede editar la configuración.';
  end if;
  update public.groups
  set name = coalesce(nullif(trim(p_name), ''), name),
      scoring_mode = coalesce(p_scoring_mode, scoring_mode),
      court_theme = coalesce(p_court_theme, court_theme),
      default_courts = coalesce(p_default_courts, default_courts)
  where id = p_group_id;
end;
$$;

-- 9j. Snapshot público de solo lectura de un torneo compartido por link (?t=UUID)
create or replace function public.get_public_tournament_snapshot(p_tournament_id uuid)
returns jsonb language plpgsql security definer set search_path = public as $$
declare
  t_rec record;
  g_rec record;
  players_json jsonb;
  matches_json jsonb;
  rests_json jsonb;
begin
  select * into t_rec from public.tournaments where id = p_tournament_id limit 1;
  if t_rec.id is null then return null; end if;

  select id, name, court_theme, scoring_mode, default_courts into g_rec
  from public.groups where id = t_rec.group_id limit 1;

  select coalesce(jsonb_agg(jsonb_build_object(
    'id', p.id,
    'name', p.name,
    'nickname', coalesce(p.nickname, ''),
    'photo_url', p.photo_url,
    'color_idx', coalesce(p.color_idx, 0),
    'is_guest', (p.user_id is null)
  )), '[]'::jsonb) into players_json
  from public.profiles p
  where p.id = any(t_rec.player_ids);

  select coalesce(jsonb_agg(to_jsonb(m) order by m.round_number, m.court_index), '[]'::jsonb) into matches_json
  from public.matches m
  where m.tournament_id = t_rec.id;

  select coalesce(jsonb_agg(to_jsonb(r)), '[]'::jsonb) into rests_json
  from public.round_rests r
  where r.tournament_id = t_rec.id;

  return jsonb_build_object(
    'group', jsonb_build_object(
      'id', g_rec.id,
      'name', coalesce(g_rec.name, 'Torneo compartido'),
      'court_theme', coalesce(g_rec.court_theme, 'sunset'),
      'scoring_mode', coalesce(g_rec.scoring_mode, 'approval'),
      'default_courts', coalesce(g_rec.default_courts, '{}'::text[])
    ),
    'tournament', to_jsonb(t_rec),
    'players', players_json,
    'matches', matches_json,
    'rests', rests_json
  );
end;
$$;

-- 10. POLÍTICAS RLS AISLADAS POR GRUPO
alter table public.groups enable row level security;
alter table public.group_members enable row level security;
alter table public.profiles enable row level security;
alter table public.tournaments enable row level security;
alter table public.matches enable row level security;
alter table public.round_rests enable row level security;

-- Limpiar políticas antiguas (globales)
drop policy if exists "public_read_profiles" on public.profiles;
drop policy if exists "public_read_tournaments" on public.tournaments;
drop policy if exists "public_read_matches" on public.matches;
drop policy if exists "public_read_rests" on public.round_rests;
drop policy if exists "player_update_own_profile" on public.profiles;
drop policy if exists "admin_manage_profiles" on public.profiles;
drop policy if exists "admin_manage_tournaments" on public.tournaments;
drop policy if exists "player_create_tournament" on public.tournaments;
drop policy if exists "creator_close_active_tournament" on public.tournaments;
drop policy if exists "creator_delete_active_tournament" on public.tournaments;
drop policy if exists "admin_manage_rests" on public.round_rests;
drop policy if exists "creator_insert_rests_active" on public.round_rests;
drop policy if exists "admin_manage_matches" on public.matches;
drop policy if exists "creator_insert_matches_active" on public.matches;
drop policy if exists "creator_update_matches_active" on public.matches;
drop policy if exists "player_submit_pending_score" on public.matches;

-- Limpiar políticas multi-grupo previas (para idempotencia)
drop policy if exists "members_read_groups" on public.groups;
drop policy if exists "admins_update_groups" on public.groups;
drop policy if exists "members_read_group_members" on public.group_members;
drop policy if exists "members_read_profiles" on public.profiles;
drop policy if exists "user_update_own_profile" on public.profiles;
drop policy if exists "group_admin_update_guest_profile" on public.profiles;
drop policy if exists "members_read_tournaments" on public.tournaments;
drop policy if exists "group_admin_manage_tournaments" on public.tournaments;
drop policy if exists "member_create_tournament" on public.tournaments;
drop policy if exists "creator_update_active_tournament" on public.tournaments;
drop policy if exists "creator_delete_active_tournament" on public.tournaments;
drop policy if exists "members_read_matches" on public.matches;
drop policy if exists "group_admin_manage_matches" on public.matches;
drop policy if exists "creator_insert_matches" on public.matches;
drop policy if exists "creator_update_matches" on public.matches;
drop policy if exists "member_submit_score" on public.matches;
drop policy if exists "members_read_rests" on public.round_rests;
drop policy if exists "group_admin_manage_rests" on public.round_rests;
drop policy if exists "creator_insert_rests" on public.round_rests;

-- Groups
create policy "members_read_groups" on public.groups
  for select using (public.is_group_member(id));

create policy "admins_update_groups" on public.groups
  for update using (public.is_group_admin(id))
  with check (public.is_group_admin(id));

-- Group members
create policy "members_read_group_members" on public.group_members
  for select using (public.is_group_member(group_id));

create or replace function public.in_my_group_tournament(target_profile_id uuid)
returns boolean language sql security definer stable set search_path = public as $$
  select exists (
    select 1
    from public.tournaments t
    where public.is_group_member(t.group_id)
      and target_profile_id = any(t.player_ids)
  );
$$;

-- Profiles (propio, compañeros de tus grupos, o participantes de torneos históricos de tus grupos)
create policy "members_read_profiles" on public.profiles
  for select using (user_id = auth.uid() or public.shares_group_with(id) or public.in_my_group_tournament(id));

create policy "user_update_own_profile" on public.profiles
  for update using (user_id = auth.uid())
  with check (user_id = auth.uid());

create policy "group_admin_update_guest_profile" on public.profiles
  for update using (
    user_id is null
    and exists (
      select 1 from public.group_members gm
      where gm.profile_id = profiles.id and public.is_group_admin(gm.group_id)
    )
  )
  with check (user_id is null);

-- Tournaments (aislados por group_id)
create policy "members_read_tournaments" on public.tournaments
  for select using (public.is_group_member(group_id));

create policy "group_admin_manage_tournaments" on public.tournaments
  for all using (public.is_group_admin(group_id))
  with check (public.is_group_admin(group_id));

create policy "member_create_tournament" on public.tournaments
  for insert with check (
    public.is_group_member(group_id)
    and created_by = auth.uid()
    and status = 'active'
  );

create policy "creator_update_active_tournament" on public.tournaments
  for update using (public.is_group_member(group_id) and created_by = auth.uid() and status = 'active')
  with check (public.is_group_member(group_id) and created_by = auth.uid() and status in ('active', 'finished'));

create policy "creator_delete_active_tournament" on public.tournaments
  for delete using (public.is_group_member(group_id) and created_by = auth.uid() and status = 'active');

-- Matches
create policy "members_read_matches" on public.matches
  for select using (
    exists (select 1 from public.tournaments t where t.id = tournament_id and public.is_group_member(t.group_id))
  );

create policy "group_admin_manage_matches" on public.matches
  for all using (
    exists (select 1 from public.tournaments t where t.id = tournament_id and public.is_group_admin(t.group_id))
  )
  with check (
    exists (select 1 from public.tournaments t where t.id = tournament_id and public.is_group_admin(t.group_id))
  );

create policy "creator_insert_matches" on public.matches
  for insert with check (
    exists (
      select 1 from public.tournaments t
      where t.id = tournament_id and t.created_by = auth.uid() and t.status = 'active' and public.is_group_member(t.group_id)
    )
  );

create policy "creator_update_matches" on public.matches
  for update using (
    exists (
      select 1 from public.tournaments t
      where t.id = tournament_id and t.created_by = auth.uid() and t.status = 'active' and public.is_group_member(t.group_id)
    )
  )
  with check (
    exists (
      select 1 from public.tournaments t
      where t.id = tournament_id and t.created_by = auth.uid() and t.status = 'active' and public.is_group_member(t.group_id)
    )
  );

create policy "member_submit_score" on public.matches
  for update using (
    status in ('scheduled', 'pending')
    and exists (
      select 1
      from public.tournaments t
      join public.groups g on g.id = t.group_id
      where t.id = tournament_id
        and t.status = 'active'
        and g.scoring_mode in ('approval', 'open')
        and public.is_group_member(t.group_id)
    )
    and (public.my_profile_id() = any(team_a) or public.my_profile_id() = any(team_b))
  )
  with check (
    (status = 'pending')
    or (
      status = 'confirmed'
      and exists (
        select 1
        from public.tournaments t
        join public.groups g on g.id = t.group_id
        where t.id = tournament_id and g.scoring_mode = 'open'
      )
    )
  );

-- Round rests
create policy "members_read_rests" on public.round_rests
  for select using (
    exists (select 1 from public.tournaments t where t.id = tournament_id and public.is_group_member(t.group_id))
  );

create policy "group_admin_manage_rests" on public.round_rests
  for all using (
    exists (select 1 from public.tournaments t where t.id = tournament_id and public.is_group_admin(t.group_id))
  )
  with check (
    exists (select 1 from public.tournaments t where t.id = tournament_id and public.is_group_admin(t.group_id))
  );

create policy "creator_insert_rests" on public.round_rests
  for insert with check (
    exists (
      select 1 from public.tournaments t
      where t.id = tournament_id and t.created_by = auth.uid() and t.status = 'active' and public.is_group_member(t.group_id)
    )
  );

-- 11. REALTIME para nuevas tablas
do $$
begin
  alter publication supabase_realtime add table public.groups;
exception when duplicate_object then null;
end $$;
do $$
begin
  alter publication supabase_realtime add table public.group_members;
exception when duplicate_object then null;
end $$;

-- 9k. Eliminar un grupo completo (solo Admin del grupo; limpia torneos, membresías e invitados huérfanos)
create or replace function public.delete_group(p_group_id uuid)
returns void language plpgsql security definer set search_path = public as $$
begin
  if not public.is_group_admin(p_group_id) then
    raise exception 'Solo un Administrador del grupo puede eliminarlo.';
  end if;
  delete from public.groups where id = p_group_id;
  delete from public.profiles p
  where p.user_id is null
    and not exists (select 1 from public.group_members gm where gm.profile_id = p.id)
    and not exists (select 1 from public.tournaments t where p.id = any(t.player_ids));
end;
$$;

-- 12. PERMISOS DE EJECUCIÓN DE RPCs
grant execute on function public.get_group_preview_by_code(text) to anon, authenticated;
grant execute on function public.get_public_tournament_snapshot(uuid) to anon, authenticated;
grant execute on function public.create_group(text) to authenticated;
grant execute on function public.join_group_by_code(text) to authenticated;
grant execute on function public.create_guest_player(uuid, text) to authenticated;
grant execute on function public.claim_guest_profile(uuid, uuid) to authenticated;
grant execute on function public.set_group_member_role(uuid, uuid, text) to authenticated;
grant execute on function public.remove_group_member(uuid, uuid) to authenticated;
grant execute on function public.regenerate_group_invite_code(uuid) to authenticated;
grant execute on function public.update_group_settings(uuid, text, text, text, text[]) to authenticated;
grant execute on function public.delete_group(uuid) to authenticated;

