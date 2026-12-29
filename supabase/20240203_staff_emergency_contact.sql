-- Staff "Users" tab: a member's emergency contact, shown when staff ask for it.
--
-- public.staff_user_emergency_contact(p_user) returns one JSON object
-- (full_name, phone, relationship, updated_at), or null if the member hasn't
-- saved one (nata.emergency_contacts, at most one per member).
--
-- Kept apart from staff_user_activity on purpose: members are told that only
-- support uses this contact, when they can't be reached, so it is only sent
-- when staff press the button. Staff only (nata.require_admin). Read only.
-- Run AFTER 20240202_staff_user_activity.sql. Safe to re-run.

create or replace function public.staff_user_emergency_contact(p_user uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  perform nata.require_admin();

  return (
    select jsonb_build_object(
             'full_name', c.full_name,
             'phone', c.phone,
             'relationship', c.relationship,
             'updated_at', c.updated_at)
      from nata.emergency_contacts c
     where c.user_id = p_user);
end;
$$;

revoke all on function public.staff_user_emergency_contact(uuid) from public, anon;
grant execute on function public.staff_user_emergency_contact(uuid) to authenticated;
