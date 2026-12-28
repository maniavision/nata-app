-- Staff "Users" tab: what one member has done, shown when staff open them.
--
-- public.staff_user_activity(p_user) returns one JSON object:
--   trip_count, parcel_count, trip_alert_count, parcel_alert_count
--   trips          trips they posted, with how many requests each got and
--                  how many parcels it carried (paid, handed off, delivered)
--   parcels        parcels they posted or asked travelers to carry. One
--                  parcel sent to several travelers (same group_id) counts
--                  once: the request that got furthest is shown, with how
--                  many travelers were asked
--   trip_alerts    routes where they want to hear about new trips
--                  (nata.route_alerts)
--   parcel_alerts  routes where they want to hear about new parcels
--                  (nata.parcel_alerts)
-- Lists are newest first, 200 rows at most each; the counts are complete.
--
-- Left out on purpose: the recipient's name and phone, booking references,
-- tickets, photos and receipts. Staff only (nata.require_admin). Read only.
-- Run AFTER 20240201_staff_users_heard_about.sql. Safe to re-run.

create or replace function public.staff_user_activity(p_user uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  max_rows constant int := 200;
  result jsonb;
begin
  perform nata.require_admin();

  with place as (
    select c.id, jsonb_build_object('city', c.name, 'country', btrim(c.country_code::text)) as j
      from nata.cities c
  ),
  trips as (
    select t.*, row_number() over (order by t.created_at desc, t.id) as n
      from nata.trips t
     where t.traveler_id = p_user
  ),
  sent as (
    select r.*,
           count(*) filter (where r.trip_id is not null)
             over (partition by coalesce(r.group_id, r.id)) as asked,
           min(r.created_at) over (partition by coalesce(r.group_id, r.id)) as first_at,
           row_number() over (
             partition by coalesce(r.group_id, r.id)
             order by array_position(array['delivered', 'handed_off', 'paid', 'accepted', 'pending',
                                           'open', 'declined', 'expired', 'closed', 'cancelled'], r.status::text),
                      r.created_at desc, r.id) as best
      from nata.delivery_requests r
     where r.sender_id = p_user
  ),
  parcels as (
    select s.*, row_number() over (order by s.first_at desc, s.id) as n
      from sent s
     where s.best = 1
  )
  select jsonb_build_object(
    'trip_count', (select count(*) from trips),
    'parcel_count', (select count(*) from parcels),
    'trip_alert_count', (select count(*) from nata.route_alerts a where a.user_id = p_user),
    'parcel_alert_count', (select count(*) from nata.parcel_alerts a where a.user_id = p_user),
    'trips', coalesce((
      select jsonb_agg(jsonb_build_object(
               'id', t.id,
               'from', (select p.j from place p where p.id = t.departure_city_id),
               'to', (select p.j from place p where p.id = t.arrival_city_id),
               'departure_date', t.departure_date,
               'arrival_date', t.arrival_date,
               'status', case when t.status = 'live' and t.departure_date < current_date
                              then 'past' else t.status::text end,
               'max_weight_kg', t.max_weight_kg,
               'price_per_kg', t.price_per_kg,
               'currency', btrim(t.currency::text),
               'airline', t.airline,
               'categories', coalesce(to_jsonb(t.accepted_categories), '[]'::jsonb),
               'created_at', t.created_at,
               'requests', (select count(*) from nata.delivery_requests r where r.trip_id = t.id),
               'carried', (select count(*) from nata.delivery_requests r
                            where r.trip_id = t.id
                              and r.status in ('paid', 'handed_off', 'delivered'))
             ) order by t.n)
        from trips t where t.n <= max_rows), '[]'::jsonb),
    'parcels', coalesce((
      select jsonb_agg(jsonb_build_object(
               'id', r.id,
               'name', r.item_name,
               'description', r.item_description,
               'category', r.item_category,
               'size', r.item_size_class,
               'weight_kg', r.item_weight_kg,
               'items', coalesce((select jsonb_agg(i.name order by i.position)
                                    from nata.request_items i where i.request_id = r.id), '[]'::jsonb),
               'from', case when tr.id is not null
                            then (select jsonb_build_array(p.j) from place p where p.id = tr.departure_city_id)
                            else (select jsonb_agg(p.j order by f.ord)
                                    from unnest(r.parcel_from_city_ids) with ordinality f (city, ord)
                                    join place p on p.id = f.city) end,
               'to', (select p.j from place p where p.id = coalesce(tr.arrival_city_id, r.parcel_to_city_id)),
               'departure_date', tr.departure_date,
               'needed_by', r.parcel_needed_by,
               'status', r.status,
               'asked', r.asked,
               'traveler', case when tr.id is not null then
                 (select nullif(btrim(concat_ws(' ', pr.first_name, pr.last_name)), '')
                    from nata.profiles pr where pr.id = tr.traveler_id) end,
               'traveler_price', r.traveler_price,
               'fee', r.platform_fee,
               'currency', btrim(r.currency::text),
               'declared_value', r.declared_value,
               'declared_currency', btrim(r.declared_currency::text),
               'created_at', r.first_at,
               'paid_at', r.paid_at,
               'picked_up_at', r.picked_up_at,
               'delivered_at', r.delivered_at,
               'cancelled_at', r.cancelled_at
             ) order by r.n)
        from parcels r
        left join nata.trips tr on tr.id = r.trip_id
       where r.n <= max_rows), '[]'::jsonb),
    'trip_alerts', coalesce((
      select jsonb_agg(jsonb_build_object(
               'id', a.id, 'from', f.j, 'to', d.j,
               'min_weight_kg', a.min_weight_kg,
               'max_alerts', a.max_alerts,
               'alerts_sent', a.alerts_sent,
               'created_at', a.created_at) order by a.created_at desc)
        from (select * from nata.route_alerts x where x.user_id = p_user
               order by x.created_at desc limit max_rows) a
        join place f on f.id = a.from_city_id
        join place d on d.id = a.to_city_id), '[]'::jsonb),
    'parcel_alerts', coalesce((
      select jsonb_agg(jsonb_build_object(
               'id', a.id, 'from', f.j, 'to', d.j,
               'max_weight_kg', a.max_weight_kg,
               'created_at', a.created_at) order by a.created_at desc)
        from (select * from nata.parcel_alerts x where x.user_id = p_user
               order by x.created_at desc limit max_rows) a
        join place f on f.id = a.from_city_id
        join place d on d.id = a.to_city_id), '[]'::jsonb)
  ) into result;

  return result;
end;
$$;

revoke all on function public.staff_user_activity(uuid) from public, anon;
grant execute on function public.staff_user_activity(uuid) to authenticated;
