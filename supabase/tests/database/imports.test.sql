begin;
select no_plan();

insert into auth.users(id) values ('10000000-0000-4000-8000-000000000099');
create function pg_temp.invoice_row(num text, amount text, balance text, n int default 2)
returns jsonb language sql as $$
  select jsonb_build_object('line',n,'external_id',num,'invoice_number',num,'customer_name','Elm Works',
    'customer_email','accounts@elm.example','issue_date','2026-11-01','due_date','2026-12-01',
    'currency','EUR','original_minor',amount,'outstanding_minor',balance);
$$;

select results_eq($$select public.aging_band(public.receivable_age('2020-01-01'::date,'2020-01-01'::date+d))
  from unnest(array[-1,0,1,30,31,60,61,90,91]) d$$,
  array[0,0,1,1,2,2,3,3,4], 'All inclusive aging boundaries and future dates');
select is(public.receivable_age('2026-03-28', ('2026-03-29 22:30Z'::timestamptz at time zone 'Europe/Berlin')::date),2,
  'Aging uses organization-local calendar days across daylight saving');
select ok(not has_table_privilege('anon','public.invoice_register','SELECT') and
  not has_function_privilege('anon','public.commit_invoice_import(uuid,uuid)','EXECUTE'), 'Anonymous callers cannot use import or register');

set local role authenticated;
select set_config('request.jwt.claim.sub','10000000-0000-4000-8000-000000000099',true);
create temporary table fixture (org uuid, batch uuid, stale uuid);
insert into fixture(org) select public.create_first_organization('Import test');
update fixture set batch=public.preview_invoice_import(org,'csv','2026-11-02 12:00Z',
  jsonb_build_array(pg_temp.invoice_row('LS-001','15000','15000')));
select is((select count(*) from public.invoices),0::bigint,'Preview does not write invoices');
select is((select count(*) from public.customers),0::bigint,'Preview does not write customers');
select is((select inserted from public.import_summaries),1,'Preview identifies new record');
select public.commit_invoice_import(org,batch) from fixture;
select public.commit_invoice_import(org,batch) from fixture;
select is((select count(*) from public.audit_events where event_type='invoices.imported'),1::bigint,'Retry of commit writes one audit event');
select is((select balance_minor from public.receivables_by_age where currency='EUR'),'15000','CSV produces expected exact balance');
create temporary table csv_totals as
  select currency,band,invoice_count,balance_minor,unverified_count from public.receivables_by_age;

select set_config('request.jwt.claim.sub','10000000-0000-4000-8000-000000000001',true);
select is((select balance_minor from public.receivables_by_age where currency='EUR'),'15000','Seed produces identical expected balance');
select results_eq('select currency,band,invoice_count,balance_minor,unverified_count from public.receivables_by_age',
  'select * from csv_totals','Seed and CSV return the same aging buckets, counts and amounts');
select is_empty('select id from public.import_batches','Other member cannot read import history');
select is_empty('select line from public.import_rows','Other member cannot read preview rows');
select throws_ok($$select public.commit_invoice_import(org,batch) from fixture$$,'42501',null,'Other member cannot commit a batch by ID');
select throws_ok($$select public.preview_invoice_import(org,'csv',now(),jsonb_build_array(pg_temp.invoice_row('X','1','1'))) from fixture$$,
  '42501',null,'Other member cannot preview imports for this organization');
select set_config('request.jwt.claim.sub','10000000-0000-4000-8000-000000000099',true);

update fixture set batch=public.preview_invoice_import(org,'csv','2026-11-02 12:00Z',
  jsonb_build_array(pg_temp.invoice_row('LS-001','15000','15000')));
select is((select unchanged from public.import_summaries s join fixture f on f.batch=s.id),1,'Repeated CSV is unchanged');
select public.commit_invoice_import(org,batch) from fixture;
select is((select count(*) from public.invoices),1::bigint,'Repeat creates no duplicate invoices');
select is((select version from public.invoices),1::bigint,'Repeat does not bump invoice version');

update fixture set stale=public.preview_invoice_import(org,'csv','2026-11-03 12:00Z',
  jsonb_build_array(pg_temp.invoice_row('LS-001','15000','13000'),pg_temp.invoice_row('OMITTED','200','200',3)));
update fixture set batch=public.preview_invoice_import(org,'csv','2026-11-04 12:00Z',
  jsonb_build_array(pg_temp.invoice_row('LS-001','15000','7853')));
select public.commit_invoice_import(org,batch) from fixture;
select is((select outstanding_minor from public.invoice_register),'7853','Partial payment updates the exact balance');
select is((select payment_status from public.invoice_register),'partially_paid','Partial payment keeps the correct financial status');
select throws_ok($$select public.commit_invoice_import(org,stale) from fixture$$,'P0001',null,'Changed data invalidates an earlier preview');
select is_empty($$select id from public.invoices where invoice_number='OMITTED'$$,'Rejected batch applies no other rows');
update fixture set batch=public.preview_invoice_import(org,'csv','2026-11-02 12:00Z',jsonb_build_array(pg_temp.invoice_row('LS-001','15000','15000')));
select is((select review from public.import_summaries s join fixture f on f.batch=s.id),1,'Older conflicting snapshot flagged');

update fixture set batch=public.preview_invoice_import(org,'csv','2026-11-05 12:00Z',
  (select jsonb_agg(pg_temp.invoice_row('B-'||n,'9007199254740993','9007199254740993',n+1)) from generate_series(1,100) n));
select public.commit_invoice_import(org,batch) from fixture;
select is((select count(*) from public.invoices),101::bigint,'One transaction imports 100 invoices and preserves omitted invoices');
select is((select outstanding_minor from public.invoice_register where invoice_number='LS-001'),'7853','Omission preserves a previous partial balance');
select is((select sum(balance_minor::numeric)::text from public.receivables_by_age),'900719925474107153','Aggregate remains exact beyond JavaScript safe integers');
select is((select count(*) from public.customers),1::bigint,'100 rows share one unambiguous customer');

update fixture set batch=public.preview_invoice_import(org,'csv','2026-11-06 12:00Z',
  jsonb_build_array(pg_temp.invoice_row('A','100','50'),pg_temp.invoice_row('A','100','0',3)));
select is((select review from public.import_summaries s join fixture f on f.batch=s.id),2,'Both duplicate rows flagged');
select throws_ok($$select public.commit_invoice_import(org,batch) from fixture$$,'P0001',null,'Unresolved rows cannot be committed');

update fixture set batch=public.preview_invoice_import(org,'csv','2026-11-06 12:00Z',
  jsonb_build_array(pg_temp.invoice_row('Y','100','50') || '{"customer_email":"other@elm.example"}'::jsonb));
select is((select review from public.import_summaries s join fixture f on f.batch=s.id),1,'Ambiguous customer needs review');
update fixture set batch=public.preview_invoice_import(org,'another','2026-11-06 12:00Z',jsonb_build_array(pg_temp.invoice_row('LS-001','15000','7853')));
select is((select review from public.import_summaries s join fixture f on f.batch=s.id),1,'Possible duplicate across sources needs review');

update fixture set batch=public.preview_invoice_import(org,'csv','2026-11-07 12:00Z',jsonb_build_array(
  pg_temp.invoice_row('FOREIGN','123','100') || '{"currency":"JPY","due_date":"2026-11-02"}'::jsonb));
select public.commit_invoice_import(org,batch) from fixture;
select is((select balance_minor from public.receivables_by_age where currency='JPY'),'100','Currencies stay separate');
select results_eq($$select currency from public.receivables_by_age order by currency$$,array['EUR','JPY'],'Independent currency groups');

select throws_ok($$select public.preview_invoice_import(org,'csv',now(),jsonb_build_array(
  pg_temp.invoice_row('INVALID','1','1') || '{"due_date":"infinity"}'::jsonb)) from fixture$$,
  '23514',null,'Direct import calls cannot store non-calendar financial dates');
select throws_ok($$select public.preview_invoice_import(org,'csv',now(),
  (select jsonb_agg(pg_temp.invoice_row('CAP-'||n,'1','1',n+1)) from generate_series(1,5001) n)) from fixture$$,
  '22023',null,'The database enforces the 5,000-row cap');
update fixture set batch=public.preview_invoice_import(org,'csv','2026-11-07 12:00Z',
  (select jsonb_agg(pg_temp.invoice_row('CAP-'||n,'1','1',n+1) || '{"currency":"GBP"}'::jsonb)
    from generate_series(1,5000) n));
select public.commit_invoice_import(org,batch) from fixture;
select is((select balance_minor from public.receivables_by_age where currency='GBP'),'5000','Full 5,000-row batch contributes to dashboard totals');

select * from finish();
rollback;
