-- Offline sync + local dates (Dec 8 2026)
-- Why: current_date on Supabase is UTC, so a set done at 8 pm in Philly / 9 pm in Brazil
-- landed on TOMORROW. And sets saved offline then synced the next day got the sync day.
-- Fix: the phone sends its own local date (p_date). The server clamps it to
-- [today-3, today+1] so nobody can backfill months of fake logs.
-- Cardio + notes take a phone-made id (p_id) so a retry after a flaky connection
-- can't create a duplicate (on conflict do nothing).

create or replace function public.wl_clamp_date(p_date date)
returns date language sql stable set search_path = public as $$
  select case when p_date between current_date - 3 and current_date + 1 then p_date else current_date end;
$$;

-- get_plan: today's ticks for the phone's "today"
drop function if exists public.get_plan(text);
create or replace function public.get_plan(p_slug text, p_date date default null)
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
      from set_logs l where l.client_id = c.id and l.log_date = wl_clamp_date(coalesce(p_date, current_date))), '[]'::json)
  )
  from clients c where c.slug = p_slug;
$$;

drop function if exists public.log_set(text, uuid, int, numeric, boolean);
create or replace function public.log_set(p_slug text, p_exercise uuid, p_set int, p_kg numeric, p_done boolean, p_date date default null)
returns void language plpgsql security definer set search_path = public as $$
declare v_client uuid;
begin
  select c.id into v_client
  from clients c join days d on d.client_id = c.id join exercises e on e.day_id = d.id
  where c.slug = p_slug and e.id = p_exercise;
  if v_client is null then raise exception 'not found'; end if;
  insert into set_logs (client_id, exercise_id, set_no, kg, done, log_date)
  values (v_client, p_exercise, p_set, p_kg, p_done, wl_clamp_date(coalesce(p_date, current_date)))
  on conflict (exercise_id, set_no, log_date)
  do update set kg = excluded.kg, done = excluded.done, updated_at = now();
end $$;

drop function if exists public.add_note(text, uuid, text);
create or replace function public.add_note(p_slug text, p_day uuid, p_body text, p_id uuid default null)
returns void language plpgsql security definer set search_path = public as $$
declare v_client uuid;
begin
  select id into v_client from clients where slug = p_slug;
  if v_client is null then raise exception 'not found'; end if;
  insert into client_notes (id, client_id, day_id, body)
  values (coalesce(p_id, gen_random_uuid()), v_client, (select id from days where id = p_day and client_id = v_client), left(trim(p_body), 1000))
  on conflict (id) do nothing;
end $$;

drop function if exists public.log_cardio(text, text, numeric, numeric, int, int, int, text);
create or replace function public.log_cardio(p_slug text, p_kind text, p_minutes numeric, p_km numeric, p_kcal int, p_hr int, p_rpe int, p_note text, p_date date default null, p_id uuid default null)
returns uuid language plpgsql security definer set search_path = public as $$
declare v_client uuid; v_id uuid := coalesce(p_id, gen_random_uuid());
begin
  select id into v_client from clients where slug = p_slug;
  if v_client is null then raise exception 'not found'; end if;
  insert into cardio_logs (id, client_id, kind, minutes, distance_km, calories, avg_hr, rpe, note, log_date)
  values (v_id, v_client, p_kind, p_minutes, p_km, p_kcal, p_hr, p_rpe, left(coalesce(trim(p_note), ''), 500), wl_clamp_date(coalesce(p_date, current_date)))
  on conflict (id) do nothing;
  return v_id;
end $$;

-- deleting a cardio entry: allow the last 3 days (matches the clamp window)
create or replace function public.delete_cardio(p_slug text, p_id uuid)
returns void language sql security definer set search_path = public as $$
  delete from cardio_logs l using clients c
  where l.id = p_id and l.client_id = c.id and c.slug = p_slug and l.log_date >= current_date - 3;
$$;

revoke all on function public.wl_clamp_date(date) from public;
revoke all on function public.get_plan(text, date) from public;
revoke all on function public.log_set(text, uuid, int, numeric, boolean, date) from public;
revoke all on function public.add_note(text, uuid, text, uuid) from public;
revoke all on function public.log_cardio(text, text, numeric, numeric, int, int, int, text, date, uuid) from public;
grant execute on function public.get_plan(text, date) to anon, authenticated;
grant execute on function public.log_set(text, uuid, int, numeric, boolean, date) to anon, authenticated;
grant execute on function public.add_note(text, uuid, text, uuid) to anon, authenticated;
grant execute on function public.log_cardio(text, text, numeric, numeric, int, int, int, text, date, uuid) to anon, authenticated;
