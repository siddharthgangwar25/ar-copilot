-- Local-only fixtures. Account access requires a code from the development inbox.
do $seed$
begin

insert into auth.users (id, instance_id, aud, role, email, email_confirmed_at,
  raw_app_meta_data, raw_user_meta_data, created_at, updated_at, confirmation_token,
  recovery_token, email_change_token_new, email_change)
select id, '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated',
  email, now(), '{"provider":"email","providers":["email"]}'::jsonb, '{}'::jsonb,
  now(), now(), '', '', '', ''
from (values
  ('10000000-0000-4000-8000-000000000001'::uuid, 'lena@linden.example'),
  ('10000000-0000-4000-8000-000000000002'::uuid, 'sam@harbor.example')
) as demo(id, email)
on conflict (id) do nothing;

insert into auth.identities (user_id, provider_id, provider, identity_data, created_at, updated_at)
select id, id::text, 'email', jsonb_build_object('sub', id::text, 'email', email, 'email_verified', true), now(), now()
from auth.users where id in ('10000000-0000-4000-8000-000000000001', '10000000-0000-4000-8000-000000000002')
on conflict (provider_id, provider) do nothing;

insert into public.organizations (id, name, default_language) values
  ('20000000-0000-4000-8000-000000000001', 'Linden Studio', 'de'),
  ('20000000-0000-4000-8000-000000000002', 'Harbor Consulting', 'en')
on conflict (id) do nothing;

insert into public.organization_memberships (organization_id, user_id, role) values
  ('20000000-0000-4000-8000-000000000001', '10000000-0000-4000-8000-000000000001', 'owner'),
  ('20000000-0000-4000-8000-000000000002', '10000000-0000-4000-8000-000000000002', 'owner')
on conflict (organization_id, user_id) do nothing;

insert into public.customers (id, organization_id, company_name) values
  ('30000000-0000-4000-8000-000000000001', '20000000-0000-4000-8000-000000000001', 'Elm Works'),
  ('30000000-0000-4000-8000-000000000002', '20000000-0000-4000-8000-000000000002', 'Tern Design')
on conflict (id) do nothing;

insert into public.invoices (id, organization_id, customer_id, source, external_invoice_id,
  invoice_number, issue_date, due_date, currency, original_amount_minor, outstanding_amount_minor, payment_status) values
  ('40000000-0000-4000-8000-000000000001', '20000000-0000-4000-8000-000000000001', '30000000-0000-4000-8000-000000000001', 'demo', '001', 'LS-001', '2026-11-01', '2026-12-01', 'EUR', 15000, 15000, 'open'),
  ('40000000-0000-4000-8000-000000000002', '20000000-0000-4000-8000-000000000002', '30000000-0000-4000-8000-000000000002', 'demo', '001', 'HC-001', '2026-11-02', '2026-12-02', 'EUR', 22500, 22500, 'open')
on conflict (id) do nothing;

-- Give the original Milestone 1 synthetic balances an explicit snapshot date.
update public.invoices set last_verified_at = '2026-11-02 12:00:00+00', source_updated_at = '2026-11-02 12:00:00+00'
where id in ('40000000-0000-4000-8000-000000000001', '40000000-0000-4000-8000-000000000002')
  and source = 'demo' and version = 1 and last_verified_at is null;

end;
$seed$;
