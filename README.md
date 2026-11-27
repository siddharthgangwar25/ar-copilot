# AR Copilot

AR Copilot helps small B2B teams manage accounts receivable. The current application supports email sign-in, creating a first organization, and opening a workspace according to the signed-in user's membership.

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

Copy the **Publishable** key (`sb_publishable_…`) from the status output into `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` in `.env.local`. The URL in the template points to the local API. Start the app after saving the file.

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

## Verify a checkout

```sh
npm run format:check
npm run lint
npm run typecheck
npm test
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
