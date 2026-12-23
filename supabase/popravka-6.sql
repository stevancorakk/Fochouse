-- Popravka 6: profilne slike i grupni čet.
-- Pokreni JEDNOM u Supabase SQL Editoru. Ne briše ništa.

-- ---------- Profilne slike i grupni čet ----------
alter table public.profiles add column if not exists avatar text
  constraint profiles_avatar_check check (avatar is null or (length(avatar) <= 40000
    and avatar ~ '^data:image/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$'));

create table if not exists public.messages (
  id bigint generated always as identity primary key,
  group_id uuid not null references public.groups on delete cascade,
  user_id uuid not null references public.profiles on delete cascade,
  body text not null check (char_length(body) between 1 and 500),
  created_at timestamptz not null default now()
);
create index if not exists messages_group on public.messages (group_id, id desc);
alter table public.messages enable row level security;

create or replace function public.set_avatar(p_data text) returns void
language plpgsql security definer set search_path = public as $$
begin
  update public.profiles set avatar = nullif(p_data, '') where id = auth.uid();
end $$;

create or replace function public.get_messages(p_after bigint default 0) returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare g uuid := public.my_group();
begin
  if g is null then return '[]'::jsonb; end if;
  return coalesce((select jsonb_agg(x.m order by x.id) from (
    select m.id, jsonb_build_object('id', m.id, 'userId', m.user_id, 'username', p.username,
                                   'body', m.body, 'at', m.created_at) m
    from public.messages m join public.profiles p on p.id = m.user_id
    where m.group_id = g and m.id > coalesce(p_after, 0)
    order by m.id desc limit 100) x), '[]'::jsonb);
end $$;

create or replace function public.send_message(p_body text) returns void
language plpgsql security definer set search_path = public as $$
declare g uuid := public.my_group(); b text := btrim(coalesce(p_body, ''));
begin
  if g is null then raise exception 'Čet radi samo u grupi.'; end if;
  if b = '' then raise exception 'Poruka je prazna.'; end if;
  if char_length(b) > 500 then raise exception 'Poruka može da ima najviše 500 znakova.'; end if;
  if (select count(*) from public.messages where user_id = auth.uid() and created_at > now() - interval '10 seconds') >= 5 then
    raise exception 'Polako, sačekaj par sekundi.'; end if;
  insert into public.messages (group_id, user_id, body) values (g, auth.uid(), b);
end $$;

create or replace function public.delete_message(p_id bigint) returns void
language plpgsql security definer set search_path = public as $$
begin
  delete from public.messages where id = p_id and user_id = auth.uid();
end $$;

create or replace function public.group_overview() returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare g public.groups; s0 date; s1 date;
begin
  select * into g from public.groups where id = public.my_group();
  if not found then return null; end if;
  s0 := public.season_start(public.season_of(public.bg_day(now())));
  s1 := (s0 + interval '3 months')::date;
  return jsonb_build_object(
    'id', g.id, 'name', g.name, 'code', g.code,
    'lastMessageId', coalesce((select max(id) from public.messages where group_id = g.id), 0),
    'members', coalesce((select jsonb_agg(jsonb_build_object(
        'id', p.id, 'username', p.username, 'houseLevel', p.house_level,
        'seasonMin', coalesce((select sum(minutes) from public.sessions s where s.user_id = p.id and s.ended_at is not null
                                and public.bg_day(s.started_at) >= s0 and public.bg_day(s.started_at) < s1), 0),
        'lit', exists(select 1 from public.sessions s where s.user_id = p.id and s.completed and s.minutes >= 25
                      and public.bg_day(s.started_at) = public.bg_day(now())),
        'studying', exists(select 1 from public.sessions s where s.user_id = p.id and s.ended_at is null
                      and s.started_at > now() - make_interval(mins => s.planned + 5)),
        'parcels', (select count(*) from public.parcels where owner_id = p.id),
        'points', public.estate_points(p.id),
        'avatar', p.avatar,
        'trophies', p.trophies))
      from public.profiles p where p.group_id = g.id), '[]'),
    'parcels', coalesce((select jsonb_agg(jsonb_build_object(
        'id', pa.id, 'ownerId', pa.owner_id, 'x', pa.x, 'y', pa.y, 'building', pa.building, 'golden', pa.golden))
      from public.parcels pa join public.profiles p on p.id = pa.owner_id where p.group_id = g.id), '[]'),
    'events', coalesce((select jsonb_agg(x.e order by x.at desc) from (
        select jsonb_build_object('attacker', coalesce(a.username, '?'), 'victim', coalesce(v.username, '?'),
                                  'building', c.building, 'at', c.created_at) e, c.created_at at
        from public.conquests c left join public.profiles a on a.id = c.attacker_id left join public.profiles v on v.id = c.victim_id
        where c.group_id = g.id order by c.created_at desc limit 10) x), '[]'));
end $$;

revoke execute on function public.set_avatar(text), public.get_messages(bigint), public.send_message(text), public.delete_message(bigint) from public, anon;
grant execute on function public.set_avatar(text), public.get_messages(bigint), public.send_message(text), public.delete_message(bigint), public.group_overview() to authenticated;
