-- Staff "Route alerts" tab: every route, and who saved an alert on each.
--
-- 1. public.top_route_alerts(p_limit) can now return up to 1000 routes (it
--    stopped at 50), so the page can show them all. Nothing else changes.
--
-- 2. Who saved a route, shown when staff click it.
-- public.staff_route_alert_members(from city, from country, to city, to
-- country) takes a route as public.top_route_alerts names it (a city name is
-- unique within its country) and returns a JSON list, newest alert first:
--   id, first_name, last_name, phone, country, verification_status
--   deleted        the member asked to delete their account (their alert
--                  still counts in top_route_alerts)
--   created_at     when they saved the alert
--   min_weight_kg, max_alerts, alerts_sent   the alert's own settings
--
-- Staff only (nata.require_admin). Read only.
-- Run AFTER 20240203_staff_emergency_contact.sql. Safe to re-run.

create or replace function public.top_route_alerts(p_limit int default 10)
returns table (
  from_city     text,
  from_country  char(2),
  to_city       text,
  to_country    char(2),
  members       bigint,
  live_trips    bigint,
  first_saved   timestamptz
)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  perform nata.require_admin();
  return query
    select fc.name, fc.country_code, tc.name, tc.country_code,
           count(*) as members,
           (select count(*) from nata.trips t
             where t.departure_city_id = a.from_city_id
               and t.arrival_city_id = a.to_city_id
               and t.status = 'live'
               and t.departure_date >= current_date) as live_trips,
           min(a.created_at) as first_saved
      from nata.route_alerts a
      join nata.cities fc on fc.id = a.from_city_id
      join nata.cities tc on tc.id = a.to_city_id
     group by a.from_city_id, a.to_city_id, fc.name, fc.country_code, tc.name, tc.country_code
     order by members desc, first_saved asc
     limit least(greatest(coalesce(p_limit, 10), 1), 1000);
end;
$$;

revoke all on function public.top_route_alerts(int) from public, anon;
grant execute on function public.top_route_alerts(int) to authenticated;


create or replace function public.staff_route_alert_members(
  p_from_city text, p_from_country text, p_to_city text, p_to_country text)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  perform nata.require_admin();

  return (
    select coalesce(jsonb_agg(jsonb_build_object(
             'id', a.user_id,
             'first_name', p.first_name,
             'last_name', p.last_name,
             'phone', nullif(btrim(u.phone::text), ''),
             'country', upper(btrim(p.country_of_residence::text)),
             'verification_status', coalesce(p.verification_status::text, 'unverified'),
             'deleted', p.deleted_at is not null,
             'created_at', a.created_at,
             'min_weight_kg', a.min_weight_kg,
             'max_alerts', a.max_alerts,
             'alerts_sent', a.alerts_sent
           ) order by a.created_at desc, a.id), '[]'::jsonb)
      from nata.route_alerts a
      join nata.cities f on f.id = a.from_city_id
      join nata.cities d on d.id = a.to_city_id
      left join nata.profiles p on p.id = a.user_id
      left join auth.users u on u.id = a.user_id
     where f.name = p_from_city and btrim(f.country_code::text) = btrim(p_from_country)
       and d.name = p_to_city and btrim(d.country_code::text) = btrim(p_to_country));
end;
$$;

revoke all on function public.staff_route_alert_members(text, text, text, text) from public, anon;
grant execute on function public.staff_route_alert_members(text, text, text, text) to authenticated;
