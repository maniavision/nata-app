-- Staff "Users" tab: how each member heard about Nata.
--
-- public.staff_users(p_limit) now also returns the sign-up answer from
-- nata.profiles (carrywise_app 20240232_heard_about.sql):
--   heard_about        'friend', 'whatsapp', 'facebook', 'instagram',
--                      'tiktok', 'app_store', 'google', 'other', or null
--   heard_about_other  their own words when they picked 'other', or null
--   heard_about_at     when they answered or skipped (null: never asked)
--
-- Everything else is unchanged (see 20240200_staff_users_devices.sql).
-- The return columns change, so the old function is dropped first.
-- Run AFTER 20240200_staff_users_devices.sql. Safe to re-run.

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
  app_status          text,
  heard_about         text,
  heard_about_other   text,
  heard_about_at      timestamptz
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
           end,
           p.heard_about::text,
           p.heard_about_other::text,
           p.heard_about_at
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
