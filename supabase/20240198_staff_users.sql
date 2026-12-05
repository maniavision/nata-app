-- Staff "Users" tab on the website (nata-website /dashboard/users).
--
-- public.staff_users(p_limit) lists members, newest first: first name, last
-- name, country of residence, verification status and when they joined.
-- Deleted accounts (profiles.deleted_at set) are left out. At most 5000 rows.
--
-- Only staff (nata.admins) can call it: anyone else gets 'nata:not_admin'.
-- It returns no contact details (email, phone) and no ID documents.
--
-- Run AFTER 20240197_dashboards_flat_model.sql. Safe to re-run.

create or replace function public.staff_users(p_limit int default 2000)
returns table (
  id                  uuid,
  first_name          text,
  last_name           text,
  country             text,
  verification_status text,
  created_at          timestamptz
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
           p.created_at
      from nata.profiles p
     where p.deleted_at is null
     order by p.created_at desc
     limit least(greatest(coalesce(p_limit, 2000), 1), 5000);
end;
$$;

revoke all on function public.staff_users(int) from public, anon;
grant execute on function public.staff_users(int) to authenticated;
