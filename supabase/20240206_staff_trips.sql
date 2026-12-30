-- Staff "Trips" tab: every trip members posted, and who posted it.
--
-- public.staff_trips(p_limit) returns one JSON object:
--   total   how many trips there are in all
--   trips   latest departure first, p_limit at most (5000 at most):
--     id, from, to, departure_date, arrival_date, created_at
--     status      as in public.staff_user_activity: a live trip whose
--                 departure date has gone by is 'past'
--     requests    how many requests the trip got
--     traveler    id, first_name, last_name, phone, country,
--                 verification_status, created_at (when they joined),
--                 deleted (they asked to delete their account)
--
-- Staff only (nata.require_admin). Read only.
-- Run AFTER 20240205_unfinished_signups.sql. Safe to re-run.

create or replace function public.staff_trips(p_limit int default 5000)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  perform nata.require_admin();

  return jsonb_build_object(
    'total', (select count(*) from nata.trips),
    'trips', (
      select coalesce(jsonb_agg(jsonb_build_object(
               'id', t.id,
               'from', case when f.id is not null then
                 jsonb_build_object('city', f.name, 'country', btrim(f.country_code::text)) end,
               'to', case when d.id is not null then
                 jsonb_build_object('city', d.name, 'country', btrim(d.country_code::text)) end,
               'departure_date', t.departure_date,
               'arrival_date', t.arrival_date,
               'status', case when t.status = 'live' and t.departure_date < current_date
                              then 'past' else t.status::text end,
               'created_at', t.created_at,
               'requests', (select count(*) from nata.delivery_requests r where r.trip_id = t.id),
               'traveler', jsonb_build_object(
                 'id', t.traveler_id,
                 'first_name', p.first_name,
                 'last_name', p.last_name,
                 'phone', nullif(btrim(u.phone::text), ''),
                 'country', upper(btrim(p.country_of_residence::text)),
                 'verification_status', coalesce(p.verification_status::text, 'unverified'),
                 'created_at', p.created_at,
                 'deleted', p.deleted_at is not null)
             ) order by t.departure_date desc, t.created_at desc, t.id), '[]'::jsonb)
        from (select * from nata.trips x
               order by x.departure_date desc, x.created_at desc, x.id
               limit least(greatest(coalesce(p_limit, 5000), 1), 5000)) t
        left join nata.cities f on f.id = t.departure_city_id
        left join nata.cities d on d.id = t.arrival_city_id
        left join nata.profiles p on p.id = t.traveler_id
        left join auth.users u on u.id = t.traveler_id));
end;
$$;

revoke all on function public.staff_trips(int) from public, anon;
grant execute on function public.staff_trips(int) to authenticated;
