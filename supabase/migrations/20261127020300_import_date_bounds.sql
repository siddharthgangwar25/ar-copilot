-- The RPC also accepts normalized rows directly. Keep accepted SQL dates within
-- the same four-digit calendar range as the CSV parser and JSON projections.
alter table public.import_rows add constraint import_calendar_dates
  check (issue_date >= date '0001-01-01' and due_date <= date '9999-12-31');
alter table public.import_batches add constraint import_snapshot_calendar_range
  check (snapshot_at >= timestamptz '0001-01-01 00:00:00+00' and snapshot_at < timestamptz '10000-01-01 00:00:00+00');
