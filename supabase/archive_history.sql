-- Archive instead of delete + notes in progress history (Dec 9 2026)
-- Archive: link dies at once (slug swapped for a random dead one, so every slug RPC already refuses it),
-- plan + all history stay. Restore: back on the dashboard with a NEW link to send.
alter table public.clients add column if not exists archived_at timestamptz;

create or replace function public.archive_client(p_client uuid)
returns void language sql volatile set search_path = public as $$
  update clients set archived_at = now(), slug = 'arquivada-' || replace(gen_random_uuid()::text, '-', '')
  where id = p_client and archived_at is null;
$$;

create or replace function public.restore_client(p_client uuid)
returns text language sql volatile set search_path = public as $$
  update clients set archived_at = null, slug = wl_new_slug(name) where id = p_client returning slug;
$$;

revoke all on function public.archive_client(uuid) from public, anon;
revoke all on function public.restore_client(uuid) from public, anon;
grant execute on function public.archive_client(uuid) to authenticated;
grant execute on function public.restore_client(uuid) to authenticated;

-- progress now also returns the client's notes (for the tap-a-day history view)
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
      where s.client_id = c.id and s.log_date >= current_date - 120), '[]'::json),
    'notes', coalesce((select json_agg(json_build_object('id', n.id, 'body', n.body, 'created_at', n.created_at) order by n.created_at)
      from client_notes n where n.client_id = c.id and n.created_at >= now() - interval '120 days'), '[]'::json)
  ) from clients c where c.slug = p_slug;
$$;
