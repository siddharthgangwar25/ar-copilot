create or replace function public.change_invoice_workflow(org uuid, invoice uuid, expected_revision text, request uuid, change jsonb)
returns void language plpgsql security definer set search_path='' as $$
declare
  actor uuid := auth.uid();
  row_data public.invoices%rowtype;
  receipt public.invoice_activity%rowtype;
  issue public.invoice_blockers%rowtype;
  kind text := change->>'kind';
  target_date date;
  details text := btrim(change->>'note');
  selected_category text := change->>'category';
  summary text;
  local_today date;
  required_keys text[];
begin
  perform 1 from public.organization_memberships where organization_id=org and user_id=actor for share;
  if not found then raise exception 'Workspace access required' using errcode='42501'; end if;
  select * into row_data from public.invoices where organization_id=org and id=invoice for update;
  if not found then raise exception 'Invoice unavailable' using errcode='42501'; end if;

  if request is null or jsonb_typeof(change) is distinct from 'object' then
    raise exception 'Invalid workflow request' using errcode='22023'; end if;
  select * into receipt from public.invoice_activity where invoice_id=invoice and request_id=request;
  if found then
    if receipt.actor_id=actor and receipt.command=change then return; end if;
    raise exception 'Request already used' using errcode='22023';
  end if;
  if expected_revision is distinct from row_data.version::text then
    raise exception 'Invoice changed. Reload before saving.' using errcode='40001'; end if;

  required_keys := case
    when kind in ('confirm_promise','snooze') then array['kind','date']
    when kind='open_blocker' then array['kind','category','note']
    when kind='resolve_blocker' then array['kind','blocker','note']
    when kind='confirm_payment' then array['kind','note']
    when kind in ('cancel_promise','resume','log_followup') then array['kind']
    end;
  if required_keys is null or not (change ?& required_keys) or change - required_keys <> '{}'::jsonb
    or exists(select 1 from jsonb_each(change) f where jsonb_typeof(f.value)<>'string') then
    raise exception 'Invalid workflow fields' using errcode='22023'; end if;
  if change ? 'note' and length(details) not between 1 and 500 then
    raise exception 'Enter a note of 1 to 500 characters' using errcode='22023'; end if;
  if row_data.payment_status in ('paid','void') or row_data.outstanding_amount_minor=0 then
    raise exception 'Invoice already settled or void' using errcode='22023'; end if;
  select (now() at time zone timezone)::date into local_today from public.organizations where id=org;
  if change ? 'date' then
    if (change->>'date') !~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}$' then
      raise exception 'Invalid calendar date' using errcode='22023'; end if;
    target_date := (change->>'date')::date;
  end if;

  case kind
    when 'confirm_promise' then
      if exists(select 1 from public.payment_promises where invoice_id=invoice and status='confirmed') then
        raise exception 'Cancel the existing promise first' using errcode='22023'; end if;
      if row_data.payment_status='unknown' or row_data.last_verified_at is null or
        (row_data.last_verified_at at time zone (select timezone from public.organizations where id=org))::date not between local_today-7 and local_today then
        raise exception 'Verify the balance before recording a full promise' using errcode='22023'; end if;
      insert into public.payment_promises(organization_id,invoice_id,promised_date,promised_amount_minor,status,confirmed_by)
        values(org,invoice,target_date,row_data.outstanding_amount_minor,'confirmed',actor);
      summary:=format('Confirmed full-balance promise for %s (%s minor units, %s).',target_date,row_data.outstanding_amount_minor,row_data.currency);
    when 'cancel_promise' then
      update public.payment_promises set status='cancelled',ended_at=now() where invoice_id=invoice and status='confirmed';
      if not found then raise exception 'No current promise' using errcode='22023'; end if;
      summary:='Cancelled the payment promise.';
    when 'snooze' then
      if target_date<=local_today then raise exception 'Choose a future resume date' using errcode='22023'; end if;
      row_data.snoozed_until:=target_date;
      summary:=format('Snoozed follow-up until %s.',target_date);
    when 'resume' then
      if row_data.snoozed_until is null then raise exception 'No snooze to resume' using errcode='22023'; end if;
      row_data.snoozed_until:=null;
      summary:='Resumed follow-up.';
    when 'open_blocker' then
      if selected_category not in ('dispute','payment_claim','reply_review','missing_po','invoice_copy','unclear_promise','other') then
        raise exception 'Invalid blocker category' using errcode='22023'; end if;
      insert into public.invoice_blockers(organization_id,invoice_id,category,description) values(org,invoice,selected_category,details);
      summary:=format('Opened %s: %s',replace(selected_category,'_',' '),details);
    when 'resolve_blocker' then
      select * into issue from public.invoice_blockers where organization_id=org and invoice_id=invoice
        and id=(change->>'blocker')::uuid and resolved_at is null;
      if not found then raise exception 'Open issue unavailable' using errcode='22023'; end if;
      if issue.category='payment_claim' and (row_data.last_verified_at is null or row_data.last_verified_at<issue.created_at) then
        raise exception 'Verify the balance after the claim before resolving it' using errcode='22023'; end if;
      update public.invoice_blockers set resolved_at=now() where id=issue.id;
      summary:=format('Resolved %s: %s',replace(issue.category,'_',' '),details);
    when 'log_followup' then
      row_data.last_followup_at:=now();
      row_data.unanswered_followups:=row_data.unanswered_followups+1;
      summary:='Recorded a follow-up sent externally.';
    when 'confirm_payment' then
      update public.invoices set payment_status='paid',outstanding_amount_minor=0,last_verified_at=clock_timestamp(),
        version=version+1,updated_at=now() where id=invoice;
      summary:='Manually confirmed full payment against payment records: ' || details;
  end case;

  if kind<>'confirm_payment' then
    if kind='confirm_promise' or (kind='open_blocker' and selected_category<>'other') then
      row_data.unanswered_followups:=0;
      row_data.last_communication_at:=now();
    elsif kind='log_followup' then
      row_data.last_communication_at:=now();
    end if;
    update public.invoices set
      workflow_status=case
        when exists(select 1 from public.invoice_blockers where invoice_id=invoice and category='dispute' and resolved_at is null) then 'disputed'
        when exists(select 1 from public.invoice_blockers where invoice_id=invoice and category='payment_claim' and resolved_at is null) then 'awaiting_verification'
        when exists(select 1 from public.invoice_blockers where invoice_id=invoice and resolved_at is null) then 'blocked'
        when row_data.snoozed_until>local_today then 'snoozed'
        when exists(select 1 from public.payment_promises where invoice_id=invoice and status='confirmed' and promised_date>=local_today) then 'waiting_for_promise'
        else 'active' end,
      snoozed_until=row_data.snoozed_until,last_followup_at=row_data.last_followup_at,last_communication_at=row_data.last_communication_at,
      unanswered_followups=row_data.unanswered_followups,version=version+1,updated_at=now() where id=invoice;
  end if;
  insert into public.invoice_activity(organization_id,invoice_id,actor_id,event_type,description,request_id,command,occurred_at)
    values(org,invoice,actor,kind,summary,request,change,clock_timestamp());
  insert into public.audit_events(organization_id,actor_id,event_type) values(org,actor,'invoice.' || kind);
end;
$$;
revoke all on function public.change_invoice_workflow(uuid,uuid,text,uuid,jsonb) from public,anon,authenticated;
grant execute on function public.change_invoice_workflow(uuid,uuid,text,uuid,jsonb) to authenticated;
