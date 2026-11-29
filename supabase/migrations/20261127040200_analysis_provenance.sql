-- Provider results and reported usage are server-owned. Members may submit and
-- review correspondence, but cannot impersonate an extraction provider.
create or replace function public.finish_communication_analysis(org uuid,invoice uuid,message uuid,extraction jsonb,
  fallback boolean, model_used text,tokens_in integer,tokens_out integer)
returns void language plpgsql security invoker set search_path='' as $$
declare original public.communication_events%rowtype;
begin
  select e.* into original from public.communication_events e join public.organization_memberships m
    on m.organization_id=e.organization_id and m.user_id=e.created_by
    join public.invoice_communications l on l.organization_id=e.organization_id and l.communication_id=e.id
    where l.invoice_id=invoice and e.organization_id=org and e.id=message;
  if not found then raise exception 'Analysis unavailable' using errcode='42501'; end if;
  if jsonb_typeof(extraction) is distinct from 'object' or length(extraction::text)>12000 or
    nullif(btrim(extraction->>'evidence_quote'),'') is null or strpos(original.sanitized_body,extraction->>'evidence_quote')=0 or
    not (extraction ?& array['classification','summary','promised_payment_date','promised_amount_minor','currency',
    'blocker_category','blocker_description','secondary_classifications','date_ambiguity','requires_human_review']) then
    raise exception 'Invalid analysis evidence' using errcode='22023'; end if;
  update public.communication_analyses set state=case when state='pending' then 'ready' else state end,result=extraction,degraded=fallback,
    model=model_used,input_tokens=tokens_in,output_tokens=tokens_out
    where organization_id=org and invoice_id=invoice and communication_id=message and result is null;
end;
$$;
revoke all on function public.finish_communication_analysis(uuid,uuid,uuid,jsonb,boolean,text,integer,integer) from public,anon,authenticated;
grant execute on function public.finish_communication_analysis(uuid,uuid,uuid,jsonb,boolean,text,integer,integer) to service_role;
