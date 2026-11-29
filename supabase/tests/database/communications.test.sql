begin;
select plan(33);
create function pg_temp.key(n integer) returns uuid language sql immutable as $$
 select ('90000000-0000-4000-8000-'||lpad(n::text,12,'0'))::uuid;
$$;
insert into auth.users(id) values(pg_temp.key(1));
insert into public.organizations(id,name) values(pg_temp.key(2),'Communication tests');
insert into public.organization_memberships(organization_id,user_id,role) values(pg_temp.key(2),pg_temp.key(1),'member');
insert into public.customers(id,organization_id,company_name,primary_contact_email) values(pg_temp.key(3),pg_temp.key(2),'Elm','ap@elm.example');
insert into public.invoices(id,organization_id,customer_id,source,external_invoice_id,invoice_number,issue_date,due_date,currency,original_amount_minor,outstanding_amount_minor,payment_status,last_verified_at)
  values(pg_temp.key(4),pg_temp.key(2),pg_temp.key(3),'demo','a','AC-100',current_date-20,current_date-10,'EUR',12500,12500,'open',now());
create function pg_temp.rev() returns text language sql as $$select version::text from public.invoices where id=pg_temp.key(4)$$;
create function pg_temp.capture(n int,dir text default 'inbound',rev text default null) returns boolean language sql as $$
 select public.capture_communication(pg_temp.key(2),pg_temp.key(4),pg_temp.key(n),'We will pay tomorrow.',now()-interval '1 hour',dir,'en','mock','mock-v1','v1',coalesce(rev,pg_temp.rev()));
$$;
create function pg_temp.review(n int,value jsonb,rev text default null) returns void language sql as $$
 select public.review_communication(pg_temp.key(2),pg_temp.key(4),pg_temp.key(n),coalesce(rev,pg_temp.rev()),value);
$$;
create function pg_temp.finish_msg(n int,needs_review boolean default false,quote text default 'We will pay tomorrow.') returns void language sql as $$
 select public.finish_communication_analysis(pg_temp.key(2),pg_temp.key(4),pg_temp.key(n),jsonb_build_object(
 'classification','payment_promised','summary','Payment promise','evidence_quote',quote,'promised_payment_date',current_date+1,
 'promised_amount_minor',null,'currency',null,'blocker_category',null,'blocker_description',null,'secondary_classifications','[]'::jsonb,
 'requires_human_review',needs_review,'date_ambiguity',false),false,'mock-v1',12,8);
$$;
select ok(bool_and(c.relrowsecurity and not has_table_privilege('anon',c.oid,'SELECT') and
 not has_table_privilege('authenticated',c.oid,'INSERT,UPDATE,DELETE,TRUNCATE')), 'All communication tables enforce RLS and prohibit direct writes')
 from pg_class c where c.oid in ('public.communication_events'::regclass,'public.communication_analyses'::regclass,'public.invoice_communications'::regclass);
set local role authenticated;
select set_config('request.jwt.claim.sub',pg_temp.key(1)::text,true);
select throws_ok($$select pg_temp.capture(10,'inbound','0')$$,'40001',null,'Stale analysis context rejected');
select ok(pg_temp.capture(10),'Member captures email');
select ok(not pg_temp.capture(10,'inbound','1'),'Exact retry reuses original provider reservation');
select is((select count(*) from public.communication_events),1::bigint,'One email after retry');
select ok((select pending_reply from public.invoice_workflow),'Pending incoming email holds reminders');
select throws_ok($$select pg_temp.capture(10,'outbound')$$,'22023',null,'Request identity cannot change');
select throws_ok($$select pg_temp.finish_msg(10)$$,'42501',null,'Member cannot forge provider evidence or token usage');
select throws_ok($$select pg_temp.review(10,'{"kind":"promise","date":"2026-12-01","note":"checked"}')$$,'22023',null,'Unfinished analysis cannot confirm a promise');
select ok(pg_temp.capture(11),'A second incoming reply holds independently');
set local role service_role;
select throws_ok($$select pg_temp.finish_msg(10,false,'invented')$$,'22023',null,'Database refuses invented provider evidence');
select pg_temp.finish_msg(10);
select pg_temp.finish_msg(11,true);
set local role authenticated;
select is((select count(*) from public.payment_promises),0::bigint,'Finished analysis alone cannot create a promise');
select throws_ok($$select pg_temp.review(11,'{"kind":"confirm_payment"}')$$,'22023',null,'Review cannot write financial state');
select throws_ok($$select pg_temp.review(11,'{"kind":"promise","date":"2026-12-01","note":"checked"}')$$,'22023',null,'Ambiguous result cannot be promoted to a full promise');
select throws_ok($$select pg_temp.review(10,'{"kind":"dismiss"}','1')$$,'40001',null,'Stale reviewer cannot consume decision');
select pg_temp.review(10,jsonb_build_object('kind','promise','date',current_date+2,'note','Customer confirmed corrected date'));
select pg_temp.review(10,jsonb_build_object('kind','promise','date',current_date+2,'note','Customer confirmed corrected date'),'1');
select is((select count(*) from public.payment_promises),1::bigint,'Repeated confirmation creates one promise');
select is((select promised_date from public.payment_promises),current_date+2,'Explicit human correction controls the applied date');
select is((select source_communication_id from public.payment_promises),pg_temp.key(10),'Promise links to source communication');
select ok((select pending_reply from public.invoice_workflow),'One confirmed reply cannot release another pending reply');
select pg_temp.review(11,'{"kind":"blocker","category":"payment_claim","note":"Customer reports transfer; verify receipt"}');
select is((select outstanding_minor from public.invoice_workflow),'12500','Human-reviewed payment claim preserves balance');
select is((select workflow_status from public.invoice_workflow),'awaiting_verification','Claim creates verification blocker');
select is((select source_communication_id from public.invoice_blockers),pg_temp.key(11),'Blocker links to source');
select ok(not (select pending_reply from public.invoice_workflow),'All messages have been reviewed');
select is((select last_communication_at from public.invoices),now()-interval '1 hour','Review preserves original communication time');
select is((select count(*) from public.audit_events where event_type='communication.reviewed'),2::bigint,'Review decisions create one audit event each');
select ok(pg_temp.capture(12,'outbound'),'Outgoing correspondence can be recorded');
select ok(not (select pending_reply from public.invoice_workflow),'Outgoing mail does not suppress customer follow-ups');
select pg_temp.review(12,'{"kind":"dismiss"}');
set local role service_role;
select pg_temp.finish_msg(12);
set local role authenticated;
select is((select state from public.communication_reviews where communication_id=pg_temp.key(12)),'dismissed','Late completion preserves dismissal');
select is((select input_tokens from public.communication_analyses where communication_id=pg_temp.key(12)),12,'Late completion still records usage');
select set_config('request.jwt.claim.sub','10000000-0000-4000-8000-000000000002',true);
select is_empty('select * from public.communication_reviews where organization_id=pg_temp.key(2)','Cross-tenant email body and analysis are hidden');
select throws_ok($$select pg_temp.capture(13)$$,'42501',null,'Foreign tenant cannot capture mail for invoice');
select throws_ok($$select pg_temp.review(10,'{"kind":"dismiss"}','1')$$,'42501',null,'Foreign tenant cannot review by message ID');
reset role;
insert into public.communication_events(id,organization_id,customer_id,direction,language,sanitized_body,occurred_at,created_by)
 select pg_temp.key(n),pg_temp.key(2),pg_temp.key(3),'inbound','de','Test',now(),pg_temp.key(1) from generate_series(100,196) n;
set local role authenticated;
select set_config('request.jwt.claim.sub',pg_temp.key(1)::text,true);
select throws_ok($$select pg_temp.capture(14)$$,'P0001',null,'Organization daily reservation limit enforced before a provider call');
select * from finish();
rollback;
