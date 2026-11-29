create table public.communication_events (
  id uuid primary key,
  organization_id uuid not null,
  customer_id uuid not null,
  direction text not null check (direction in ('inbound','outbound')),
  language text not null check (language in ('en','de')),
  source text not null default 'manual' check (source='manual'),
  sanitized_body text not null check(length(btrim(sanitized_body)) between 1 and 8000),
  occurred_at timestamptz not null,
  created_by uuid not null references auth.users(id),
  created_at timestamptz not null default now(),
  unique (organization_id,id),
  foreign key (organization_id,customer_id) references public.customers(organization_id,id)
);
create index communication_org_usage on public.communication_events(organization_id,created_at);
create table public.invoice_communications (
  organization_id uuid not null,
  invoice_id uuid not null,
  communication_id uuid not null,
  primary key(organization_id,invoice_id,communication_id),
  foreign key(organization_id,invoice_id) references public.invoices(organization_id,id),
  foreign key(organization_id,communication_id) references public.communication_events(organization_id,id)
);
create table public.communication_analyses (
  organization_id uuid not null,
  invoice_id uuid not null,
  communication_id uuid not null,
  state text not null default 'pending' check (state in ('pending','ready','confirmed','dismissed')),
  provider text not null check(provider in ('mock','openai')),
  model text not null check(length(model) between 1 and 160),
  prompt_version text not null check(length(prompt_version) between 1 and 80),
  balance_at_analysis bigint not null,
  result jsonb,
  degraded boolean not null default false,
  input_tokens integer not null default 0 check(input_tokens>=0),
  output_tokens integer not null default 0 check(output_tokens>=0),
  decision jsonb, reviewed_by uuid references auth.users(id), reviewed_at timestamptz,
  created_at timestamptz not null default now(),
  primary key(organization_id,invoice_id,communication_id),
  foreign key(organization_id,invoice_id,communication_id) references public.invoice_communications
);
create index analyses_by_invoice on public.communication_analyses(invoice_id,created_at desc,communication_id);
create index analyses_awaiting_review on public.communication_analyses(invoice_id) where state in ('pending','ready');

alter table public.payment_promises add column source_communication_id uuid,
  add foreign key (organization_id,invoice_id,source_communication_id) references public.invoice_communications;
alter table public.invoice_blockers add column source_communication_id uuid,
  add foreign key (organization_id,invoice_id,source_communication_id) references public.invoice_communications;

alter table public.communication_events enable row level security;
alter table public.invoice_communications enable row level security;
alter table public.communication_analyses enable row level security;
revoke all on public.communication_events,public.invoice_communications,public.communication_analyses from public,anon,authenticated;
grant select on public.communication_events,public.invoice_communications,public.communication_analyses to authenticated;
create policy member_read on public.communication_events for select to authenticated using
  (organization_id in(select organization_id from public.organization_memberships));
create policy member_read on public.invoice_communications for select to authenticated using
  (organization_id in(select organization_id from public.organization_memberships));
create policy member_read on public.communication_analyses for select to authenticated using
  (organization_id in(select organization_id from public.organization_memberships));

create view public.communication_reviews with (security_invoker=true) as
select a.organization_id,a.invoice_id,a.communication_id,a.state,a.provider,a.model,a.prompt_version,
  a.result,a.degraded,a.decision,a.reviewed_at,a.created_at,e.direction,e.language,e.occurred_at,e.sanitized_body
from public.communication_analyses a join public.communication_events e
  on (a.organization_id,a.communication_id)=(e.organization_id,e.id);
revoke all on public.communication_reviews from public,anon,authenticated;
grant select on public.communication_reviews to authenticated;

-- Preserve the Milestone 3 projection. The derived hold counts every unanswered
-- inbound review independently, including messages interrupted during analysis.
alter view public.invoice_workflow rename to invoice_workflow_facts;
create view public.invoice_workflow with (security_invoker=true) as
select w.*, exists(select 1 from public.communication_reviews r where r.organization_id=w.organization_id
  and r.invoice_id=w.id and r.direction='inbound' and r.state in ('pending','ready')) as pending_reply
from public.invoice_workflow_facts w;
revoke all on public.invoice_workflow from public,anon,authenticated;
grant select on public.invoice_workflow to authenticated;

create function public.capture_communication(org uuid,invoice uuid,message uuid,body text,sent_at timestamptz,
  message_direction text,message_language text,analysis_provider text,analysis_model text,prompt text,expected_revision text)
returns boolean language plpgsql security definer set search_path='' as $$
declare
  target public.invoices%rowtype;
  original public.communication_events%rowtype;
begin
  perform 1 from public.organization_memberships where organization_id=org and user_id=auth.uid() for share;
  if not found then raise exception 'Workspace access required' using errcode='42501'; end if;
  perform 1 from public.organizations where id=org for update;
  select * into target from public.invoices where organization_id=org and id=invoice for update;
  if not found then raise exception 'Invoice unavailable' using errcode='42501'; end if;
  select * into original from public.communication_events where organization_id=org and id=message;
  if found then
    if original.created_by=auth.uid() and (original.sanitized_body,original.occurred_at,original.direction,original.language)
       is not distinct from (body,sent_at,message_direction,message_language)
       and exists(select 1 from public.invoice_communications where organization_id=org and invoice_id=invoice and communication_id=message)
      then return false; end if;
    raise exception 'Request already used' using errcode='22023';
  end if;
  if target.version::text is distinct from expected_revision then
    raise exception 'Invoice changed. Reload before analyzing.' using errcode='40001'; end if;
  if sent_at is null or not isfinite(sent_at) or sent_at < timestamptz '0001-01-01 UTC' or sent_at>clock_timestamp() then
    raise exception 'Enter a valid past message time' using errcode='22023'; end if;
  if (select count(*) from public.communication_events where organization_id=org
      and created_at >= date_trunc('day',now(),'UTC'))>=100 then
    raise exception 'Daily workspace analysis limit reached' using errcode='P0001'; end if;
  insert into public.communication_events(id,organization_id,customer_id,direction,language,sanitized_body,occurred_at,created_by)
    values(message,org,target.customer_id,message_direction,message_language,body,sent_at,auth.uid());
  insert into public.invoice_communications values(org,invoice,message);
  insert into public.communication_analyses(organization_id,invoice_id,communication_id,provider,model,prompt_version,balance_at_analysis)
    values(org,invoice,message,analysis_provider,analysis_model,prompt,target.outstanding_amount_minor);
  update public.invoices set last_communication_at=greatest(last_communication_at,sent_at),
    unanswered_followups=case when message_direction='inbound' and (last_followup_at is null or sent_at>=last_followup_at) then 0 else unanswered_followups end,
    version=version+1, updated_at=now() where id=invoice;
  insert into public.invoice_activity(organization_id,invoice_id,actor_id,event_type,description)
    values(org,invoice,auth.uid(),'communication.captured','Recorded ' || message_direction || ' email for review.');
  return true;
end;
$$;

revoke all on function public.capture_communication(uuid,uuid,uuid,text,timestamptz,text,text,text,text,text,text) from public,anon,authenticated;
grant execute on function public.capture_communication(uuid,uuid,uuid,text,timestamptz,text,text,text,text,text,text) to authenticated;
