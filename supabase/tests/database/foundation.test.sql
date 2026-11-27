begin;

select plan(2);

select ok(
  not has_schema_privilege('anon', 'public', 'CREATE'),
  'Anonymous clients cannot create public schema objects'
);

select ok(
  not has_schema_privilege('authenticated', 'public', 'CREATE'),
  'Signed-in clients cannot create public schema objects'
);

select * from finish();
rollback;
