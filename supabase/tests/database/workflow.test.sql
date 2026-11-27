begin;
select plan(37);

create function pg_temp.change(body jsonb, revision text default null, nonce uuid default gen_random_uuid()) returns void
language sql as $$
 select public.change_invoice_workflow('20000000-0000-4000-8000-000000000001','40000000-0000-4000-8000-000000000001',
   coalesce(revision,(select version::text from public.invoices where id='40000000-0000-4000-8000-000000000001')),nonce,body);
$$;
update public.invoices set last_verified_at=now()-interval '1 hour'
 where id='40000000-0000-4000-8000-000000000001';
select ok(bool_and(c.relrowsecurity and not has_table_privilege('anon',c.oid,'SELECT')
 and not has_table_privilege('authenticated',c.oid,'INSERT,UPDATE,DELETE')), 'Workflow tables enforce RLS and prohibit direct API writes')
 from pg_class c where c.oid in ('public.invoice_activity'::regclass,'public.invoice_blockers'::regclass,'public.payment_promises'::regclass);
select ok(not has_function_privilege('anon','public.change_invoice_workflow(uuid,uuid,text,uuid,jsonb)','execute'),'Anonymous workflow writes denied');

set local role authenticated;
select set_config('request.jwt.claim.sub','10000000-0000-4000-8000-000000000001',true);
select is((select count(*) from public.invoice_workflow),1::bigint,'Queue facts are tenant scoped');
select throws_ok($$select public.change_invoice_workflow('20000000-0000-4000-8000-000000000001','40000000-0000-4000-8000-000000000002','1',gen_random_uuid(),'{"kind":"log_followup"}')$$,
 '42501',null,'Using own workspace with a foreign invoice is denied');
create temp table start_state as select revision from public.invoice_workflow;
select pg_temp.change('{"kind":"confirm_promise","date":"2026-01-01"}',revision,'60000000-0000-4000-8000-000000000001') from start_state;
select pg_temp.change('{"kind":"confirm_promise","date":"2026-01-01"}',revision,'60000000-0000-4000-8000-000000000001') from start_state;
select is((select count(*) from public.payment_promises),1::bigint,'Exact retry creates one full-balance promise');
select is((select promised_amount_minor from public.payment_promises),15000::bigint,'Confirmed amount is taken from the locked invoice');
select is((select count(*) from public.audit_events where event_type='invoice.confirm_promise'),1::bigint,'Exact retry writes one audit event');
select throws_ok($$select pg_temp.change('{"kind":"cancel_promise"}',revision,'60000000-0000-4000-8000-000000000001') from start_state$$,'22023',null,'Retry key cannot be reused for a different mutation');
select throws_ok($$select pg_temp.change('{"kind":"cancel_promise"}',revision) from start_state$$,'40001',null,'Stale editor cannot overwrite a newer workflow');
select throws_ok($$select pg_temp.change('{"kind":"confirm_promise","date":"2026-01-02"}')$$,'22023',null,'Existing promise must be explicitly cancelled');
select pg_temp.change('{"kind":"cancel_promise"}');
select is((select status from public.payment_promises),'cancelled','Cancellation remains in history');
select pg_temp.change(jsonb_build_object('kind','confirm_promise','date',(current_date+10)::text));
select pg_temp.change(jsonb_build_object('kind','snooze','date',(current_date+3)::text));
select is((select snoozed_until from public.invoice_workflow),current_date+3,'Snooze keeps organization-local date');
select pg_temp.change('{"kind":"resume"}');
select is((select workflow_status from public.invoice_workflow),'waiting_for_promise','Resume preserves an independent promise');
select throws_ok($$select pg_temp.change('{"kind":"snooze","date":"2001-01-01"}')$$,'22023',null,'Past snooze rejected');
select throws_ok($$select pg_temp.change('{"kind":"confirm_payment","note":"   "}')$$,'22023',null,'Payment verification requires a reference');
select throws_ok($$select pg_temp.change('{"kind":"log_followup","amount":"0"}')$$,'22023',null,'Unexpected mutation arguments rejected');
select pg_temp.change('{"kind":"log_followup"}');
select is((select unanswered_followups from public.invoice_workflow),1,'External follow-up starts cooldown and increments unanswered count');
select pg_temp.change('{"kind":"open_blocker","category":"dispute","note":"Duplicate service line"}');
select pg_temp.change('{"kind":"open_blocker","category":"payment_claim","note":"Customer claims settlement"}');
select is((select jsonb_array_length(open_items) from public.invoice_workflow),2,'Independent blockers can coexist');
select is((select outstanding_minor from public.invoice_workflow),'15000','A claimed payment preserves the balance');
select is((select unanswered_followups from public.invoice_workflow),0,'Recorded customer response clears unanswered count');
select pg_temp.change(jsonb_build_object('kind','resolve_blocker','blocker',id,'note','Corrected service line')) from public.invoice_blockers where category='dispute';
select is((select workflow_status from public.invoice_workflow),'awaiting_verification','Resolving dispute retains outstanding payment claim');
select throws_ok($$select pg_temp.change(jsonb_build_object('kind','resolve_blocker','blocker',id,'note','Assumed paid')) from public.invoice_blockers where category='payment_claim'$$,
 '22023',null,'An unverified claim cannot be dismissed using an older balance');
select set_config('request.jwt.claim.sub','10000000-0000-4000-8000-000000000002',true);
select is_empty('select * from public.payment_promises','Promises isolated from other workspace');
select is_empty('select * from public.invoice_blockers','Blockers isolated from other workspace');
select is_empty($$select * from public.invoice_activity where invoice_id='40000000-0000-4000-8000-000000000001'$$,'Timeline isolated from other workspace');
select throws_ok($$select pg_temp.change('{"kind":"resume"}','1')$$,'42501',null,'Cannot edit workflow in another organization');
select set_config('request.jwt.claim.sub','10000000-0000-4000-8000-000000000001',true);
select pg_temp.change('{"kind":"confirm_payment","note":"Received in synthetic ledger PAY-7"}');
select is((select payment_status from public.invoice_workflow),'paid','Explicit verified full payment settles invoice');
select is((select outstanding_minor from public.invoice_workflow),'0','Verified settlement sets exact balance to zero');
select is((select status from public.payment_promises where status<>'cancelled'),'fulfilled','Verified settlement fulfills the outstanding promise');
select is((select jsonb_array_length(open_items) from public.invoice_workflow),0,'Settlement closes open blockers');
select ok(exists(select 1 from public.invoice_activity where event_type='confirm_payment' and description like '%PAY-7%'),'Timeline records human verification');
select throws_ok($$select pg_temp.change('{"kind":"log_followup"}')$$,'22023',null,'Closed invoice rejects new follow-up');
create function pg_temp.snapshot(balance bigint, as_of timestamptz) returns uuid language sql as $$
  select public.preview_invoice_import('20000000-0000-4000-8000-000000000001','demo',as_of,jsonb_build_array(jsonb_build_object(
    'line',2,'external_id','001','invoice_number','LS-001','customer_name','Elm Works','customer_email','accounts@elm.example',
    'issue_date','2026-11-01','due_date','2026-12-01','currency','EUR','original_minor',15000,'outstanding_minor',balance)));
$$;
create temp table receipts as select pg_temp.snapshot(15000,now()-interval '15 minutes') as batch;
select is((select review from public.import_summaries where id=(select batch from receipts)),1,'Older snapshot cannot overwrite a newer manual settlement');
reset role;
update public.invoices set outstanding_amount_minor=12000,payment_status='partially_paid',version=version+1 where id='40000000-0000-4000-8000-000000000001';
select is((select workflow_status from public.invoices where id='40000000-0000-4000-8000-000000000001'),'active','Reopened invoice does not revive settled holds');
set local role authenticated;
update receipts set batch=pg_temp.snapshot(0,clock_timestamp());
select pg_temp.change(jsonb_build_object('kind','confirm_promise','date',(current_date+2)::text));
select throws_ok($$select public.commit_invoice_import('20000000-0000-4000-8000-000000000001',batch) from receipts$$,'P0001',null,'A workflow edit invalidates an older CSV preview');
update receipts set batch=pg_temp.snapshot(0,clock_timestamp());
select public.commit_invoice_import('20000000-0000-4000-8000-000000000001',batch) from receipts;
select is((select count(*) from public.payment_promises where status='fulfilled'),2::bigint,'CSV settlement fulfills the reopened invoice promise');
select is((select workflow_status from public.invoice_workflow),'closed','CSV payment also closes the workflow');
select * from finish();
rollback;
