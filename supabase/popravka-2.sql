-- Popravka 2: sesija do kraja uvek daje materijale (tolerancija 90 s),
-- i grupa vidi ko upravo uči. Pokreni JEDNOM u Supabase SQL Editoru.
-- Ne briše ništa: nalozi, materijali, kuće i grupe ostaju.

create or replace function public.finish_session(p_id uuid, p_completed boolean) returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  s public.sessions;
  elapsed int; used int; mins int; done boolean; streak int; reward jsonb; shield boolean;
begin
  select * into s from public.sessions where id = p_id and user_id = auth.uid() for update;
  if not found or s.ended_at is not null then raise exception 'Sesija ne postoji ili je već završena.'; end if;
  -- sekunde, sa 90 s tolerancije za kašnjenje mreže i sat telefona/laptopa
  elapsed := floor(extract(epoch from (now() - s.started_at)));
  select coalesce(sum(minutes), 0) into used from public.sessions
    where user_id = s.user_id and ended_at is not null and public.bg_day(started_at) = public.bg_day(now());
  done := p_completed and elapsed >= s.planned * 60 - 90;
  mins := greatest(0, least(s.planned, case when done then s.planned else elapsed / 60 end, 240, 960 - used));
  select exists(select 1 from public.parcels where owner_id = s.user_id and building = 'golubac') into shield;
  streak := public.current_streak(s.user_id, shield);
  reward := public.session_reward(mins, done, s.strict_mode, streak, s.user_id);
  update public.sessions set minutes = mins, completed = done, ended_at = now() where id = s.id;
  update public.profiles set
    struja = struja + (reward->>'struja')::int, drvo = drvo + (reward->>'drvo')::int,
    cigle = cigle + (reward->>'cigle')::int, staklo = staklo + (reward->>'staklo')::int,
    total_min = total_min + mins
  where id = s.user_id;
  return jsonb_build_object('minutes', mins, 'reward', reward, 'completed', done);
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
        'trophies', p.trophies))
      from public.profiles p where p.group_id = g.id), '[]'),
    'parcels', coalesce((select jsonb_agg(jsonb_build_object(
        'id', pa.id, 'ownerId', pa.owner_id, 'x', pa.x, 'y', pa.y, 'building', pa.building, 'golden', pa.golden))
      from public.parcels pa join public.profiles p on p.id = pa.owner_id where p.group_id = g.id), '[]'));
end $$;

grant execute on function public.finish_session(uuid, boolean), public.group_overview() to authenticated;
