create function public.review_communication(org uuid,invoice uuid,message uuid,expected_revision text,choice jsonb)
returns void language plpgsql security definer set search_path='' as $$
declare
  target public.invoices%rowtype;
  analysis public.communication_analyses%rowtype;
  direction_value text;
  kind text := choice->>'kind';
  reviewer_note text := btrim(choice->>'note');
  cmd jsonb;
  issue_id uuid;
begin
  perform 1 from public.organization_memberships where organization_id=org and user_id=auth.uid() for share;
  if not found then raise exception 'Workspace access required' using errcode='42501'; end if;
  select * into target from public.invoices where organization_id=org and id=invoice for update;
  if not found then raise exception 'Invoice unavailable' using errcode='42501'; end if;
  select * into analysis from public.communication_analyses where organization_id=org and invoice_id=invoice and communication_id=message for update;
  if not found then raise exception 'Communication unavailable' using errcode='42501'; end if;
  if analysis.state in ('confirmed','dismissed') then
    if choice=analysis.decision and analysis.reviewed_by=auth.uid() then return; end if;
    raise exception 'This communication was already reviewed' using errcode='40001';
  end if;
  if target.version::text is distinct from expected_revision then
    raise exception 'Invoice changed. Reload the review.' using errcode='40001'; end if;
  if jsonb_typeof(choice) is distinct from 'object' or kind is null or kind not in ('dismiss','record_only','promise','blocker') or
    exists(select 1 from jsonb_each(choice) f where jsonb_typeof(f.value)<>'string') then
    raise exception 'Invalid review decision' using errcode='22023'; end if;
  select direction into direction_value from public.communication_events where organization_id=org and id=message;
  if kind in ('promise','blocker') and (analysis.state<>'ready' or direction_value<>'inbound') then
    raise exception 'Review an analyzed incoming reply before applying a workflow change' using errcode='22023'; end if;
  case kind
    when 'promise' then
      if choice - array['kind','date','note'] <> '{}'::jsonb or not(choice ?& array['date','note']) or
        length(reviewer_note) not between 1 and 500 or analysis.degraded or
        (analysis.result->>'classification') is distinct from 'payment_promised' or
        (analysis.result->'requires_human_review') is distinct from 'false'::jsonb or
        (analysis.result->'date_ambiguity') is distinct from 'false'::jsonb or
        analysis.result->>'promised_payment_date' is null or
        (analysis.result->>'promised_amount_minor' is not null and
          (analysis.result->>'promised_amount_minor',analysis.result->>'currency') is distinct from
          (target.outstanding_amount_minor::text,target.currency)) or target.outstanding_amount_minor<>analysis.balance_at_analysis then
        raise exception 'A grounded full-balance promise is required' using errcode='22023'; end if;
      cmd:=jsonb_build_object('kind','confirm_promise','date',choice->>'date');
    when 'blocker' then
      if choice - array['kind','category','note'] <> '{}'::jsonb or not(choice ?& array['category','note']) or
        length(reviewer_note) not between 1 and 500 or choice->>'category' not in
        ('dispute','payment_claim','reply_review','missing_po','invoice_copy','unclear_promise','other') then
        raise exception 'Choose a review category and enter a short note' using errcode='22023'; end if;
      select id into issue_id from public.invoice_blockers where organization_id=org and invoice_id=invoice
        and category=choice->>'category' and resolved_at is null;
      if issue_id is null then
        cmd:=jsonb_build_object('kind','open_blocker','category',choice->>'category','note',reviewer_note);
      end if;
    else
      if choice - 'kind' <> '{}'::jsonb then raise exception 'Unexpected review fields' using errcode='22023'; end if;
  end case;

  if cmd is not null then
    perform public.change_invoice_workflow(org,invoice,expected_revision,gen_random_uuid(),cmd);
    -- Reviewing old mail is not a new customer contact.
    update public.invoices set last_communication_at=target.last_communication_at,unanswered_followups=target.unanswered_followups where id=invoice;
    if kind='promise' then
      update public.payment_promises set source_communication_id=message where invoice_id=invoice and status='confirmed';
    else
      update public.invoice_blockers set source_communication_id=message where invoice_id=invoice and category=choice->>'category' and resolved_at is null;
    end if;
  else
    update public.invoices set version=version+1,updated_at=now() where id=invoice;
  end if;
  update public.communication_analyses set state=case when kind='dismiss' then 'dismissed' else 'confirmed' end,
    decision=choice,reviewed_at=now(),reviewed_by=auth.uid()
    where organization_id=org and invoice_id=invoice and communication_id=message;
  insert into public.invoice_activity(organization_id,invoice_id,actor_id,event_type,description,occurred_at)
    values(org,invoice,auth.uid(),'communication.reviewed','Email review: ' || replace(kind,'_',' ') || '.',clock_timestamp());
  insert into public.audit_events(organization_id,actor_id,event_type) values(org,auth.uid(),'communication.reviewed');
end;
$$;
revoke all on function public.review_communication(uuid,uuid,uuid,text,jsonb) from public,anon,authenticated;
grant execute on function public.review_communication(uuid,uuid,uuid,text,jsonb) to authenticated;
