-- Staff "Users" tab: each member's phone system, app version, last time
-- seen in the app, and whether the app is probably still installed.
--
-- public.staff_users(p_limit) now also returns:
--   platform      'ios', 'android' or null (unknown)
--   app_version   the app version last reported, or null
--   last_seen_at  the last time the app was opened, as far as we know:
--                 the latest of nata.member_devices.last_seen_at and the
--                 member's push token refresh (older app versions only
--                 refresh the token), or null
--   app_status    'active'      seen in the last 30 days
--                 'inactive'    seen, but not in the last 30 days
--                 'uninstalled' a push was refused after the last time
--                               seen and no phone can receive pushes:
--                               the app was most likely removed
--                 'unknown'     never reported anything
--
-- Everything else is unchanged: staff only ('nata:not_admin' for anyone
-- else), deleted accounts left out, newest first, at most 5000 rows.
--
-- Needs carrywise_app/supabase/migrations/20240232_device_presence.sql.
-- The return columns change, so the old function is dropped first.
-- Run AFTER 20240199_staff_users_phone.sql. Safe to re-run.

drop function if exists public.staff_users(int);

create function public.staff_users(p_limit int default 2000)
returns table (
  id                  uuid,
  first_name          text,
  last_name           text,
  country             text,
  verification_status text,
  created_at          timestamptz,
  phone               text,
  platform            text,
  app_version         text,
  last_seen_at        timestamptz,
  app_status          text
)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  perform nata.require_admin();
  return query
    with tokens as (
      select distinct on (t.user_id)
             t.user_id, t.platform, t.updated_at
        from nata.push_tokens t
       order by t.user_id, t.updated_at desc
    ),
    seen as (
      select p.id,
             coalesce(d.platform, tk.platform) as platform,
             d.app_version,
             nullif(greatest(coalesce(d.last_seen_at, '-infinity'),
                             coalesce(tk.updated_at, '-infinity')),
                    '-infinity'::timestamptz) as last_seen_at,
             d.push_rejected_at,
             tk.user_id is not null as has_token
        from nata.profiles p
        left join nata.member_devices d on d.user_id = p.id
        left join tokens tk on tk.user_id = p.id
    )
    select p.id,
           p.first_name::text,
           p.last_name::text,
           upper(btrim(p.country_of_residence::text)),
           coalesce(p.verification_status::text, 'unverified'),
           p.created_at,
           nullif(btrim(u.phone::text), ''),
           s.platform,
           s.app_version,
           s.last_seen_at,
           case
             when s.push_rejected_at is not null
                  and not s.has_token
                  and (s.last_seen_at is null or s.push_rejected_at > s.last_seen_at)
               then 'uninstalled'
             when s.last_seen_at >= now() - interval '30 days' then 'active'
             when s.last_seen_at is not null then 'inactive'
             else 'unknown'
           end
      from nata.profiles p
      join seen s on s.id = p.id
      left join auth.users u on u.id = p.id
     where p.deleted_at is null
     order by p.created_at desc
     limit least(greatest(coalesce(p_limit, 2000), 1), 5000);
end;
$$;

revoke all on function public.staff_users(int) from public, anon;
grant execute on function public.staff_users(int) to authenticated;
