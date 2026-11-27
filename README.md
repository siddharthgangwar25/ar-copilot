# AR Copilot

AR Copilot helps small B2B teams manage accounts receivable. Milestone 0 provides a local web application, a PostgreSQL development environment and automated checks. The home page and its server health link are the two application routes.

## Run locally

Install Node.js 24 LTS with npm and start Docker with Linux containers. The repository pins the tested Node version in `.nvmrc`. An internet connection is needed for the first package, container image and browser downloads. All application and database services run locally.

From the repository root, install the locked packages and copy the local environment template.

```sh
npm ci
cp .env.example .env.local
```

In PowerShell, use `Copy-Item .env.example .env.local` for the copy step. The template works as supplied. The web app and its tests require no keys.

Create the project's Docker network once per Docker engine. The bridge requests loopback binding. On the tested Windows Docker Desktop installation, Docker still reported wildcard listeners. Run this development stack on a trusted local network and stop it when finished.

```sh
npm run db:network
```

Start the stack and the development server.

```sh
npm run db:start
npm run dev
```

Open [AR Copilot](http://127.0.0.1:3000) and select **View server health**. A running web server returns HTTP 200 and `{"status":"ok"}`. The web process can also run independently of Docker. Inspect the local database in [Supabase Studio](http://127.0.0.1:54323). The local API uses port 54321, PostgreSQL uses 54322 and the development mail inbox uses 54324.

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

Vitest runs unit and application integration tests. The Chromium smoke test starts the production build on port 3100 and follows the home page's health link. Build before running it and leave port 3100 free. On Linux, `npx playwright install --with-deps chromium` also installs browser system packages. The database tests require the local stack started above.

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
