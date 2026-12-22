-- Popravka 5: nema kupovine parcela, parcela dolazi besplatno uz novu građevinu.
-- Pokreni JEDNOM u Supabase SQL Editoru. Ne briše ništa.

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

grant execute on function public.build_at(int, int, text) to authenticated;
