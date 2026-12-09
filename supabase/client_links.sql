-- Nicer client links + "Novo link" (Dec 8 2026)
-- Links now look like /w/mariana-k7p2qx: first name (no accents) + 6 random chars.
-- Alphabet skips look-alikes (0/o, 1/l/i). 31^6 ≈ 887M combos, so still unguessable.
-- reset_client_link gives a client a fresh link and keeps all history (the old link dies).

create or replace function public.wl_new_slug(p_name text)
returns text language plpgsql volatile set search_path = public as $$
declare
  a constant text := 'abcdefghjkmnpqrstuvwxyz23456789';
  base text; s text; b bytea; i int;
begin
  base := regexp_replace(translate(lower(split_part(trim(coalesce(p_name, '')), ' ', 1)),
    'áàâãäéèêëíìîïóòôõöúùûüçñ', 'aaaaaeeeeiiiiooooouuuucn'), '[^a-z]', '', 'g');
  base := left(base, 12);
  if base = '' then base := 'treino'; end if;
  loop
    b := uuid_send(gen_random_uuid());
    s := base || '-';
    for i in 0..5 loop s := s || substr(a, 1 + (get_byte(b, i) % 31), 1); end loop;
    exit when not exists (select 1 from clients where slug = s);
  end loop;
  return s;
end $$;

create or replace function public.wl_client_slug()
returns trigger language plpgsql set search_path = public as $$
begin new.slug := wl_new_slug(new.name); return new; end $$;

drop trigger if exists clients_slug on public.clients;
create trigger clients_slug before insert on public.clients
  for each row execute function public.wl_client_slug();

-- security invoker: RLS still applies, so a coach can only reset her own clients
create or replace function public.reset_client_link(p_client uuid)
returns text language sql volatile set search_path = public as $$
  update clients set slug = wl_new_slug(name) where id = p_client returning slug;
$$;

revoke all on function public.wl_new_slug(text) from public, anon;
revoke all on function public.reset_client_link(uuid) from public, anon;
grant execute on function public.reset_client_link(uuid) to authenticated;
