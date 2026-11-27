# Local database workflow

Run commands from the repository root with Docker running. Create the development network once with `npm run db:network` as described in the README. The package scripts use the lockfile's Supabase CLI v3 and its local database target. A Supabase account is unnecessary.

## Start and inspect

```sh
npm run db:config
npm run db:start
npx supabase migration list
```

The first start creates the project's local database, applies versioned SQL from `supabase/migrations/` in timestamp order and runs `supabase/seed.sql`. To upgrade an existing local database, run `npm run db:migrate` then `npm run db:seed`. The seed runs atomically and preserves existing rows on replay. Each demo account has a separate organization, customer and invoice.

## Organization access

The app verifies the signed-in user on the server. Queries use the publishable key and that user's session. PostgreSQL permits authenticated clients to read their own membership rows. Policies on organizations, customers, invoices and audit events use those memberships to filter rows. A composite foreign key keeps each invoice and customer in the same organization.

The `create_first_organization` operation uses the authenticated user ID and serializes requests for that user. It creates the organization, owner membership and audit event in a single transaction. Repeated calls return the existing membership's organization.

Invoice imports use separate preview and commit operations. The commit checks membership and preview ownership, locks the organization, checks invoice versions and applies the entire batch in a transaction. Workspace members can read their organization's import history. The reporting views use invoker security so reads inherit the underlying tenant policies.

After changing the public schema, regenerate `src/lib/db/database.types.ts` with `npx supabase gen types typescript --schema public --agent no` and format the result. Invoice and preview queries return decimal strings for monetary values. PostgreSQL sums minor units with exact numeric arithmetic and the web application formats them with `BigInt`.

## Change the schema

1. Create a migration with `npx supabase migration new descriptive_name`.
2. Edit the new SQL file. Add corresponding assertions under `supabase/tests/database/`.
3. Run `npm run db:migrate` to apply pending migrations to the running local database.
4. Run `npm run test:db` to execute the pgTAP assertions.
5. Before committing, replay the entire history on a disposable local database. **`npm run db:reset` erases the project's local database contents**, reapplies migrations and runs the seed. Run `npm run test:db` again.

Keep applied migrations in version control. Use a new migration for subsequent changes. End the session with `npm run db:stop`.

The CLI's local development and migration guides describe the underlying commands. [Local Supabase](https://supabase.com/docs/guides/local-development/cli/getting-started) · [Database migrations](https://supabase.com/docs/guides/deployment/database-migrations)
