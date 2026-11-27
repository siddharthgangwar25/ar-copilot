create table public.import_batches (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id),
  created_by uuid not null references auth.users(id),
  source text not null check (source ~ '^[a-z0-9][a-z0-9_-]{0,63}$'),
  snapshot_at timestamptz not null,
  created_at timestamptz not null default now(),
  committed_at timestamptz,
  unique (organization_id, id)
);
create table public.import_rows (
  organization_id uuid not null,
  batch_id uuid not null,
  line integer not null check (line between 2 and 5001),
  external_id text not null check (length(btrim(external_id)) between 1 and 160),
  invoice_number text not null check (length(btrim(invoice_number)) between 1 and 160),
  customer_name text not null check (length(btrim(customer_name)) between 1 and 240),
  customer_email text not null check (length(customer_email) <= 254 and customer_email ~ '^[^[:space:]@]+@[^[:space:]@]+[.][^[:space:]@]+$'),
  issue_date date not null,
  due_date date not null check (due_date >= issue_date),
  currency text not null check (currency ~ '^[A-Z]{3}$'),
  original_minor bigint not null check (original_minor >= 0),
  outstanding_minor bigint not null check (outstanding_minor between 0 and original_minor),
  target_customer uuid,
  target_invoice uuid,
  expected_version bigint,
  disposition text not null default 'review' check (disposition in ('insert','update','refresh','unchanged','review')),
  reason text,
  primary key (batch_id, line),
  foreign key (organization_id, batch_id) references public.import_batches(organization_id, id) on delete cascade
);
create index import_rows_org on public.import_rows(organization_id, batch_id);
create index customers_name_match on public.customers(organization_id, lower(company_name));
create index customers_email_match on public.customers(organization_id, lower(primary_contact_email));
create index invoices_number_match on public.invoices(organization_id, invoice_number);

alter table public.import_batches enable row level security;
alter table public.import_rows enable row level security;
revoke all on public.import_batches, public.import_rows from public, anon, authenticated;
grant select on public.import_batches, public.import_rows to authenticated;
create policy member_read on public.import_batches for select to authenticated
  using (organization_id in (select organization_id from public.organization_memberships));
create policy member_read on public.import_rows for select to authenticated
  using (organization_id in (select organization_id from public.organization_memberships));

-- This internal function is called by both RPCs. It classifies the same immutable
-- preview rows against the current database, including legacy customer records.
create function public.plan_invoice_import(batch uuid)
returns table (line integer, customer uuid, invoice uuid, version bigint, disposition text, reason text)
language sql stable set search_path = '' as $$
  with input as materialized (
    select r.*, b.source, b.snapshot_at,
      count(*) over (partition by r.external_id) as id_count,
      count(*) over (partition by r.invoice_number) as number_count,
      min(lower(r.customer_email)) over (partition by lower(r.customer_name)) <>
        max(lower(r.customer_email)) over (partition by lower(r.customer_name)) as conflicting_email,
      min(lower(r.customer_name)) over (partition by lower(r.customer_email)) <>
        max(lower(r.customer_name)) over (partition by lower(r.customer_email)) as conflicting_name
    from public.import_rows r join public.import_batches b on b.id = r.batch_id where b.id = batch
  ), matched as (
    select r.line, c.id as customer, i.id as invoice, i.version, b.same_facts,
      greatest(i.last_verified_at, i.source_updated_at) as verified_at, r.snapshot_at,
      case
        when r.id_count > 1 or r.number_count > 1 then 'Duplicate invoice identifier in this file.'
        when r.conflicting_name or r.conflicting_email then 'Conflicting customer identities in this file.'
        when c.matches > 1 or c.conflict then 'Customer name and email do not uniquely match an existing customer.'
        when i.id is not null and (i.customer_id is distinct from c.id or i.currency <> r.currency
          or i.invoice_number <> r.invoice_number or i.payment_status = 'void') then 'Existing invoice identity, currency or void status requires review.'
        when exists (select 1 from public.invoices other where other.organization_id = r.organization_id
          and other.invoice_number = r.invoice_number and other.id is distinct from i.id) then 'Invoice number already belongs to another source identifier.'
        when not b.same_facts and greatest(i.last_verified_at, i.source_updated_at) >= r.snapshot_at
          then 'Conflicting balance or invoice data at an equal or newer verification time.'
      end as reason
    from input r
    left join public.invoices i on i.organization_id = r.organization_id and i.source = r.source and i.external_invoice_id = r.external_id
    cross join lateral (
      select count(*) as matches, min(c.id::text)::uuid as id,
        bool_or(lower(c.company_name) <> lower(r.customer_name) or
          (nullif(c.primary_contact_email,'') is not null and lower(c.primary_contact_email) <> lower(r.customer_email))) as conflict
      from public.customers c where c.organization_id = r.organization_id and
        (lower(c.company_name) = lower(r.customer_name) or lower(c.primary_contact_email) = lower(r.customer_email))
    ) c
    cross join lateral (select i.issue_date = r.issue_date and i.due_date = r.due_date
      and i.original_amount_minor = r.original_minor and i.outstanding_amount_minor = r.outstanding_minor
      and i.payment_status = case when r.outstanding_minor = 0 then 'paid'
        when r.outstanding_minor < r.original_minor then 'partially_paid' else 'open' end as same_facts) b
  )
  select line, customer, invoice, version, case
    when reason is not null then 'review' when invoice is null then 'insert'
    when not same_facts then 'update'
    when verified_at is null or snapshot_at > verified_at then 'refresh'
    else 'unchanged' end, reason from matched;
$$;
revoke all on function public.plan_invoice_import(uuid) from public, anon, authenticated;

create function public.preview_invoice_import(org uuid, source_name text, snapshot_time timestamptz, records jsonb)
returns uuid language plpgsql security definer set search_path = '' as $$
declare
  batch uuid;
begin
  perform 1 from public.organization_memberships where organization_id = org and user_id = auth.uid() for share;
  if not found then raise exception 'Workspace access required' using errcode = '42501'; end if;
  if snapshot_time is null or not isfinite(snapshot_time) or snapshot_time > clock_timestamp()
    or jsonb_typeof(records) is distinct from 'array' or jsonb_array_length(records) not between 1 and 5000 then
    raise exception 'Invalid snapshot or row count' using errcode = '22023';
  end if;
  insert into public.import_batches(organization_id,created_by,source,snapshot_at)
    values(org,auth.uid(),source_name,snapshot_time) returning id into batch;
  insert into public.import_rows(organization_id,batch_id,line,external_id,invoice_number,customer_name,customer_email,
    issue_date,due_date,currency,original_minor,outstanding_minor)
    select org,batch,r.line,btrim(r.external_id),btrim(r.invoice_number),btrim(r.customer_name),lower(btrim(r.customer_email)),
      r.issue_date,r.due_date,r.currency,r.original_minor,r.outstanding_minor
      from jsonb_to_recordset(records) as r(line int, external_id text, invoice_number text, customer_name text,
        customer_email text,issue_date date,due_date date,currency text,original_minor bigint,outstanding_minor bigint);
  update public.import_rows r set target_customer=p.customer,target_invoice=p.invoice,expected_version=p.version,
    disposition=p.disposition,reason=p.reason from public.plan_invoice_import(batch) p where r.batch_id=batch and r.line=p.line;
  return batch;
end;
$$;

create function public.commit_invoice_import(org uuid, batch uuid)
returns uuid language plpgsql security definer set search_path = '' as $$
declare
  job public.import_batches%rowtype;
begin
  perform 1 from public.organization_memberships where organization_id=org and user_id=auth.uid() for share;
  if not found then raise exception 'Workspace access required' using errcode='42501'; end if;
  -- All imports for one organization share this lock, including inserts with no existing invoice to lock.
  perform 1 from public.organizations where id=org for update;
  select * into job from public.import_batches where id=batch and organization_id=org and created_by=auth.uid() for update;
  if not found then raise exception 'Preview unavailable' using errcode='42501'; end if;
  if job.committed_at is not null then return batch; end if;

  perform 1 from public.invoices i join public.import_rows r on i.id=r.target_invoice
    where r.batch_id=batch order by i.id for update of i;
  if exists (select 1 from public.plan_invoice_import(batch) p join public.import_rows r on r.batch_id=batch and r.line=p.line
    where p.reason is not null or (p.customer,p.invoice,p.version,p.disposition)
      is distinct from (r.target_customer,r.target_invoice,r.expected_version,r.disposition)) then
    raise exception 'Import requires a new preview' using errcode='P0001';
  end if;

  insert into public.customers(organization_id,company_name,primary_contact_email)
    select distinct on (lower(customer_name)) org,customer_name,customer_email from public.import_rows
    where batch_id=batch and target_customer is null order by lower(customer_name),line;
  insert into public.invoices(organization_id,customer_id,source,external_invoice_id,invoice_number,issue_date,due_date,
    currency,original_amount_minor,outstanding_amount_minor,payment_status,source_updated_at,last_verified_at)
    select org,c.id,job.source,r.external_id,r.invoice_number,r.issue_date,r.due_date,r.currency,r.original_minor,r.outstanding_minor,
      case when r.outstanding_minor=0 then 'paid' when r.outstanding_minor<r.original_minor then 'partially_paid' else 'open' end,
      job.snapshot_at,job.snapshot_at
    from public.import_rows r join public.customers c on c.organization_id=org and lower(c.company_name)=lower(r.customer_name)
    where r.batch_id=batch and r.disposition='insert';
  update public.invoices i set issue_date=r.issue_date,due_date=r.due_date,original_amount_minor=r.original_minor,
    outstanding_amount_minor=r.outstanding_minor,payment_status=case when r.outstanding_minor=0 then 'paid'
      when r.outstanding_minor<r.original_minor then 'partially_paid' else 'open' end,
    source_updated_at=job.snapshot_at,last_verified_at=job.snapshot_at,updated_at=now(),version=i.version+1
    from public.import_rows r where r.batch_id=batch and r.disposition in ('update','refresh') and i.id=r.target_invoice and i.organization_id=org;
  update public.import_batches set committed_at=now() where id=batch;
  insert into public.audit_events(organization_id,actor_id,event_type) values(org,auth.uid(),'invoices.imported');
  return batch;
end;
$$;
revoke all on function public.preview_invoice_import(uuid,text,timestamptz,jsonb), public.commit_invoice_import(uuid,uuid) from public, anon, authenticated;
grant execute on function public.preview_invoice_import(uuid,text,timestamptz,jsonb), public.commit_invoice_import(uuid,uuid) to authenticated;
