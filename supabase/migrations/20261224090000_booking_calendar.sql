-- Calendrier de réservation : deux fonctions et un index ajoutés, aucune colonne ni donnée modifiée.
-- L'ancien parcours (public_available_slots, admin_set_availability) reste inchangé.

-- Sans cet index, la lecture des jours relit tout l'historique des plages pour chaque horaire possible.
create index if not exists availability_windows_period_idx on public.availability_windows using gist (tstzrange(start_at, end_at, '[)'));

-- 1. Jours où il reste au moins un horaire à venir assez long pour la séance.
--    N'expose que des dates : ni rendez-vous, ni plages, ni notes internes.
create or replace function public.public_available_days(p_service_slug text, p_from date, p_to date)
returns table(day date) language plpgsql stable security definer set search_path = public, pg_temp as $$
declare first_day date := greatest(p_from, (now() at time zone 'Europe/Paris')::date);
begin
  if p_from is null or p_to is null or p_to - p_from > 190 then raise exception 'invalid_range'; end if;
  return query
    select first_day + n from generate_series(0, p_to - first_day) n
    where exists (select 1 from public.public_available_slots(p_service_slug, first_day + n) s where s.start_at > now())
    order by 1;
end; $$;

-- 2. Remplace les heures ouvertes des jours donnés ; une liste vide ferme les jours.
--    Une seule transaction : tout est enregistré, ou rien.
create or replace function public.admin_replace_days(p_days date[], p_ranges jsonb)
returns void language plpgsql security definer set search_path = public, pg_temp as $$
declare item jsonb; starts time[] := '{}'; ends time[] := '{}'; current_day date; day_start timestamptz; day_end timestamptz;
begin
  if not public.admin_booking() then raise exception 'forbidden'; end if;
  if coalesce(cardinality(p_days), 0) = 0 or cardinality(p_days) > 9 or array_position(p_days, null) is not null
     or jsonb_typeof(p_ranges) is distinct from 'array' then raise exception 'invalid_range'; end if;
  if jsonb_array_length(p_ranges) > 2 then raise exception 'invalid_range'; end if;
  for item in select value from jsonb_array_elements(p_ranges) order by value->>'start' loop
    if coalesce(item->>'start', '') !~ '^([01][0-9]|2[0-3]):(00|30)$' or coalesce(item->>'end', '') !~ '^([01][0-9]|2[0-3]):(00|30)$' then
      raise exception 'invalid_range';
    end if;
    starts := starts || (item->>'start')::time; ends := ends || (item->>'end')::time;
    if ends[cardinality(ends)] <= starts[cardinality(starts)]
       or (cardinality(starts) > 1 and starts[cardinality(starts)] < ends[cardinality(ends) - 1]) then raise exception 'invalid_range'; end if;
  end loop;
  if exists (select 1 from unnest(p_days) d where d < (now() at time zone 'Europe/Paris')::date) then raise exception 'past_day'; end if;

  -- Deux enregistrements simultanés du même jour s'attendent au lieu de se cumuler.
  lock table public.availability_windows in share row exclusive mode;
  for current_day in select distinct d from unnest(p_days) d order by d loop
    day_start := current_day::timestamp at time zone 'Europe/Paris';
    day_end := (current_day + 1)::timestamp at time zone 'Europe/Paris';
    if exists (select 1 from public.availability_windows w where w.start_at < day_end and w.end_at > day_start
               and (w.start_at < day_start or w.end_at > day_end)) then
      raise exception 'window_spans_days:%', current_day;
    end if;
    if exists (select 1 from public.appointments a where a.status = 'confirmed' and a.end_at > now()
               and a.start_at >= day_start and a.start_at < day_end
               and not exists (select 1 from unnest(starts, ends) r(s, e)
                 where (current_day + r.s) at time zone 'Europe/Paris' <= a.start_at and (current_day + r.e) at time zone 'Europe/Paris' >= a.end_at)) then
      raise exception 'booking_conflict:%', current_day;
    end if;
    delete from public.availability_windows w where w.start_at >= day_start and w.end_at <= day_end;
    insert into public.availability_windows(start_at, end_at, kind)
      select (current_day + r.s) at time zone 'Europe/Paris', (current_day + r.e) at time zone 'Europe/Paris', 'open' from unnest(starts, ends) r(s, e);
  end loop;
end; $$;

revoke execute on function public.public_available_days(text, date, date) from public, anon, authenticated;
revoke execute on function public.admin_replace_days(date[], jsonb) from public, anon, authenticated;
grant execute on function public.public_available_days(text, date, date) to anon, authenticated;
grant execute on function public.admin_replace_days(date[], jsonb) to authenticated;
