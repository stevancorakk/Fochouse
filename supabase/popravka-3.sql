-- Popravka 3: građevine proizvode po minutu, Beogradske građevine i osvajanje parcela.
-- Pokreni JEDNOM u Supabase SQL Editoru. Ne briše ništa: nalozi, materijali, kuće i grupe ostaju.

create table if not exists public.conquests (
  id bigint generated always as identity primary key,
  group_id uuid not null references public.groups on delete cascade,
  attacker_id uuid references public.profiles on delete set null,
  victim_id uuid references public.profiles on delete set null,
  building text,
  created_at timestamptz not null default now()
);
create index if not exists conquests_group on public.conquests (group_id, created_at desc);

alter table public.conquests enable row level security;

create or replace function public.estate_points(p_user uuid) returns int
language sql stable security definer set search_path = public as $$
  select coalesce((select sum(case
      when building in ('pobednik','golubac','hram','avala') then 5
      when building in ('pool','tennis') then 2
      when building in ('gardos','immo','blok45','hotel','genex') then 3 else 0 end) from public.parcels where owner_id = p_user), 0)::int
    + coalesce((select cardinality(decor) + jsonb_array_length(trophies) from public.profiles where id = p_user), 0)
$$;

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
      from public.parcels pa join public.profiles p on p.id = pa.owner_id where p.group_id = g.id), '[]'),
    'events', coalesce((select jsonb_agg(x.e order by x.at desc) from (
        select jsonb_build_object('attacker', coalesce(a.username, '?'), 'victim', coalesce(v.username, '?'),
                                  'building', c.building, 'at', c.created_at) e, c.created_at at
        from public.conquests c left join public.profiles a on a.id = c.attacker_id left join public.profiles v on v.id = c.victim_id
        where c.group_id = g.id order by c.created_at desc limit 10) x), '[]'));
end $$;

revoke execute on function public.session_reward(int, boolean, boolean, int, uuid) from public, anon, authenticated;
revoke execute on function public.estate_points(uuid) from public, anon, authenticated;
revoke execute on function public.is_protected(uuid) from public, anon, authenticated;
revoke execute on function public.conquer(int, int) from public, anon;
grant execute on function public.build(uuid, text), public.conquer(int, int), public.group_overview() to authenticated;
