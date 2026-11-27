begin;
select plan(18);

select ok(bool_and(c.relrowsecurity), 'RLS enabled on all tenant tables')
from pg_class c where c.oid in ('public.organizations'::regclass, 'public.organization_memberships'::regclass,
  'public.customers'::regclass, 'public.invoices'::regclass, 'public.audit_events'::regclass);

select ok(bool_and(not has_table_privilege('anon', tbl, 'SELECT')), 'Anonymous users have no tenant reads')
from unnest(array['public.organizations','public.organization_memberships','public.customers','public.invoices','public.audit_events']) as tbl;
select ok(not has_function_privilege('anon', 'public.create_first_organization(text)', 'execute'), 'Only signed-in users can bootstrap a workspace');
select ok(bool_and(not has_table_privilege('authenticated', tbl, 'INSERT,UPDATE,DELETE,TRUNCATE')), 'API clients have no direct tenant writes')
from unnest(array['public.organizations','public.organization_memberships','public.customers','public.invoices','public.audit_events']) as tbl;

select throws_ok($$update public.invoices set customer_id='30000000-0000-4000-8000-000000000002'
  where id='40000000-0000-4000-8000-000000000001'$$, '23503', null, 'Database rejects references to customers in another organization');

insert into auth.users(id) values ('10000000-0000-4000-8000-000000000003');
set local role authenticated;
select set_config('request.jwt.claim.sub', '10000000-0000-4000-8000-000000000001', true);

select results_eq('select name from public.organizations', array['Linden Studio'], 'Linden user sees Linden');
select results_eq('select company_name from public.customers', array['Elm Works'], 'Linden customer is isolated');
select results_eq('select invoice_number from public.invoices', array['LS-001'], 'Linden invoice is isolated');
select is((select count(*) from public.organization_memberships), 1::bigint, 'Only own memberships are visible');
select is_empty($$select * from public.invoices where id='40000000-0000-4000-8000-000000000002'$$, 'Foreign invoice ID returns no rows');

select set_config('request.jwt.claim.sub', '10000000-0000-4000-8000-000000000002', true);
select results_eq('select name from public.organizations', array['Harbor Consulting'], 'Harbor user sees Harbor');
select results_eq('select company_name from public.customers', array['Tern Design'], 'Harbor customer is isolated');
select results_eq('select invoice_number from public.invoices', array['HC-001'], 'Harbor invoice is isolated');

select set_config('request.jwt.claim.sub', '10000000-0000-4000-8000-000000000003', true);
select is_empty('select * from public.organizations', 'An unassigned user starts with no access');
select throws_ok($$select public.create_first_organization('   ')$$, '22023', null, 'Empty organization names are rejected');
select public.create_first_organization('Test workspace');
select public.create_first_organization('Retried request');
select results_eq('select name from public.organizations', array['Test workspace'], 'Retry reuses the first organization');
select results_eq('select role from public.organization_memberships', array['owner'], 'Creator has one owner membership');
select results_eq('select event_type from public.audit_events', array['organization.created'], 'Creation is audited once');

select * from finish();
rollback;
