create table public.organizations (
  id uuid primary key default gen_random_uuid(),
  name text not null check (length(btrim(name)) between 1 and 120),
  timezone text not null default 'Europe/Berlin',
  default_currency text not null default 'EUR' check (default_currency ~ '^[A-Z]{3}$'),
  default_language text not null default 'en' check (default_language in ('en', 'de')),
  created_at timestamptz not null default now()
);

create table public.organization_memberships (
  organization_id uuid not null references public.organizations(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  role text not null check (role in ('owner', 'admin', 'member')),
  created_at timestamptz not null default now(),
  primary key (organization_id, user_id)
);
create index organization_memberships_user on public.organization_memberships(user_id, organization_id);

create table public.customers (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id),
  external_customer_id text,
  company_name text not null check (length(btrim(company_name)) > 0),
  primary_contact_name text,
  primary_contact_email text,
  preferred_language text check (preferred_language in ('en', 'de')),
  communication_tone text check (communication_tone in ('friendly', 'professional', 'firm')),
  notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (organization_id, id),
  unique (organization_id, external_customer_id)
);

create table public.invoices (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id),
  customer_id uuid not null,
  source text not null,
  external_invoice_id text not null,
  invoice_number text not null,
  issue_date date not null,
  due_date date not null,
  currency text not null check (currency ~ '^[A-Z]{3}$'),
  original_amount_minor bigint not null check (original_amount_minor >= 0),
  outstanding_amount_minor bigint not null check (outstanding_amount_minor between 0 and original_amount_minor),
  payment_status text not null check (payment_status in ('open', 'partially_paid', 'paid', 'void', 'unknown')),
  workflow_status text not null default 'active' check (workflow_status in
    ('active', 'waiting_for_promise', 'blocked', 'disputed', 'snoozed', 'awaiting_verification', 'closed')),
  source_updated_at timestamptz,
  last_verified_at timestamptz,
  version bigint not null default 1 check (version > 0),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  foreign key (organization_id, customer_id) references public.customers(organization_id, id),
  unique (organization_id, source, external_invoice_id)
);

create table public.audit_events (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id),
  actor_id uuid references auth.users(id) on delete set null,
  event_type text not null,
  created_at timestamptz not null default now()
);
create index audit_events_organization on public.audit_events(organization_id);

alter table public.organizations enable row level security;
alter table public.organization_memberships enable row level security;
alter table public.customers enable row level security;
alter table public.invoices enable row level security;
alter table public.audit_events enable row level security;

revoke all on public.organizations, public.organization_memberships, public.customers,
  public.invoices, public.audit_events from public, anon, authenticated;
grant select on public.organizations, public.organization_memberships, public.customers,
  public.invoices, public.audit_events to authenticated;

create policy own_memberships on public.organization_memberships for select to authenticated
  using (user_id = (select auth.uid()));
create policy member_read on public.organizations for select to authenticated
  using (id in (select organization_id from public.organization_memberships));
create policy member_read on public.customers for select to authenticated
  using (organization_id in (select organization_id from public.organization_memberships));
create policy member_read on public.invoices for select to authenticated
  using (organization_id in (select organization_id from public.organization_memberships));
create policy member_read on public.audit_events for select to authenticated
  using (organization_id in (select organization_id from public.organization_memberships));

-- The sole application write creates a fresh organization for the signed-in user.
-- Serializing that user's first workspace makes retries and concurrent submits safe.
create function public.create_first_organization(workspace_name text)
returns uuid language plpgsql security definer set search_path = '' as $$
declare
  actor uuid := auth.uid();
  workspace_id uuid;
begin
  if actor is null then
    raise exception 'Sign-in required' using errcode = '42501';
  end if;
  if workspace_name is null or length(btrim(workspace_name)) not between 1 and 120 then
    raise exception 'Invalid workspace name' using errcode = '22023';
  end if;

  perform pg_advisory_xact_lock(hashtextextended(actor::text, 0));
  select organization_id into workspace_id from public.organization_memberships
    where user_id = actor order by created_at, organization_id limit 1;
  if found then
    return workspace_id;
  end if;

  insert into public.organizations (name) values (btrim(workspace_name)) returning id into workspace_id;
  insert into public.organization_memberships (organization_id, user_id, role) values (workspace_id, actor, 'owner');
  insert into public.audit_events (organization_id, actor_id, event_type) values (workspace_id, actor, 'organization.created');
  return workspace_id;
end;
$$;
revoke all on function public.create_first_organization(text) from public, anon, authenticated;
grant execute on function public.create_first_organization(text) to authenticated;
