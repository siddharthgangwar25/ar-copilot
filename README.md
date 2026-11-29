# AR Copilot

AR Copilot helps small B2B teams manage accounts receivable. Sign in to an organization, preview and commit an invoice CSV, then browse invoices and view balances and aging by currency.

## Run locally

Install Node.js 24 LTS with npm and start Docker with Linux containers. The repository pins the tested Node version in `.nvmrc`. An internet connection is needed for the first package, container image and browser downloads. All application and database services run locally.

From the repository root, install the locked packages and copy the local environment template.

```sh
npm ci
cp .env.example .env.local
```

In PowerShell, use `Copy-Item .env.example .env.local` for the copy step. Keep an existing `.env.local` when upgrading.

Create the project's Docker network once per Docker engine. The bridge requests loopback binding. On the tested Windows Docker Desktop installation, Docker still reported wildcard listeners. Run this development stack on a trusted local network and stop it when finished.

```sh
npm run db:network
```

Start the stack. For an upgrade from Milestone 0, stop any running project stack first with `npm run db:stop` so the updated local Auth configuration takes effect. The migration and seed commands also work on an existing local database and preserve its data.

```sh
npm run db:start
npm run db:migrate
npm run db:seed
npx supabase status
```

Copy the local **Publishable** key (`sb_publishable_…`) into `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` and the local **Secret** key (`sb_secret_…`) into `SUPABASE_SECRET_KEY` in the ignored `.env.local`. The Next.js server uses the secret only to store validated analysis results. Keep `AR_AI_PROVIDER=mock` for local development. Restart Next.js after changing the environment file.

```sh
npm run dev
```

Open AR Copilot, select **Open workspace**, enter a demo email, then enter the six-digit code from the newest message for that address in the local inbox. Codes expire after ten minutes. A new synthetic email can sign in and create its first organization. [AR Copilot](http://127.0.0.1:3000) · [Local inbox](http://127.0.0.1:54324)

| Demo email            | Workspace         |
| --------------------- | ----------------- |
| `lena@linden.example` | Linden Studio     |
| `sam@harbor.example`  | Harbor Consulting |

Each account sees its own workspace and settings. Sign out before trying the other account. The local inbox shows messages for both fixtures, so access to it grants access to the demo accounts. The API uses port 54321 and PostgreSQL uses 54322. The public health route checks the web process independently of the database. [Supabase Studio](http://127.0.0.1:54323) · [Server health](http://127.0.0.1:3000/api/health)

Stop the web server with Ctrl+C. Run `npm run db:stop` to stop Supabase and preserve its local data. Use synthetic data in this workspace.

## Try an invoice import

1. Open **Imports** in an empty workspace and download the example CSV. Select the file and use the default column mapping, comma delimiter, English number format and ISO dates.
2. Keep the source identifier `csv` and enter the time the export reported its balances. For the example, use **3 November 2026 at 12:00** in your local time zone.
3. Select **Preview import**. Check the customer, invoice, dates and amounts, then select **Commit import**. The dashboard shows **EUR 150.00** outstanding, matching the Linden Studio seed. Open **Invoices** to inspect `LS-001`.
4. Preview the same file again with the same source and snapshot. It shows one unchanged row. For a partial payment, change the outstanding amount to `78.53` and supply a later snapshot. The next commit updates the same invoice.

To try the same example in the seeded Linden Studio workspace, set the source to `demo` and map the optional `external_invoice_id` column. The preview then matches its existing invoice.

For a Milestone 1 checkout, run `npm ci`, start Supabase, then run `npm run db:migrate` and `npm run db:seed` before starting Next.js. The seed adds verification times to the original synthetic balances. [Example CSV](public/examples/linden-invoices.csv) · [Import formats and reconciliation rules](docs/invoice-import.md)

## Try the action queue

For an existing Milestone 2 checkout, start Supabase and run `npm run db:migrate` before starting the app. Open **Action queue** and select **Human review** to see which existing invoices need a fresh balance or a customer contact.

To try an eligible follow-up, import a synthetic overdue invoice with a current snapshot and a valid customer email in an empty workspace. Open the invoice from **Follow-ups**, confirm a full-balance promise for tomorrow and check **Waiting**. Record a dispute to see it in **Human review**. The invoice history records each change. [Workflow and priority rules](docs/action-queue.md)

## Try an email review

On an open invoice with a recently verified balance, select **Record or review email**. Paste `Wir zahlen morgen.`, enter a recent message time, choose **From customer** and **German**, then select **Analyze email**. Inspect the quoted evidence and proposed date. The invoice stays in human review until a member saves a decision. Choose **Confirm full-balance promise**, enter a reviewer note, and save. The invoice should now be waiting on that promise.

Try `Hopefully we will pay next week.` to see an ambiguous suggestion. A member can record a clarification issue or dismiss it. A claimed payment creates a verification issue when confirmed by the reviewer. [Communication review and evaluation](docs/communication-review.md)

## Verify a checkout

```sh
npm run format:check
npm run lint
npm run typecheck
npm test
npm run eval
npm run build
npx playwright install chromium
npm run test:e2e
npm run db:config
npm run test:db
```

Vitest runs the unit suite. The Chromium tests start the production build on port 3100, sign in through local Mailpit, check both demo users' access, and create one synthetic user and organization per run. Build first and leave port 3100 free. On Linux, `npx playwright install --with-deps chromium` also installs browser system packages. Browser and pgTAP tests require the seeded local stack.

Use `npm run format` to format source files. To preview the production build interactively, stop the dev server, run `npm run build`, then `npm start`. GitHub Actions runs the checks on pushes and pull requests and replays migrations against the runner's disposable database.

## Repository map

| Path                               | Responsibility                                                          |
| ---------------------------------- | ----------------------------------------------------------------------- |
| `src/app/`                         | Next.js App Router pages, layouts and HTTP routes                       |
| `src/components/`, `src/features/` | Shared UI and feature-specific presentation                             |
| `src/domain/`, `src/services/`     | Deterministic rules and application use cases                           |
| `src/lib/`                         | Database, authentication, AI and integration adapters                   |
| `supabase/`                        | Local stack configuration, migrations, seed file and database tests     |
| `tests/`, `evals/`                 | Unit, integration and browser tests, plus space for evaluation fixtures |
| `docs/`                            | Development workflows                                                   |

The reserved module directories follow the implementation plan. The progress log records milestone boundaries, technical decisions and verification results. [Database workflow](docs/database.md) · [Implementation plan](IMPLEMENTATION_PLAN.md) · [Progress](PROGRESS.md)

## Tool references

The web scaffold uses the App Router and the Tailwind PostCSS plugin. [Next.js installation](https://nextjs.org/docs/app/getting-started/installation) · [Tailwind CSS with Next.js](https://tailwindcss.com/docs/installation/framework-guides/nextjs)

The test configuration uses Vitest and Playwright's managed browser. [Vitest guide](https://vitest.dev/guide/) · [Playwright CI guide](https://playwright.dev/docs/ci)
