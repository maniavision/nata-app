-- Staff "Unfinished sign-ups" tab: people who asked for a sign-up code but
-- never finished creating an account. The server-side, daily version of
-- carrywise_app/scripts/stuck_signups.dart.
--
--   * Every day at 02:50 UTC, before unfinished sign-ups are erased at 03:17
--     (carrywise_app 20240161), nata.run_unfinished_signups() keeps the
--     number, name and time of each, then asks the unfinished-signups
--     function for the sign-in codes Bird delivered in the last 3 days
--     (needs its BIRD_READ_KEY secret; without it only the first part works).
--   * Codes sent to a member's number are never kept: a number that ends like
--     a member's is left out too (they first picked the wrong country).
--   * Everything is erased after 30 days, or at the next check once the
--     person has an account.
--   * Reading 3 days at a time also keeps out people who deleted their
--     account: it still exists for 7 days after they ask.
--
-- public.staff_unfinished_signups() returns { checked_at, error, people }.
-- Staff only (nata.require_admin).
--
-- Run AFTER 20240204_staff_route_alerts.sql and after deploying
-- unfinished-signups. Safe to re-run.
-- To stop it: select cron.unschedule('unfinished-signups');

create table if not exists nata.signup_codes (
  phone      text not null,  -- digits only, like auth.users
  sent_at    timestamptz not null,
  delivered  boolean not null,  -- by Bird; false: from Nata's own records
  name       text,
  primary key (phone, sent_at)
);
alter table nata.signup_codes enable row level security;
revoke all on nata.signup_codes from public, anon, authenticated;

-- The last check of Bird's list: one row.
create table if not exists nata.signup_codes_check (
  only_row    boolean primary key default true check (only_row),
  checked_at  timestamptz not null,
  error       text
);
alter table nata.signup_codes_check enable row level security;
revoke all on nata.signup_codes_check from public, anon, authenticated;

-- Is this the number of someone with an account?
create or replace function nata.is_member_phone(p_phone text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from auth.users u
     where u.phone_confirmed_at is not null
       and coalesce(u.phone, '') <> ''
       and right(regexp_replace(u.phone, '\D', '', 'g'), 8) = right(p_phone, 8));
$$;
revoke all on function nata.is_member_phone(text) from public, anon, authenticated;

-- Called by the unfinished-signups function: the codes Bird delivered
-- ([{ phone, sent_at }]), or why they couldn't be read.
create or replace function nata.save_signup_codes(p_codes jsonb, p_error text default null)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into nata.signup_codes (phone, sent_at, delivered)
  select distinct c.phone, c.sent_at, true
    from (select regexp_replace(x ->> 'phone', '\D', '', 'g') as phone,
                 (x ->> 'sent_at')::timestamptz as sent_at
            from jsonb_array_elements(coalesce(p_codes, '[]'::jsonb)) x) c
   where c.phone <> ''
     and c.sent_at > now() - interval '30 days'
     and not nata.is_member_phone(c.phone)
  on conflict (phone, sent_at) do update set delivered = true;

  insert into nata.signup_codes_check (checked_at, error)
  values (now(), p_error)
  on conflict (only_row) do update
     set checked_at = excluded.checked_at, error = excluded.error;
end;
$$;
revoke all on function nata.save_signup_codes(jsonb, text) from public, anon, authenticated;
grant execute on function nata.save_signup_codes(jsonb, text) to service_role;

create or replace function nata.run_unfinished_signups(p_days int default 3)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  secret text;
  anon   text;
begin
  delete from nata.signup_codes c
   where c.sent_at < now() - interval '30 days' or nata.is_member_phone(c.phone);

  -- The sign-ups about to be erased, with their names.
  insert into nata.signup_codes (phone, sent_at, delivered, name)
  select regexp_replace(u.phone, '\D', '', 'g'), u.confirmation_sent_at, false,
         nullif(btrim(concat_ws(' ', u.raw_user_meta_data ->> 'first_name',
                                     u.raw_user_meta_data ->> 'last_name')), '')
    from auth.users u
   where u.phone_confirmed_at is null
     and coalesce(u.phone, '') <> ''
     and u.confirmation_sent_at > now() - interval '30 days'
     and not nata.is_member_phone(regexp_replace(u.phone, '\D', '', 'g'))
  on conflict (phone, sent_at) do nothing;

  select decrypted_secret into secret
    from vault.decrypted_secrets where name = 'payment_jobs_secret';
  select decrypted_secret into anon
    from vault.decrypted_secrets where name = 'payment_jobs_anon_key';
  if secret is null or anon is null then
    return;
  end if;
  perform net.http_post(
    url := 'https://xnzredskhxfgywggetzw.supabase.co/functions/v1/unfinished-signups',
    headers := jsonb_build_object(
      'Content-Type', 'application/json',
      'Authorization', 'Bearer ' || anon,
      'x-job-secret', secret),
    body := jsonb_build_object('days', least(greatest(coalesce(p_days, 3), 1), 30)),
    timeout_milliseconds := 60000
  );
end;
$$;
revoke all on function nata.run_unfinished_signups(int) from public, anon, authenticated;

create or replace function public.staff_unfinished_signups()
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  perform nata.require_admin();

  return jsonb_build_object(
    'checked_at', (select k.checked_at from nata.signup_codes_check k),
    'error', (select k.error from nata.signup_codes_check k),
    'people', coalesce((
      select jsonb_agg(jsonb_build_object(
               'phone', p.phone, 'name', p.name,
               'codes', p.codes, 'last_at', p.last_at) order by p.last_at desc, p.phone)
        from (select c.phone,
                     (array_agg(c.name order by c.sent_at desc) filter (where c.name is not null))[1] as name,
                     count(*) filter (where c.delivered) as codes,
                     max(c.sent_at) as last_at
                from nata.signup_codes c
               where c.sent_at > now() - interval '30 days'
               group by c.phone) p
       -- Less than 15 minutes ago: maybe still typing the code.
       where p.last_at < now() - interval '15 minutes'
         and not nata.is_member_phone(p.phone)), '[]'::jsonb));
end;
$$;
revoke all on function public.staff_unfinished_signups() from public, anon;
grant execute on function public.staff_unfinished_signups() to authenticated;

select cron.unschedule('unfinished-signups')
 where exists (select 1 from cron.job where jobname = 'unfinished-signups');
select cron.schedule(
  'unfinished-signups', '50 2 * * *',
  $job$ select nata.run_unfinished_signups(); $job$
);
