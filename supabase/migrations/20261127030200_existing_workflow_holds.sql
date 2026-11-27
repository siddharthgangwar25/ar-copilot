-- Earlier invoice records could carry a hold without a structured issue, date
-- or promise. Preserve that hold until a member reviews and resolves it.
with legacy as (
  select i.organization_id,i.id,i.workflow_status,
    case i.workflow_status when 'disputed' then 'dispute' when 'awaiting_verification' then 'payment_claim' else 'other' end as category
  from public.invoices i where i.workflow_status<>'active' and i.outstanding_amount_minor>0
    and i.payment_status not in ('paid','void')
    and not exists(select 1 from public.invoice_activity a where a.invoice_id=i.id and a.request_id is not null)
), added as (
  insert into public.invoice_blockers(organization_id,invoice_id,category,description)
    select organization_id,id,category,'Review the existing invoice hold: ' || replace(workflow_status,'_',' ') || '.'
      from legacy returning *
)
insert into public.invoice_activity(organization_id,invoice_id,event_type,description)
  select organization_id,invoice_id,'existing_hold',description from added;
