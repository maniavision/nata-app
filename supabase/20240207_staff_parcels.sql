-- Staff "Parcels" tab: every parcel members posted or asked travelers to
-- carry, and who sent it.
--
-- public.staff_parcels(p_limit) returns one JSON object:
--   total    how many parcels there are in all
--   parcels  newest first, p_limit at most (5000 at most):
--     id, name, description, items, status, needed_by, created_at
--                 one parcel sent to several travelers (same group_id)
--                 counts once: the request that got furthest is shown, the
--                 same one (same id) as in public.staff_user_activity
--     posted      true: posted for any traveler to pick up;
--                 false: sent straight to a traveler's trip
--     from, to, departure_date   the trip's, or the posted parcel's own
--                 route (from is a list: several cities are possible)
--     sender      id, first_name, last_name, phone, country,
--                 verification_status, created_at (when they joined),
--                 deleted (they asked to delete their account)
--
-- Left out on purpose: the recipient's name and phone, photos and receipts.
-- Staff only (nata.require_admin). Read only.
-- Run AFTER 20240206_staff_trips.sql. Safe to re-run.

create or replace function public.staff_parcels(p_limit int default 5000)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  result jsonb;
begin
  perform nata.require_admin();

  with place as (
    select c.id, jsonb_build_object('city', c.name, 'country', btrim(c.country_code::text)) as j
      from nata.cities c
  ),
  sent as (
    select r.*,
           bool_or(r.trip_id is null) over (partition by r.sender_id, coalesce(r.group_id, r.id)) as posted,
           min(r.created_at) over (partition by r.sender_id, coalesce(r.group_id, r.id)) as first_at,
           row_number() over (
             partition by r.sender_id, coalesce(r.group_id, r.id)
             order by array_position(array['delivered', 'handed_off', 'paid', 'accepted', 'pending',
                                           'open', 'declined', 'expired', 'closed', 'cancelled'], r.status::text),
                      r.created_at desc, r.id) as best
      from nata.delivery_requests r
  ),
  parcels as (
    select s.*, row_number() over (order by s.first_at desc, s.id) as n
      from sent s
     where s.best = 1
  )
  select jsonb_build_object(
    'total', (select count(*) from parcels),
    'parcels', coalesce((
      select jsonb_agg(jsonb_build_object(
               'id', r.id,
               'name', r.item_name,
               'description', r.item_description,
               'items', coalesce((select jsonb_agg(i.name order by i.position)
                                    from nata.request_items i where i.request_id = r.id), '[]'::jsonb),
               'status', r.status,
               'posted', r.posted,
               'from', case when tr.id is not null
                            then (select jsonb_build_array(p.j) from place p where p.id = tr.departure_city_id)
                            else (select jsonb_agg(p.j order by f.ord)
                                    from unnest(r.parcel_from_city_ids) with ordinality f (city, ord)
                                    join place p on p.id = f.city) end,
               'to', (select p.j from place p where p.id = coalesce(tr.arrival_city_id, r.parcel_to_city_id)),
               'departure_date', tr.departure_date,
               'needed_by', r.parcel_needed_by,
               'created_at', r.first_at,
               'sender', jsonb_build_object(
                 'id', r.sender_id,
                 'first_name', m.first_name,
                 'last_name', m.last_name,
                 'phone', nullif(btrim(u.phone::text), ''),
                 'country', upper(btrim(m.country_of_residence::text)),
                 'verification_status', coalesce(m.verification_status::text, 'unverified'),
                 'created_at', m.created_at,
                 'deleted', m.deleted_at is not null)
             ) order by r.n)
        from parcels r
        left join nata.trips tr on tr.id = r.trip_id
        left join nata.profiles m on m.id = r.sender_id
        left join auth.users u on u.id = r.sender_id
       where r.n <= least(greatest(coalesce(p_limit, 5000), 1), 5000)), '[]'::jsonb)
  ) into result;

  return result;
end;
$$;

revoke all on function public.staff_parcels(int) from public, anon;
grant execute on function public.staff_parcels(int) to authenticated;
