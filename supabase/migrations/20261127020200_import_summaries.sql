create view public.import_summaries with (security_invoker=true) as
select b.id,b.organization_id,b.created_by,b.source,b.snapshot_at,b.created_at,b.committed_at,
  count(*)::int as total,
  count(*) filter(where disposition='insert')::int as inserted,
  count(*) filter(where disposition='update')::int as updated,
  count(*) filter(where disposition='refresh')::int as refreshed,
  count(*) filter(where disposition='unchanged')::int as unchanged,
  count(*) filter(where disposition='review')::int as review
from public.import_batches b join public.import_rows r on r.batch_id=b.id group by b.id;
revoke all on public.import_summaries from public,anon,authenticated;
grant select on public.import_summaries to authenticated;
