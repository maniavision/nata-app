-- Staff "Users" tab: add each member's phone number.
--
-- public.staff_users(p_limit) now also returns `phone`, the number the member
-- signed in with (auth.users.phone, digits only, no leading '+'), or null.
-- Everything else is unchanged: staff only ('nata:not_admin' for anyone
-- else), deleted accounts left out, newest first, at most 5000 rows.
--
-- The return columns change, so the old function is dropped first.
-- Run AFTER 20240198_staff_users.sql. Safe to re-run.

drop function if exists public.staff_users(int);

create function public.staff_users(p_limit int default 2000)
returns table (
  id                  uuid,
  first_name          text,
  last_name           text,
  country             text,
  verification_status text,
  created_at          timestamptz,
  phone               text
)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  perform nata.require_admin();
  return query
    select p.id,
           p.first_name::text,
           p.last_name::text,
           upper(btrim(p.country_of_residence::text)),
           coalesce(p.verification_status::text, 'unverified'),
           p.created_at,
           nullif(btrim(u.phone::text), '')
      from nata.profiles p
      left join auth.users u on u.id = p.id
     where p.deleted_at is null
     order by p.created_at desc
     limit least(greatest(coalesce(p_limit, 2000), 1), 5000);
end;
$$;

revoke all on function public.staff_users(int) from public, anon;
grant execute on function public.staff_users(int) to authenticated;
