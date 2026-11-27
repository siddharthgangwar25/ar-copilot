alter table public.invoices
  add unique (organization_id, id),
  add column snoozed_until date,
  add column last_followup_at timestamptz,
  add column last_communication_at timestamptz,
  add column unanswered_followups integer not null default 0 check (unanswered_followups >= 0);

create table public.payment_promises (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null,
  invoice_id uuid not null,
  promised_date date not null check (promised_date between date '0001-01-01' and date '9999-12-31'),
  promised_amount_minor bigint not null check (promised_amount_minor > 0),
  status text not null check (status in ('confirmed','fulfilled','cancelled')),
  confirmed_by uuid not null references auth.users(id),
  confirmed_at timestamptz not null default now(),
  ended_at timestamptz,
  foreign key (organization_id,invoice_id) references public.invoices(organization_id,id)
);
create unique index one_current_promise on public.payment_promises(invoice_id) where status='confirmed';

create table public.invoice_blockers (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null,
  invoice_id uuid not null,
  category text not null check (category in ('dispute','payment_claim','reply_review','missing_po','invoice_copy','unclear_promise','other')),
  description text not null check (length(btrim(description)) between 1 and 500),
  created_at timestamptz not null default now(),
  resolved_at timestamptz,
  foreign key (organization_id,invoice_id) references public.invoices(organization_id,id)
);
create unique index one_open_blocker_category on public.invoice_blockers(invoice_id,category) where resolved_at is null;

create table public.invoice_activity (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null,
  invoice_id uuid not null,
  actor_id uuid references auth.users(id),
  occurred_at timestamptz not null default now(),
  event_type text not null,
  description text not null,
  request_id uuid,
  command jsonb,
  unique (invoice_id,request_id),
  foreign key (organization_id,invoice_id) references public.invoices(organization_id,id)
);
create index invoice_activity_timeline on public.invoice_activity(invoice_id,occurred_at desc,id);

alter table public.payment_promises enable row level security;
alter table public.invoice_blockers enable row level security;
alter table public.invoice_activity enable row level security;
revoke all on public.payment_promises,public.invoice_blockers,public.invoice_activity from public,anon,authenticated;
grant select on public.payment_promises,public.invoice_blockers,public.invoice_activity to authenticated;
create policy member_read on public.payment_promises for select to authenticated
  using (organization_id in (select organization_id from public.organization_memberships));
create policy member_read on public.invoice_blockers for select to authenticated
  using (organization_id in (select organization_id from public.organization_memberships));
create policy member_read on public.invoice_activity for select to authenticated
  using (organization_id in (select organization_id from public.organization_memberships));

-- Preserve an opening entry for invoices that predate activity tracking.
insert into public.invoice_activity(organization_id,invoice_id,occurred_at,event_type,description)
  select organization_id,id,created_at,'invoice_recorded','Invoice added to the register.' from public.invoices;

-- Reconciliation runs under the same invoice lock as interactive changes. A settled
-- invoice must not revive old promises, disputes or snoozes when reopened later.
create or replace function public.settle_invoice_workflow() returns trigger
language plpgsql set search_path='' as $$
begin
  if new.payment_status in ('paid','void') or (new.outstanding_amount_minor=0 and
      new.payment_status<>'unknown' and new.last_verified_at is not null) then
    update public.payment_promises set status=case when new.payment_status='void' then 'cancelled' else 'fulfilled' end,
      ended_at=now() where invoice_id=new.id and status='confirmed';
    update public.invoice_blockers set resolved_at=now() where invoice_id=new.id and resolved_at is null;
    new.workflow_status:='closed';
    new.snoozed_until:=null;
    new.last_followup_at:=null;
    new.unanswered_followups:=0;
  elsif tg_op='UPDATE' and old.workflow_status='closed' then
    new.workflow_status:='active';
  end if;
  return new;
end;
$$;
create trigger settle_invoice_workflow before insert or update of payment_status,outstanding_amount_minor on public.invoices
  for each row execute function public.settle_invoice_workflow();

create function public.record_invoice_snapshot() returns trigger
language plpgsql set search_path='' as $$
begin
  insert into public.invoice_activity(organization_id,invoice_id,actor_id,event_type,description)
    values(new.organization_id,new.id,auth.uid(),'balance_snapshot',
      format('Balance snapshot: %s minor units (%s), %s.',new.outstanding_amount_minor,new.currency,replace(new.payment_status,'_',' ')));
  return null;
end;
$$;
create trigger snapshot_activity after insert or update of payment_status,outstanding_amount_minor,last_verified_at on public.invoices
  for each row execute function public.record_invoice_snapshot();
revoke all on function public.settle_invoice_workflow(), public.record_invoice_snapshot() from public,anon,authenticated;

create view public.invoice_workflow with (security_invoker=true) as
select r.*, i.version::text as revision, i.snoozed_until,i.last_followup_at,i.last_communication_at,i.unanswered_followups,
  p.promised_date,p.promised_amount_minor::text as promised_minor,
  coalesce(b.open_items,'[]'::jsonb) as open_items,
  exists(select 1 from public.customers c where c.organization_id=i.organization_id and c.id<>i.customer_id
    and lower(c.primary_contact_email)=lower(r.primary_contact_email)) as ambiguous_recipient
from public.invoice_register r join public.invoices i on i.id=r.id
left join public.payment_promises p on p.invoice_id=i.id and p.status='confirmed'
left join lateral (
  select jsonb_agg(jsonb_build_object('id',id,'category',category,'description',description) order by created_at,id) as open_items
    from public.invoice_blockers where invoice_id=i.id and resolved_at is null
) b on true;
revoke all on public.invoice_workflow from public,anon,authenticated;
grant select on public.invoice_workflow to authenticated;
