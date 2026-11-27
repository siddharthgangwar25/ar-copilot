-- Subtraction of local calendar dates remains integral across daylight-saving changes.
create function public.receivable_age(due_on date, as_of date)
returns integer language sql immutable strict parallel safe set search_path='' as $$
  select greatest(0, as_of - due_on);
$$;

create function public.aging_band(days integer)
returns integer language sql immutable strict parallel safe set search_path='' as $$
  select case when days <= 0 then 0 when days <= 30 then 1 when days <= 60 then 2 when days <= 90 then 3 else 4 end;
$$;

create view public.invoice_register with (security_invoker = true) as
  select i.id,i.organization_id,i.invoice_number,i.customer_id,c.company_name,c.primary_contact_email,
    i.issue_date,i.due_date,i.currency,i.original_amount_minor::text as original_minor,
    i.outstanding_amount_minor::text as outstanding_minor,i.payment_status,i.workflow_status,
    i.source,i.external_invoice_id,i.last_verified_at,
    case when i.payment_status in ('open','partially_paid') and i.outstanding_amount_minor>0 and i.last_verified_at is not null
      then public.receivable_age(i.due_date,(now() at time zone o.timezone)::date) end as days_overdue
  from public.invoices i join public.organizations o on o.id=i.organization_id
  join public.customers c on (c.organization_id,c.id)=(i.organization_id,i.customer_id);

create view public.receivables_by_age with (security_invoker = true) as
  select organization_id,currency,public.aging_band(days_overdue) as band,
    count(*)::integer as invoice_count,
    sum(case when days_overdue is not null then outstanding_minor::numeric else 0 end)::text as balance_minor,
    count(*) filter (where payment_status='unknown' or
      (payment_status in ('open','partially_paid') and last_verified_at is null))::integer as unverified_count,
    max(last_verified_at) as last_verified_at
  from public.invoice_register group by organization_id,currency,public.aging_band(days_overdue);

revoke all on public.invoice_register,public.receivables_by_age from public,anon,authenticated;
grant select on public.invoice_register,public.receivables_by_age to authenticated;
