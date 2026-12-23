-- =====================================================================
-- PádelClub · Esquema Supabase (PostgreSQL + RLS + Realtime)
-- Reglas de seguridad reales en servidor:
--   • Espectador (link): solo lectura en vivo.
--   • Jugador autenticado: edita SU perfil, CREA torneos, cierra o borra
--     SOLO sus propios torneos ABIERTOS (active). NO puede eliminar a
--     otros jugadores, NO puede reabrir ni borrar torneos ya CERRADOS.
--   • Administrador: control total (eliminar jugadores, borrar/reabrir
--     torneos cerrados, corregir resultados confirmados, configuración).
-- =====================================================================

-- 1. Tabla de perfiles de jugadores
create table if not exists public.profiles (
  id uuid primary key default gen_random_uuid(),
  user_id uuid unique references auth.users(id) on delete set null,
  name text not null,
  nickname text,
  side text check (side in ('Revés', 'Drive', 'Indiferente')) default 'Indiferente',
  hand text check (hand in ('Diestro', 'Zurdo')) default 'Diestro',
  bio text default '',
  photo_url text,
  color_idx int default 0,
  role text check (role in ('admin', 'player')) default 'player',
  created_at timestamptz default now()
);

-- 2. Configuración global del club
create table if not exists public.club_settings (
  id int primary key default 1,
  club_name text not null default 'PádelClub · Americano',
  scoring_mode text check (scoring_mode in ('admin', 'approval', 'open')) default 'approval',
  court_theme text default 'wptBlue',
  default_courts text[] default array['Cancha 1 · Central', 'Cancha 2 · Panorámica', 'Cancha 3 · Techada', 'Cancha 4 · Cristal'],
  updated_at timestamptz default now()
);

insert into public.club_settings (id) values (1) on conflict (id) do nothing;

-- 3. Torneos
create table if not exists public.tournaments (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  event_date date not null default current_date,
  location text default '',
  format text check (format in ('americano', 'mexicano')) default 'americano',
  status text check (status in ('active', 'finished')) default 'active',
  points_per_match int not null default 24,
  free_score boolean not null default false,
  courts_count int not null default 2,
  total_rounds int not null default 7,
  court_names text[] not null default '{}',
  player_ids uuid[] not null default '{}',
  created_by uuid references auth.users(id) on delete set null,
  created_by_profile uuid references public.profiles(id) on delete set null,
  created_at timestamptz default now(),
  finished_at timestamptz,
  duration_sec int
);

alter table public.tournaments add column if not exists location text default '';
alter table public.tournaments add column if not exists finished_at timestamptz;
alter table public.tournaments add column if not exists duration_sec int;

-- 4. Partidos / Rondas
create table if not exists public.matches (
  id uuid primary key default gen_random_uuid(),
  tournament_id uuid not null references public.tournaments(id) on delete cascade,
  round_number int not null,
  court_index int not null,
  court_name text not null,
  team_a uuid[] not null,
  team_b uuid[] not null,
  score_a int,
  score_b int,
  status text check (status in ('scheduled', 'pending', 'confirmed')) default 'scheduled',
  submitted_by uuid references auth.users(id) on delete set null,
  updated_at timestamptz default now()
);

-- 5. Jugadores que descansan por ronda
create table if not exists public.round_rests (
  tournament_id uuid not null references public.tournaments(id) on delete cascade,
  round_number int not null,
  player_id uuid not null references public.profiles(id) on delete cascade,
  primary key (tournament_id, round_number, player_id)
);

-- =====================================================================
-- TRIGGER AUTOMÁTICO AL REGISTRARSE UN USUARIO
-- El primer usuario registrado en el club se convierte en 'admin';
-- todos los siguientes entran automáticamente como 'player'.
-- =====================================================================
create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = public as $$
declare
  admin_exists boolean;
  display_name text;
begin
  select exists(select 1 from public.profiles where role = 'admin') into admin_exists;
  display_name := coalesce(
    nullif(trim(new.raw_user_meta_data->>'name'), ''),
    split_part(new.email, '@', 1),
    'Jugador'
  );
  insert into public.profiles (user_id, name, nickname, role, color_idx)
  values (
    new.id,
    display_name,
    split_part(display_name, ' ', 1),
    case when not admin_exists then 'admin' else 'player' end,
    (select count(*) % 8 from public.profiles)
  )
  on conflict (user_id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- =====================================================================
-- SEGURIDAD REAL A NIVEL DE SERVIDOR (Row Level Security)
-- =====================================================================
alter table public.profiles enable row level security;
alter table public.club_settings enable row level security;
alter table public.tournaments enable row level security;
alter table public.matches enable row level security;
alter table public.round_rests enable row level security;

create or replace function public.is_admin()
returns boolean language sql security definer stable set search_path = public as $$
  select exists (
    select 1 from public.profiles
    where user_id = auth.uid() and role = 'admin'
  );
$$;

create or replace function public.is_registered_player()
returns boolean language sql security definer stable set search_path = public as $$
  select exists (
    select 1 from public.profiles
    where user_id = auth.uid()
  );
$$;

-- Lectura pública (cualquiera con el link ve canchas, ranking y perfiles)
drop policy if exists "public_read_profiles" on public.profiles;
drop policy if exists "public_read_settings" on public.club_settings;
drop policy if exists "public_read_tournaments" on public.tournaments;
drop policy if exists "public_read_matches" on public.matches;
drop policy if exists "public_read_rests" on public.round_rests;

create policy "public_read_profiles" on public.profiles for select using (true);
create policy "public_read_settings" on public.club_settings for select using (true);
create policy "public_read_tournaments" on public.tournaments for select using (true);
create policy "public_read_matches" on public.matches for select using (true);
create policy "public_read_rests" on public.round_rests for select using (true);

-- Perfiles: cada jugador edita SOLO su perfil; SOLO admin crea o elimina perfiles
drop policy if exists "player_update_own_profile" on public.profiles;
drop policy if exists "admin_manage_profiles" on public.profiles;

create policy "player_update_own_profile" on public.profiles
  for update using (auth.uid() = user_id)
  with check (auth.uid() = user_id and role = 'player');

create policy "admin_manage_profiles" on public.profiles
  for all using (public.is_admin()) with check (public.is_admin());

-- Configuración: SOLO admin
drop policy if exists "admin_manage_settings" on public.club_settings;
create policy "admin_manage_settings" on public.club_settings
  for all using (public.is_admin()) with check (public.is_admin());

-- Torneos: jugadores crean y cierran/borran SOLO sus torneos ABIERTOS; cerrados SOLO admin
drop policy if exists "admin_manage_tournaments" on public.tournaments;
drop policy if exists "player_create_tournament" on public.tournaments;
drop policy if exists "creator_close_active_tournament" on public.tournaments;
drop policy if exists "creator_delete_active_tournament" on public.tournaments;

create policy "admin_manage_tournaments" on public.tournaments
  for all using (public.is_admin()) with check (public.is_admin());

create policy "player_create_tournament" on public.tournaments
  for insert with check (
    public.is_registered_player()
    and created_by = auth.uid()
    and status = 'active'
  );

create policy "creator_close_active_tournament" on public.tournaments
  for update using (created_by = auth.uid() and status = 'active')
  with check (created_by = auth.uid() and status in ('active', 'finished'));

create policy "creator_delete_active_tournament" on public.tournaments
  for delete using (created_by = auth.uid() and status = 'active');

-- Descansos
drop policy if exists "admin_manage_rests" on public.round_rests;
drop policy if exists "creator_insert_rests_active" on public.round_rests;

create policy "admin_manage_rests" on public.round_rests
  for all using (public.is_admin()) with check (public.is_admin());

create policy "creator_insert_rests_active" on public.round_rests
  for insert with check (
    exists (
      select 1 from public.tournaments t
      where t.id = tournament_id and t.created_by = auth.uid() and t.status = 'active'
    )
  );

-- Partidos
drop policy if exists "admin_manage_matches" on public.matches;
drop policy if exists "creator_insert_matches_active" on public.matches;
drop policy if exists "creator_update_matches_active" on public.matches;
drop policy if exists "player_submit_pending_score" on public.matches;

create policy "admin_manage_matches" on public.matches
  for all using (public.is_admin()) with check (public.is_admin());

create policy "creator_insert_matches_active" on public.matches
  for insert with check (
    exists (
      select 1 from public.tournaments t
      where t.id = tournament_id and t.created_by = auth.uid() and t.status = 'active'
    )
  );

create policy "creator_update_matches_active" on public.matches
  for update using (
    exists (
      select 1 from public.tournaments t
      where t.id = tournament_id and t.created_by = auth.uid() and t.status = 'active'
    )
  )
  with check (
    exists (
      select 1 from public.tournaments t
      where t.id = tournament_id and t.created_by = auth.uid() and t.status = 'active'
    )
  );

create policy "player_submit_pending_score" on public.matches
  for update using (
    status in ('scheduled', 'pending')
    and exists (select 1 from public.club_settings where id = 1 and scoring_mode = 'approval')
    and exists (select 1 from public.tournaments t where t.id = tournament_id and t.status = 'active')
    and exists (
      select 1 from public.profiles p
      where p.user_id = auth.uid() and (p.id = any(team_a) or p.id = any(team_b))
    )
  )
  with check (status = 'pending');

-- =====================================================================
-- REALTIME (Actualización instantánea entre celulares)
-- =====================================================================
do $$
begin
  alter publication supabase_realtime add table public.profiles;
exception when duplicate_object then null;
end $$;
do $$
begin
  alter publication supabase_realtime add table public.tournaments;
exception when duplicate_object then null;
end $$;
do $$
begin
  alter publication supabase_realtime add table public.matches;
exception when duplicate_object then null;
end $$;
do $$
begin
  alter publication supabase_realtime add table public.club_settings;
exception when duplicate_object then null;
end $$;
