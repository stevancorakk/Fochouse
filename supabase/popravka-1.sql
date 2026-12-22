-- Popravka 1: kolona "strict" je rezervisana reč, pa se preimenuje u strict_mode.
-- Pokreni ovo JEDNOM u Supabase SQL Editoru.

alter table public.sessions rename column strict to strict_mode;

drop function if exists public.session_reward(int, boolean, boolean, int, uuid);

create or replace function public.session_reward(m int, done boolean, p_strict boolean, streak int, p_user uuid)
returns jsonb language plpgsql stable security definer set search_path = public as $$
declare
  gardens int; solars int; libs int; legends text[];
  drvo numeric := 0; cigle numeric := 0; staklo numeric := 0;
  allm numeric; mat numeric; str numeric; glass numeric := 1;
begin
  select count(*) filter (where building = 'garden'), count(*) filter (where building = 'solar'),
         count(*) filter (where building = 'library'),
         coalesce(array_agg(building) filter (where building in ('pobednik','golubac','hram','avala')), '{}')
    into gardens, solars, libs, legends from public.parcels where owner_id = p_user;
  if done then
    if m >= 90 then drvo := 15; cigle := 10; staklo := 2;
    elsif m >= 50 then drvo := 10; cigle := 5;
    elsif m >= 25 then drvo := 5; end if;
    drvo := drvo + least(gardens, 2) * floor(m / 25.0);
  end if;
  allm := 1 + least(greatest(streak, 0), 10) * 0.02;
  if p_strict then allm := allm * 1.5; end if;
  mat := allm;
  if p_strict then mat := mat * (1 + 0.2 * least(libs, 2)); end if;
  if 'pobednik' = any(legends) then mat := mat * 1.05; end if;
  str := allm * (1 + 0.1 * least(solars, 2));
  if 'avala' = any(legends) then str := str * 1.25; end if;
  if 'hram' = any(legends) then glass := 1.15; end if;
  return jsonb_build_object(
    'struja', round(m * str)::int, 'drvo', round(drvo * mat)::int,
    'cigle', round(cigle * mat)::int, 'staklo', round(staklo * mat * glass)::int);
end $$;

create or replace function public.finish_session(p_id uuid, p_completed boolean) returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  s public.sessions;
  elapsed int; used int; mins int; done boolean; streak int; reward jsonb; shield boolean;
begin
  select * into s from public.sessions where id = p_id and user_id = auth.uid() for update;
  if not found or s.ended_at is not null then raise exception 'Sesija ne postoji ili je već završena.'; end if;
  elapsed := floor(extract(epoch from (now() - s.started_at)) / 60);
  select coalesce(sum(minutes), 0) into used from public.sessions
    where user_id = s.user_id and ended_at is not null and public.bg_day(started_at) = public.bg_day(now());
  mins := greatest(0, least(s.planned, elapsed, 240, 960 - used));
  done := p_completed and elapsed >= s.planned;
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

create or replace function public.start_session(p_planned int, p_strict boolean, p_subject text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  old uuid; s public.sessions;
begin
  for old in select id from public.sessions where user_id = auth.uid() and ended_at is null loop
    perform public.finish_session(old, false);
  end loop;
  insert into public.sessions (user_id, planned, strict_mode, subject)
    values (auth.uid(), greatest(5, least(240, p_planned)), p_strict, left(p_subject, 120))
    returning * into s;
  return jsonb_build_object('id', s.id, 'started_at', s.started_at);
end $$;

revoke execute on function public.session_reward(int, boolean, boolean, int, uuid) from public, anon, authenticated;
grant execute on function public.start_session(int, boolean, text), public.finish_session(uuid, boolean) to authenticated;
