# Local database workflow

Run commands from the repository root with Docker running. Create the development network once with `npm run db:network` as described in the README. The package scripts use the lockfile's Supabase CLI v3 and its local database target. A Supabase account is unnecessary.

## Start and inspect

```sh
npm run db:config
npm run db:start
npx supabase migration list
```

The first start creates the project's local database, applies versioned SQL from `supabase/migrations/` in timestamp order and runs `supabase/seed.sql`. The foundation migration restricts schema creation privileges for API clients. The seed file is empty of data until the organization schema exists. If needed for later client development, find the local publishable key with `npx supabase status`. Keep generated credentials in ignored local files.

## Change the schema

1. Create a migration with `npx supabase migration new descriptive_name`.
2. Edit the new SQL file. Add corresponding assertions under `supabase/tests/database/`.
3. Run `npm run db:migrate` to apply pending migrations to the running local database.
4. Run `npm run test:db` to execute the pgTAP assertions.
5. Before committing, replay the entire history on a disposable local database. **`npm run db:reset` erases the project's local database contents**, reapplies migrations and runs the seed. Run `npm run test:db` again.

Keep applied migrations in version control. Use a new migration for subsequent changes. End the session with `npm run db:stop`.

The CLI's local development and migration guides describe the underlying commands. [Local Supabase](https://supabase.com/docs/guides/local-development/cli/getting-started) · [Database migrations](https://supabase.com/docs/guides/deployment/database-migrations)
