-- Cardio + progress (run after schema.sql)
alter table public.clients add column if not exists cardio_goal_min int not null default 150 check (cardio_goal_min between 0 and 2000);

create table if not exists public.cardio_logs (
  id uuid primary key default gen_random_uuid(),
  client_id uuid not null references public.clients(id) on delete cascade,
  log_date date not null default current_date,
  kind text not null check (kind in ('corrida','caminhada','esteira','bike','eliptico','escada','remo','corda','natacao','danca','outro')),
  minutes numeric not null check (minutes > 0 and minutes <= 600),
  distance_km numeric check (distance_km is null or (distance_km >= 0 and distance_km <= 300)),
  calories int check (calories is null or (calories >= 0 and calories <= 10000)),
  avg_hr int check (avg_hr is null or (avg_hr between 30 and 230)),
  rpe int check (rpe is null or (rpe between 1 and 10)),
  note text not null default '' check (char_length(note) <= 500),
  created_at timestamptz not null default now()
);
create index if not exists cardio_client_idx on public.cardio_logs(client_id, log_date);
alter table public.cardio_logs enable row level security;
create policy "coach reads cardio" on public.cardio_logs for select to authenticated
  using (exists (select 1 from public.clients c where c.id = client_id and c.coach_id = (select auth.uid())));

create or replace function public.log_cardio(p_slug text, p_kind text, p_minutes numeric, p_km numeric, p_kcal int, p_hr int, p_rpe int, p_note text)
returns uuid language plpgsql security definer set search_path = public as $$
declare v_client uuid; v_id uuid;
begin
  select id into v_client from clients where slug = p_slug;
  if v_client is null then raise exception 'not found'; end if;
  insert into cardio_logs (client_id, kind, minutes, distance_km, calories, avg_hr, rpe, note)
  values (v_client, p_kind, p_minutes, p_km, p_kcal, p_hr, p_rpe, left(coalesce(trim(p_note), ''), 500))
  returning id into v_id;
  return v_id;
end $$;

create or replace function public.delete_cardio(p_slug text, p_id uuid)
returns void language sql security definer set search_path = public as $$
  delete from cardio_logs l using clients c
  where l.id = p_id and l.client_id = c.id and c.slug = p_slug and l.log_date >= current_date - 1;
$$;

-- Everything the client's Progress + Cardio tabs need, last 120 days
create or replace function public.get_progress(p_slug text)
returns json language sql security definer set search_path = public stable as $$
  select json_build_object(
    'cardio_goal_min', c.cardio_goal_min,
    'cardio', coalesce((select json_agg(json_build_object('id', l.id, 'log_date', l.log_date, 'kind', l.kind, 'minutes', l.minutes,
        'distance_km', l.distance_km, 'calories', l.calories, 'avg_hr', l.avg_hr, 'rpe', l.rpe, 'note', l.note) order by l.log_date desc, l.created_at desc)
      from cardio_logs l where l.client_id = c.id and l.log_date >= current_date - 120), '[]'::json),
    'sets', coalesce((select json_agg(json_build_object('exercise_id', s.exercise_id, 'name', e.name, 'set_no', s.set_no, 'kg', s.kg,
        'reps', e.reps, 'done', s.done, 'log_date', s.log_date) order by s.log_date)
      from set_logs s join exercises e on e.id = s.exercise_id
      where s.client_id = c.id and s.log_date >= current_date - 120), '[]'::json)
  ) from clients c where c.slug = p_slug;
$$;

revoke all on function public.log_cardio(text, text, numeric, numeric, int, int, int, text) from public;
revoke all on function public.delete_cardio(text, uuid) from public;
revoke all on function public.get_progress(text) from public;
grant execute on function public.log_cardio(text, text, numeric, numeric, int, int, int, text) to anon, authenticated;
grant execute on function public.delete_cardio(text, uuid) to anon, authenticated;
grant execute on function public.get_progress(text) to anon, authenticated;
