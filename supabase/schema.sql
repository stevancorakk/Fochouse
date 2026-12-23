-- =====================================================================
-- Fochouse — baza za Supabase
-- Pokreni ceo fajl jednom: Supabase → SQL Editor → New query → Run.
-- Pravila su ista kao u src/game/rules.ts (ako menjaš brojeve, menjaj na oba mesta).
-- =====================================================================

create extension if not exists pgcrypto;

-- ---------- Tabele ----------
create table if not exists public.groups (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(name) between 2 and 40),
  code text not null unique,
  created_at timestamptz not null default now()
);

create table if not exists public.profiles (
  id uuid primary key references auth.users on delete cascade,
  username text not null unique check (username ~ '^[A-Za-z0-9_]{3,20}$'),
  house_level int not null default 1 check (house_level between 1 and 4),
  struja int not null default 0 check (struja >= 0),
  drvo int not null default 0 check (drvo >= 0),
  cigle int not null default 0 check (cigle >= 0),
  staklo int not null default 0 check (staklo >= 0),
  total_min int not null default 0,
  decor text[] not null default '{}',
  trophies jsonb not null default '[]',
  champion_count int not null default 0,
  group_id uuid references public.groups on delete set null,
  created_at timestamptz not null default now()
);
create unique index if not exists profiles_username_lower on public.profiles (lower(username));

create table if not exists public.parcels (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references public.profiles on delete cascade,
  x int not null,
  y int not null,
  building text,
  golden boolean not null default false
);
create index if not exists parcels_owner on public.parcels (owner_id);

create table if not exists public.sessions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles on delete cascade,
  started_at timestamptz not null default now(),
  ended_at timestamptz,
  planned int not null check (planned between 5 and 240),
  minutes int not null default 0,
  completed boolean not null default false,
  strict_mode boolean not null default false,
  subject text check (char_length(subject) <= 120)
);
create index if not exists sessions_user on public.sessions (user_id, started_at);

create table if not exists public.season_awards (
  group_id uuid not null references public.groups on delete cascade,
  season text not null,
  primary key (group_id, season)
);

create table if not exists public.conquests (
  id bigint generated always as identity primary key,
  group_id uuid not null references public.groups on delete cascade,
  attacker_id uuid references public.profiles on delete set null,
  victim_id uuid references public.profiles on delete set null,
  building text,
  created_at timestamptz not null default now()
);
create index if not exists conquests_group on public.conquests (group_id, created_at desc);

create table if not exists public.user_data (
  user_id uuid primary key references public.profiles on delete cascade,
  data jsonb not null default '{}',
  updated_at timestamptz not null default now()
);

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

-- ---------- Novi nalog: profil + šator na parceli (0,0) ----------
create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id, username) values (new.id, new.raw_user_meta_data->>'username');
  insert into public.parcels (owner_id, x, y, building) values (new.id, 0, 0, 'house');
  return new;
end $$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_user();

-- ---------- Pomoćne funkcije ----------
create or replace function public.my_group() returns uuid
language sql stable security definer set search_path = public as $$
  select group_id from public.profiles where id = auth.uid()
$$;

create or replace function public.bg_day(t timestamptz) returns date
language sql immutable as $$ select (t at time zone 'Europe/Belgrade')::date $$;

create or replace function public.season_of(d date) returns text
language sql immutable as $$ select extract(year from d)::int || '-S' || ((extract(month from d)::int - 1) / 3 + 1) $$;

create or replace function public.season_start(s text) returns date
language sql immutable as $$
  select make_date(split_part(s, '-S', 1)::int, (split_part(s, '-S', 2)::int - 1) * 3 + 1, 1)
$$;

create or replace function public.lit_days(p_user uuid) returns setof date
language sql stable security definer set search_path = public as $$
  select distinct public.bg_day(started_at) from public.sessions
  where user_id = p_user and completed and minutes >= 25
$$;

create or replace function public.current_streak(p_user uuid, p_shield boolean) returns int
language plpgsql stable security definer set search_path = public as $$
declare
  today date := public.bg_day(now());
  d date;
  n int := 0;
  used text[] := '{}';
  wk text;
  days date[];
begin
  select array_agg(x) into days from public.lit_days(p_user) x;
  if days is null then return 0; end if;
  d := case when today = any(days) then today else today - 1 end;
  for i in 1..3660 loop
    if d = any(days) then n := n + 1; d := d - 1; continue; end if;
    wk := to_char(d, 'IYYY-IW');
    if p_shield and n > 0 and not (wk = any(used)) and (d - 1) = any(days) then
      used := used || wk; d := d - 1; continue;
    end if;
    exit;
  end loop;
  return n;
end $$;

create or replace function public.best_streak(p_user uuid) returns int
language sql stable security definer set search_path = public as $$
  select coalesce(max(c), 0) from (
    select count(*) c from (
      select x, x - (row_number() over (order by x))::int as grp from public.lit_days(p_user) x
    ) t group by grp
  ) s
$$;

create or replace function public.estate_points(p_user uuid) returns int
language sql stable security definer set search_path = public as $$
  select coalesce((select sum(case
      when building in ('pobednik','golubac','hram','avala') then 5
      when building in ('pool','tennis') then 2
      when building in ('gardos','immo','blok45','hotel','genex') then 3 else 0 end) from public.parcels where owner_id = p_user), 0)::int
    + coalesce((select cardinality(decor) + jsonb_array_length(trophies) from public.profiles where id = p_user), 0)
$$;

-- Plaćanje: skida materijale ili javlja grešku
create or replace function public.pay(p_user uuid, s int, d int, c int, st int) returns void
language plpgsql security definer set search_path = public as $$
begin
  update public.profiles set struja = struja - s, drvo = drvo - d, cigle = cigle - c, staklo = staklo - st
  where id = p_user and struja >= s and drvo >= d and cigle >= c and staklo >= st;
  if not found then raise exception 'Nemaš dovoljno materijala.'; end if;
end $$;

-- ---------- Zarada (ista formula kao sessionReward u rules.ts) ----------
create or replace function public.session_reward(m int, done boolean, p_strict boolean, streak int, p_user uuid)
returns jsonb language plpgsql stable security definer set search_path = public as $$
declare
  n jsonb; legends text[]; dec text[];
  drvo numeric := 0; cigle numeric := 0; staklo numeric := 0;
  allm numeric; mat numeric; wb numeric; str numeric; glass numeric := 1;
  lampa int; bunar int; klupa int;
begin
  -- koliko kojih građevina (najviše 3 iste se računaju)
  select coalesce(jsonb_object_agg(building, least(c, 3)), '{}') into n
    from (select building, count(*) c from public.parcels where owner_id = p_user and building is not null group by building) x;
  select coalesce(array_agg(building), '{}') into legends from public.parcels
    where owner_id = p_user and building in ('pobednik','golubac','hram','avala');
  select coalesce(decor, '{}') into dec from public.profiles where id = p_user;
  lampa := case when 'lampa' = any(dec) then 1 else 0 end;
  bunar := case when 'bunar' = any(dec) then 1 else 0 end;
  klupa := case when 'klupa' = any(dec) then 1 else 0 end;
  if done then
    if m >= 90 then drvo := 15; cigle := 10; staklo := 2;
    elsif m >= 50 then drvo := 10; cigle := 5;
    elsif m >= 25 then drvo := 5; end if;
  end if;
  drvo := drvo + coalesce((n->>'garden')::int, 0) * floor(m / 10.0) + klupa * floor(m / 20.0);
  cigle := cigle + coalesce((n->>'gardos')::int, 0) * floor(m / 20.0) + bunar * floor(m / 30.0);
  staklo := staklo + (coalesce((n->>'library')::int, 0) + coalesce((n->>'hotel')::int, 0)) * floor(m / 30.0);
  allm := 1 + least(greatest(streak, 0), 10) * 0.02;
  if p_strict then allm := allm * 1.5; end if;
  mat := allm;
  if p_strict then mat := mat * (1 + 0.2 * coalesce((n->>'library')::int, 0)); end if;
  if 'pobednik' = any(legends) then mat := mat * 1.05; end if;
  wb := mat * (1 + 0.1 * coalesce((n->>'immo')::int, 0));
  str := allm * (1 + 0.2 * coalesce((n->>'solar')::int, 0) + 0.05 * lampa
    + 0.05 * (coalesce((n->>'pool')::int, 0) + coalesce((n->>'tennis')::int, 0))
    + 0.15 * coalesce((n->>'blok45')::int, 0) + 0.2 * coalesce((n->>'genex')::int, 0));
  if 'avala' = any(legends) then str := str * 1.25; end if;
  if 'hram' = any(legends) then glass := 1.15; end if;
  return jsonb_build_object(
    'struja', round(m * str)::int, 'drvo', round(drvo * wb)::int,
    'cigle', round(cigle * wb)::int, 'staklo', round(staklo * mat * glass)::int);
end $$;

-- ---------- Sesije ----------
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

-- ---------- Kuća, parcele, građevine, ukrasi ----------
create or replace function public.upgrade_house() returns void
language plpgsql security definer set search_path = public as $$
declare lvl int;
begin
  select house_level into lvl from public.profiles where id = auth.uid() for update;
  if lvl >= 4 then raise exception 'Već imaš Vilu.'; end if;
  if lvl = 1 then perform public.pay(auth.uid(), 300, 60, 0, 0);
  elsif lvl = 2 then perform public.pay(auth.uid(), 800, 40, 30, 0);
  else perform public.pay(auth.uid(), 1500, 0, 60, 20); end if;
  update public.profiles set house_level = lvl + 1 where id = auth.uid();
end $$;

create or replace function public.buy_parcel(p_x int, p_y int) returns void
language plpgsql security definer set search_path = public as $$
declare me public.profiles; k int;
begin
  select * into me from public.profiles where id = auth.uid() for update;
  if me.house_level < 4 then raise exception 'Parcele se otključavaju kad sagradiš Vilu.'; end if;
  if exists (select 1 from public.parcels where owner_id = me.id and x = p_x and y = p_y)
     or not exists (select 1 from public.parcels where owner_id = me.id and abs(x - p_x) + abs(y - p_y) = 1)
     or exists (select 1 from public.parcels p join public.profiles o on o.id = p.owner_id
                where me.group_id is not null and o.group_id = me.group_id and o.id <> me.id
                  and greatest(abs(p.x - p_x), abs(p.y - p_y)) <= 1)
  then raise exception 'Ovu parcelu ne možeš da kupiš.'; end if;
  select count(*) + 1 into k from public.parcels where owner_id = me.id;
  perform public.pay(me.id, 0, 0, 20 + 10 * k, k / 2);
  insert into public.parcels (owner_id, x, y) values (me.id, p_x, p_y);
end $$;

create or replace function public.build(p_parcel uuid, p_kind text) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not exists (select 1 from public.parcels where id = p_parcel and owner_id = auth.uid() and building is null) then
    raise exception 'Parcela nije slobodna.'; end if;
  case p_kind
    when 'garden' then perform public.pay(auth.uid(), 0, 80, 0, 0);
    when 'solar' then perform public.pay(auth.uid(), 0, 0, 0, 20);
    when 'library' then perform public.pay(auth.uid(), 0, 0, 0, 30);
    when 'pool' then perform public.pay(auth.uid(), 0, 0, 120, 0);
    when 'tennis' then perform public.pay(auth.uid(), 0, 0, 150, 0);
    when 'gardos' then perform public.pay(auth.uid(), 0, 0, 120, 0);
    when 'immo' then perform public.pay(auth.uid(), 0, 150, 80, 0);
    when 'blok45' then perform public.pay(auth.uid(), 0, 0, 200, 15);
    when 'hotel' then perform public.pay(auth.uid(), 0, 0, 180, 30);
    when 'genex' then perform public.pay(auth.uid(), 0, 0, 250, 50);
    else raise exception 'Nepoznata građevina.';
  end case;
  update public.parcels set building = p_kind where id = p_parcel;
end $$;

create or replace function public.place_legend(p_parcel uuid, p_kind text) returns void
language plpgsql security definer set search_path = public as $$
declare me public.profiles; h numeric; ok boolean;
begin
  select * into me from public.profiles where id = auth.uid();
  if not exists (select 1 from public.parcels where id = p_parcel and owner_id = me.id and building is null) then
    raise exception 'Parcela nije slobodna.'; end if;
  if exists (select 1 from public.parcels where owner_id = me.id and building = p_kind) then
    raise exception 'Ovu legendu već imaš.'; end if;
  h := me.total_min / 60.0;
  ok := case p_kind
    when 'pobednik' then h >= 100
    when 'golubac' then public.best_streak(me.id) >= 30
    when 'hram' then h >= 250
    when 'avala' then h >= 500 or me.champion_count >= 2
    else false end;
  if not ok then raise exception 'Legenda još nije otključana.'; end if;
  update public.parcels set building = p_kind,
    golden = not exists (select 1 from public.parcels p join public.profiles o on o.id = p.owner_id
                         where me.group_id is not null and o.group_id = me.group_id and o.id <> me.id and p.building = p_kind)
  where id = p_parcel;
end $$;

create or replace function public.build_at(p_x int, p_y int, p_kind text) returns void
language plpgsql security definer set search_path = public as $$
declare me public.profiles; pid uuid;
begin
  select * into me from public.profiles where id = auth.uid() for update;
  if me.house_level < 4 then raise exception 'Širenje se otključava kad sagradiš Vilu.'; end if;
  if exists (select 1 from public.parcels where owner_id = me.id and x = p_x and y = p_y)
     or not exists (select 1 from public.parcels where owner_id = me.id and abs(x - p_x) + abs(y - p_y) = 1)
     or exists (select 1 from public.parcels p join public.profiles o on o.id = p.owner_id
                where me.group_id is not null and o.group_id = me.group_id and o.id <> me.id
                  and greatest(abs(p.x - p_x), abs(p.y - p_y)) <= 1)
  then raise exception 'Ovde ne možeš da gradiš.'; end if;
  -- parcela dolazi besplatno uz građevinu
  insert into public.parcels (owner_id, x, y) values (me.id, p_x, p_y) returning id into pid;
  if p_kind in ('pobednik','golubac','hram','avala') then perform public.place_legend(pid, p_kind);
  else perform public.build(pid, p_kind); end if;
end $$;

create or replace function public.buy_decor(p_kind text) returns void
language plpgsql security definer set search_path = public as $$
begin
  if exists (select 1 from public.profiles where id = auth.uid() and p_kind = any(decor)) then
    raise exception 'Ovaj ukras već imaš.'; end if;
  case p_kind
    when 'lampa' then perform public.pay(auth.uid(), 80, 0, 0, 0);
    when 'bunar' then perform public.pay(auth.uid(), 0, 0, 25, 0);
    when 'klupa' then perform public.pay(auth.uid(), 0, 30, 0, 0);
    when 'cvece' then perform public.pay(auth.uid(), 0, 15, 0, 0);
    else raise exception 'Nepoznat ukras.';
  end case;
  update public.profiles set decor = decor || p_kind where id = auth.uid();
end $$;

-- ---------- Osvajanje (rat) ----------
create or replace function public.is_protected(p_user uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists(select 1 from public.sessions s where s.user_id = p_user and (
    (s.completed and s.minutes >= 25 and public.bg_day(s.started_at) = public.bg_day(now()))
    or (s.ended_at is null and s.started_at > now() - make_interval(mins => s.planned + 5))))
$$;

create or replace function public.conquer(p_x int, p_y int) returns void
language plpgsql security definer set search_path = public as $$
declare me public.profiles; t public.parcels; k int; genex boolean; price int;
  rs int := 0; rd int := 0; rc int := 0; rst int := 0;
begin
  select * into me from public.profiles where id = auth.uid() for update;
  if me.group_id is null then raise exception 'Osvajanje radi samo u grupi.'; end if;
  if me.house_level < 4 then raise exception 'Osvajanje se otključava kad sagradiš Vilu.'; end if;
  select p.* into t from public.parcels p join public.profiles o on o.id = p.owner_id
    where p.x = p_x and p.y = p_y and o.group_id = me.group_id and o.id <> me.id for update of p;
  if not found then raise exception 'Tu nema tuđe parcele.'; end if;
  if t.building = 'house' or t.building in ('pobednik','golubac','hram','avala') then
    raise exception 'Kuća i legende ne mogu da se osvoje.'; end if;
  if public.is_protected(t.owner_id) then raise exception 'Vlasnik je danas učio, svetla ga štite.'; end if;
  if not exists (select 1 from public.parcels where owner_id = me.id
                 and greatest(abs(x - p_x), abs(y - p_y)) <= 2) then
    raise exception 'Parcela je predaleko od tvog poseda.'; end if;
  select count(*), bool_or(building = 'genex') into k, genex from public.parcels where owner_id = me.id;
  price := round((600 + 50 * k + case when t.building is null then 0 else 300 end) * case when genex then 0.8 else 1 end);
  perform public.pay(me.id, price, 0, 0, 0);
  -- pola cene građevine vlasniku
  case t.building
    when 'garden' then rd := 40;
    when 'solar' then rst := 10;
    when 'library' then rst := 15;
    when 'pool' then rc := 60;
    when 'tennis' then rc := 75;
    when 'gardos' then rc := 60;
    when 'immo' then rd := 75; rc := 40;
    when 'blok45' then rc := 100; rst := 7;
    when 'hotel' then rc := 90; rst := 15;
    when 'genex' then rc := 125; rst := 25;
    else null;
  end case;
  update public.profiles set struja = struja + rs, drvo = drvo + rd, cigle = cigle + rc, staklo = staklo + rst
    where id = t.owner_id;
  insert into public.conquests (group_id, attacker_id, victim_id, building) values (me.group_id, me.id, t.owner_id, t.building);
  update public.parcels set owner_id = me.id, building = null, golden = false where id = t.id;
end $$;

-- ---------- Profilna slika i čet ----------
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

-- ---------- Grupe ----------
create or replace function public.move_into_group(p_user uuid, p_group uuid) returns void
language plpgsql security definer set search_path = public as $$
declare hx int; hy int; dx int; dy int;
begin
  select x, y into hx, hy from public.parcels where owner_id = p_user order by (building = 'house') desc limit 1;
  select c.x - hx, c.y - hy into dx, dy
  from generate_series(-60, 60) as cx(x) cross join generate_series(-60, 60) as cy(y)
  cross join lateral (select cx.x as x, cy.y as y) c
  where not exists (
    select 1 from public.parcels m
    join public.parcels o on o.owner_id in (select id from public.profiles where group_id = p_group and id <> p_user)
    where m.owner_id = p_user
      and greatest(abs(o.x - (m.x + c.x - hx)), abs(o.y - (m.y + c.y - hy))) < 4)
  order by c.x * c.x + c.y * c.y, c.y, c.x
  limit 1;
  update public.parcels set x = x + dx, y = y + dy where owner_id = p_user;
  update public.profiles set group_id = p_group where id = p_user;
end $$;

create or replace function public.create_group(p_name text) returns text
language plpgsql security definer set search_path = public as $$
declare g uuid; c text;
begin
  if public.my_group() is not null then raise exception 'Već si u grupi.'; end if;
  if char_length(trim(p_name)) not between 2 and 40 then raise exception 'Ime grupe: 2–40 znakova.'; end if;
  loop
    c := 'FOCH-' || (1000 + floor(random() * 9000))::int;
    exit when not exists (select 1 from public.groups where code = c);
  end loop;
  insert into public.groups (name, code) values (trim(p_name), c) returning id into g;
  perform public.move_into_group(auth.uid(), g);
  return c;
end $$;

create or replace function public.join_group(p_code text) returns void
language plpgsql security definer set search_path = public as $$
declare g uuid;
begin
  if public.my_group() is not null then raise exception 'Već si u grupi.'; end if;
  select id into g from public.groups where upper(code) = upper(trim(p_code));
  if g is null then raise exception 'Ne postoji grupa sa tim kodom.'; end if;
  if (select count(*) from public.profiles where group_id = g) >= 20 then raise exception 'Grupa je puna (najviše 20).'; end if;
  perform public.move_into_group(auth.uid(), g);
end $$;

create or replace function public.leave_group() returns void
language sql security definer set search_path = public as $$
  update public.profiles set group_id = null where id = auth.uid()
$$;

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

create or replace function public.claim_season_rewards() returns void
language plpgsql security definer set search_path = public as $$
declare g uuid; prev text; s0 date; s1 date; r record; kinds text[] := array['zlato','srebro','bronza']; i int := 0;
begin
  g := public.my_group();
  if g is null then return; end if;
  s0 := (public.season_start(public.season_of(public.bg_day(now()))) - interval '3 months')::date;
  prev := public.season_of(s0);
  s1 := (s0 + interval '3 months')::date;
  insert into public.season_awards (group_id, season) values (g, prev) on conflict do nothing;
  if not found then return; end if;
  for r in
    select p.id, sum(s.minutes) t from public.profiles p join public.sessions s on s.user_id = p.id
    where p.group_id = g and s.ended_at is not null and public.bg_day(s.started_at) >= s0 and public.bg_day(s.started_at) < s1
    group by p.id having sum(s.minutes) > 0 order by t desc limit 3
  loop
    i := i + 1;
    update public.profiles set trophies = trophies || jsonb_build_array(jsonb_build_object('kind', kinds[i], 'season', prev)),
      champion_count = champion_count + (case when i = 1 then 1 else 0 end)
    where id = r.id;
  end loop;
end $$;

create or replace function public.delete_account() returns void
language sql security definer set search_path = public, auth as $$
  delete from auth.users where id = auth.uid()
$$;

-- ---------- Bezbednost (RLS): direktno se čita samo dozvoljeno, a menja se samo kroz funkcije ----------
alter table public.groups enable row level security;
alter table public.profiles enable row level security;
alter table public.parcels enable row level security;
alter table public.sessions enable row level security;
alter table public.season_awards enable row level security;
alter table public.user_data enable row level security;
alter table public.conquests enable row level security;
alter table public.messages enable row level security;

drop policy if exists "profil: svoj i iz grupe" on public.profiles;
create policy "profil: svoj i iz grupe" on public.profiles for select
  using (id = auth.uid() or (group_id is not null and group_id = public.my_group()));

drop policy if exists "parcele: svoje i iz grupe" on public.parcels;
create policy "parcele: svoje i iz grupe" on public.parcels for select
  using (owner_id = auth.uid() or owner_id in (select id from public.profiles where group_id = public.my_group()));

drop policy if exists "sesije: samo svoje" on public.sessions;
create policy "sesije: samo svoje" on public.sessions for select using (user_id = auth.uid());

drop policy if exists "grupa: samo svoja" on public.groups;
create policy "grupa: samo svoja" on public.groups for select using (id = public.my_group());

drop policy if exists "licni podaci: samo svoji" on public.user_data;
create policy "licni podaci: samo svoji" on public.user_data for all
  using (user_id = auth.uid()) with check (user_id = auth.uid());

-- Pomoćne funkcije koje ne treba zvati spolja
revoke execute on function public.pay(uuid, int, int, int, int) from public, anon, authenticated;
revoke execute on function public.move_into_group(uuid, uuid) from public, anon, authenticated;
revoke execute on function public.session_reward(int, boolean, boolean, int, uuid) from public, anon, authenticated;
revoke execute on function public.current_streak(uuid, boolean) from public, anon, authenticated;
revoke execute on function public.handle_new_user() from public, anon, authenticated;
revoke execute on function public.lit_days(uuid) from public, anon, authenticated;
revoke execute on function public.best_streak(uuid) from public, anon, authenticated;
revoke execute on function public.estate_points(uuid) from public, anon, authenticated;
revoke execute on function public.is_protected(uuid) from public, anon, authenticated;
revoke execute on function public.conquer(int, int) from public, anon;
revoke execute on function public.set_avatar(text), public.get_messages(bigint), public.send_message(text), public.delete_message(bigint) from public, anon;

-- ---------- Dozvole za aplikaciju (ulogovani korisnici) ----------
-- Tabele su i dalje zaštićene pravilima iznad (RLS); ovo samo dozvoljava aplikaciji da ih pita.
grant usage on schema public to anon, authenticated;
grant select on public.profiles, public.parcels, public.sessions, public.groups to authenticated;
grant select, insert, update, delete on public.user_data to authenticated;
grant execute on function
  public.my_group(), public.start_session(int, boolean, text), public.finish_session(uuid, boolean),
  public.upgrade_house(), public.buy_parcel(int, int), public.build(uuid, text), public.place_legend(uuid, text),
  public.buy_decor(text), public.conquer(int, int), public.build_at(int, int, text), public.set_avatar(text), public.get_messages(bigint), public.send_message(text), public.delete_message(bigint), public.create_group(text), public.join_group(text), public.leave_group(),
  public.group_overview(), public.claim_season_rewards(), public.delete_account()
to authenticated;
