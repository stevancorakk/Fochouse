-- Popravka 4: jeftinije parcele (20 + 10·k cigli i k/2 stakla).
-- Pokreni JEDNOM u Supabase SQL Editoru. Ne briše ništa.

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

grant execute on function public.buy_parcel(int, int) to authenticated;
