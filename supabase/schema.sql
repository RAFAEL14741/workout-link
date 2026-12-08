-- Workout Link — run this once in Supabase: SQL Editor → New query → paste → Run.
-- Coach (your sister) logs in with Supabase Auth. Clients never log in:
-- they only reach their own plan through the secret slug in their link,
-- via the security-definer functions at the bottom.

create extension if not exists pgcrypto;

create table if not exists public.clients (
  id uuid primary key default gen_random_uuid(),
  coach_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  name text not null check (char_length(name) between 1 and 80),
  slug text not null unique default substr(replace(gen_random_uuid()::text, '-', ''), 1, 12),
  created_at timestamptz not null default now()
);

create table if not exists public.days (
  id uuid primary key default gen_random_uuid(),
  client_id uuid not null references public.clients(id) on delete cascade,
  title text not null default 'Day',
  position int not null default 0
);

create table if not exists public.exercises (
  id uuid primary key default gen_random_uuid(),
  day_id uuid not null references public.days(id) on delete cascade,
  name text not null default 'New exercise',
  sets int not null default 3 check (sets between 1 and 12),
  reps text not null default '10',
  rest text not null default '60 s',
  note text not null default '',
  video_url text not null default '',
  position int not null default 0
);

create table if not exists public.set_logs (
  id uuid primary key default gen_random_uuid(),
  client_id uuid not null references public.clients(id) on delete cascade,
  exercise_id uuid not null references public.exercises(id) on delete cascade,
  set_no int not null check (set_no between 1 and 12),
  kg numeric,
  done boolean not null default false,
  log_date date not null default current_date,
  updated_at timestamptz not null default now(),
  unique (exercise_id, set_no, log_date)
);

create table if not exists public.client_notes (
  id uuid primary key default gen_random_uuid(),
  client_id uuid not null references public.clients(id) on delete cascade,
  day_id uuid references public.days(id) on delete set null,
  body text not null check (char_length(body) between 1 and 1000),
  created_at timestamptz not null default now()
);

create index if not exists days_client_idx on public.days(client_id);
create index if not exists ex_day_idx on public.exercises(day_id);
create index if not exists logs_client_idx on public.set_logs(client_id, log_date);
create index if not exists notes_client_idx on public.client_notes(client_id, created_at);

-- ---------- Row Level Security: only the coach who owns a client sees it ----------
alter table public.clients enable row level security;
alter table public.days enable row level security;
alter table public.exercises enable row level security;
alter table public.set_logs enable row level security;
alter table public.client_notes enable row level security;

create policy "coach owns clients" on public.clients for all to authenticated
  using (coach_id = (select auth.uid())) with check (coach_id = (select auth.uid()));

create policy "coach owns days" on public.days for all to authenticated
  using (exists (select 1 from public.clients c where c.id = client_id and c.coach_id = (select auth.uid())))
  with check (exists (select 1 from public.clients c where c.id = client_id and c.coach_id = (select auth.uid())));

create policy "coach owns exercises" on public.exercises for all to authenticated
  using (exists (select 1 from public.days d join public.clients c on c.id = d.client_id
                 where d.id = day_id and c.coach_id = (select auth.uid())))
  with check (exists (select 1 from public.days d join public.clients c on c.id = d.client_id
                 where d.id = day_id and c.coach_id = (select auth.uid())));

create policy "coach reads logs" on public.set_logs for select to authenticated
  using (exists (select 1 from public.clients c where c.id = client_id and c.coach_id = (select auth.uid())));

create policy "coach reads notes" on public.client_notes for select to authenticated
  using (exists (select 1 from public.clients c where c.id = client_id and c.coach_id = (select auth.uid())));

-- ---------- Public functions for the client link (no login) ----------
create or replace function public.get_plan(p_slug text)
returns json language sql security definer set search_path = public stable as $$
  select json_build_object(
    'name', c.name,
    'days', coalesce((
      select json_agg(json_build_object(
        'id', d.id, 'title', d.title,
        'exercises', coalesce((
          select json_agg(to_jsonb(e) - 'day_id' order by e.position, e.name)
          from exercises e where e.day_id = d.id), '[]'::json)
      ) order by d.position, d.title)
      from days d where d.client_id = c.id), '[]'::json),
    'logs', coalesce((
      select json_agg(json_build_object('exercise_id', l.exercise_id, 'set_no', l.set_no, 'kg', l.kg, 'done', l.done))
      from set_logs l where l.client_id = c.id and l.log_date = current_date), '[]'::json)
  )
  from clients c where c.slug = p_slug;
$$;

create or replace function public.log_set(p_slug text, p_exercise uuid, p_set int, p_kg numeric, p_done boolean)
returns void language plpgsql security definer set search_path = public as $$
declare v_client uuid;
begin
  select c.id into v_client
  from clients c join days d on d.client_id = c.id join exercises e on e.day_id = d.id
  where c.slug = p_slug and e.id = p_exercise;
  if v_client is null then raise exception 'not found'; end if;
  insert into set_logs (client_id, exercise_id, set_no, kg, done)
  values (v_client, p_exercise, p_set, p_kg, p_done)
  on conflict (exercise_id, set_no, log_date)
  do update set kg = excluded.kg, done = excluded.done, updated_at = now();
end $$;

create or replace function public.add_note(p_slug text, p_day uuid, p_body text)
returns void language plpgsql security definer set search_path = public as $$
declare v_client uuid;
begin
  select id into v_client from clients where slug = p_slug;
  if v_client is null then raise exception 'not found'; end if;
  insert into client_notes (client_id, day_id, body)
  values (v_client, (select id from days where id = p_day and client_id = v_client), left(trim(p_body), 1000));
end $$;

revoke all on function public.get_plan(text) from public;
revoke all on function public.log_set(text, uuid, int, numeric, boolean) from public;
revoke all on function public.add_note(text, uuid, text) from public;
grant execute on function public.get_plan(text) to anon, authenticated;
grant execute on function public.log_set(text, uuid, int, numeric, boolean) to anon, authenticated;
grant execute on function public.add_note(text, uuid, text) to anon, authenticated;
