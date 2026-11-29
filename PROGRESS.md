# AR Copilot progress

## Milestone tracker

| Milestone                               | Status                                                    |
| --------------------------------------- | --------------------------------------------------------- |
| 0 · Project foundation                  | Complete                                                  |
| 1 · Authentication and database         | Complete                                                  |
| 2 · Invoice import and dashboard        | Complete                                                  |
| 3 · Action queue and workflow engine    | Complete                                                  |
| 4 · AI communication intelligence       | Implemented and locally verified. Ready for human review. |
| 5 · Drafting and approval               | Next, pending review of Milestone 4                       |
| 6 · Pilot readiness                     | Planned                                                   |
| 7 · First integrations and monetization | Gated on pilot feedback                                   |

## Foundation delivered on 2026-11-27

- The initial repository contained the specification and agent instructions. The application now serves a local home page and a public liveness response. Both work without credentials or a database connection.
- npm scripts cover development, production builds, formatting, linting, route type generation, TypeScript checks and all three test suites. The lockfile also includes native dependencies for Linux CI.
- Local Supabase has a project-specific configuration, a replayable baseline migration, a seed entry point and pgTAP tests. The migration restricts creation of objects in the public schema by anonymous and authenticated API roles.
- The README and database guide cover installation, startup, shutdown, configuration, migrations and verification. The GitHub Actions workflow runs on pushes and pull requests using a disposable database.

## Foundation decisions

- Use a single strict TypeScript Next.js App Router application. Reserve directories for presentation, domain rules, services and adapters. Add UI and provider libraries with the features that use them.
- Pin Node 24 LTS and use npm's lockfile for reproducibility. TypeScript 6.0 is compatible with the selected TypeScript ESLint parser. ESLint 10 uses the official Next.js plugin directly for its recommended and Core Web Vitals rules.
- Serve system fonts locally. Next.js development leaves the project-owned agent instructions under source control.
- Use PostgreSQL 17 through the project-local Supabase CLI. Enable the database, API, Auth service, Studio and local mail capture. Application sign-in and organization data belong to Milestone 1.
- Keep liveness independent of downstream services. Database migration replay and role assertions run separately against PostgreSQL.

## Foundation verification

A clean checkout of the staged files passed `npm ci`, formatting, lint, type checking, Vitest, production build, Chromium and Supabase config validation. npm reported zero known vulnerabilities during that install.

| Check                                               | Result                                                                                                               |
| --------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------- |
| Prettier and ESLint                                 | Passed, zero lint warnings                                                                                           |
| Next.js route type generation and strict TypeScript | Passed                                                                                                               |
| Vitest                                              | 1 unit test passed                                                                                                   |
| Production build                                    | Passed. Static home page and dynamic health route.                                                                   |
| Development server                                  | Home and health requests returned HTTP 200                                                                           |
| Playwright                                          | 1 Chromium test passed against the production server                                                                 |
| Supabase                                            | Config validated, stack started, migration listed, pending-migration check passed, reset replayed migration and seed |
| pgTAP                                               | 2 role assertions passed before and after reset                                                                      |

## Authentication and database delivered on 2026-11-27

- Users sign in with a one-time email code and sign out of the current session. A new user can create a first organization. Existing members can choose among their workspaces. Each workspace shows the user's role and the organization's language, currency and time zone.
- Local Supabase Auth handles expiring codes and rate limits. The Next.js proxy refreshes sessions, and server actions persist HTTP-only, same-site cookies. Protected reads verify the user with Auth. The app connects with the publishable key and the user's session.
- The migration creates organizations, memberships, customers, invoices and audit events. Every table has RLS. Memberships govern reads, a composite foreign key enforces invoice/customer tenant consistency, and clients have no direct table writes. Initial workspace creation inserts the organization, owner membership and audit record atomically and reuses the result on retry.
- The synthetic fixtures contain Linden Studio and Harbor Consulting, each with a separate Auth identity, owner, customer and invoice. Existing local databases can apply the migration and rerun the seed without a reset. The README covers both demo accounts and local mail capture.
- Added the official Supabase SSR and JavaScript SDKs for session handling and typed database access. Zod validates form inputs, identifiers, configuration and returned records. [Supabase SSR](https://supabase.com/docs/guides/auth/server-side/creating-a-client) · [Email code sign-in](https://supabase.com/docs/guides/auth/auth-email-passwordless) · [Row Level Security](https://supabase.com/docs/guides/database/postgres/row-level-security)

## Milestone 1 verification

A clean `npm ci` succeeded with the committed lockfile and reported zero known vulnerabilities.

| Check                                                    | Result                                                                                                              |
| -------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------- |
| Formatting, ESLint, route type generation and TypeScript | Passed                                                                                                              |
| Production build                                         | Passed                                                                                                              |
| Vitest                                                   | 3 passed                                                                                                            |
| pgTAP                                                    | 20 assertions passed on the upgraded local database and on a separate database after full migration and seed replay |
| Playwright                                               | 4 passed against the production build with real local Auth and Mailpit                                              |

Both demo users signed in, opened their own organization, and received a not-found page when requesting the other organization's URL. After sign-out the protected route redirected to sign-in. A new synthetic user created a workspace and returned to it as owner. The database tests also verified customer and invoice isolation, denied anonymous reads, and checked that a repeated creation request produces one audit event.

## Invoice import and dashboard delivered on 2026-11-27

- Workspace members can upload UTF-8 CSVs, select number and date formats, map columns and review normalized invoice rows. The preview shows row-level errors, matching conflicts and the planned changes. Only the uploader can commit a valid preview.
- A transaction applies the accepted batch, records its receipt and writes an audit event. The organization lock, invoice versions and snapshot timestamps protect concurrent and repeated imports. Reconciliation preserves omitted invoices and existing workflow statuses.
- Workspace overview displays outstanding and overdue balances and aging bands per currency, overdue counts, unverified counts and the latest verification time. Members can browse the paginated register and open an invoice with its customer, verified amounts and source identity.
- CSV Parse handles quoted and multiline input. PostgreSQL computes aging from organization-local dates and aggregates the full register. Financial values cross JSON as decimal strings and are formatted using `BigInt`. Recharts receives scaled bar lengths for display. [Import guide](docs/invoice-import.md) · [Synthetic CSV](public/examples/linden-invoices.csv)

## Milestone 2 verification

A clean `npm ci` installed the locked dependencies and reported zero known vulnerabilities.

| Check                                                       | Result                                                                                                              |
| ----------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------- |
| Formatting, lint, strict type checking and production build | Passed                                                                                                              |
| Vitest                                                      | 15 tests passed, including exact currency conversion, mapping, dates, invalid rows and upload limits                |
| pgTAP                                                       | 55 assertions passed on the upgraded database and after full migration and seed replay in a separate local database |
| Chromium                                                    | 5 tests passed against the production build, local Auth and PostgreSQL                                              |

The Linden seed and equivalent CSV produced **EUR 150.00** outstanding. Repeating the CSV preserved the invoice and its version. In the browser, a 100-row import updated one balance to EUR 78.53 and added 99 invoices at EUR 1.01, yielding **EUR 178.52**. Database tests also covered a 5,000-row commit, ambiguous matches, atomic rejection of a changed preview, partial payments, missing rows, mixed currencies and sums above JavaScript's safe integer range.

## Action queue and workflow engine delivered on 2026-11-27

- Members see ranked follow-ups, human-review items, waiting invoices and closed invoices. The dashboard shows the five highest-priority actions, the actionable count and confirmed promises due in the next seven days. Every recommendation has a reason.
- The deterministic engine evaluates payment status, balance freshness, recipient identity, confirmed promises, disputes, other blockers, snoozes and recorded contact against one organization-local calendar day. Review issues stay visible while follow-up is on hold. [Workflow rules and policy defaults](docs/action-queue.md)
- Members can record or cancel one full-balance promise, open and resolve independent blockers, snooze or resume an invoice, log an externally sent follow-up and confirm a verified full payment. Claimed payments require verification. Both CSV reconciliation and manual settlement close the workflow and retire active holds.
- The invoice version, row lock and request identifier protect concurrent writes and retries. Workflow changes, invoice activity and audit entries commit together. Existing invoices receive an opening timeline entry. Pre-existing holds without details require explicit review.

## Milestone 3 verification

| Check                                                                           | Result                                                                                                                  |
| ------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------- |
| Formatting, lint, route type generation, strict TypeScript and production build | Passed                                                                                                                  |
| Vitest                                                                          | 41 passed, including date boundaries, hold precedence, currency weights, score cap, stale balances, and missed promises |
| pgTAP                                                                           | 92 assertions passed on the upgraded database and after a clean migration and seed replay                               |
| Chromium                                                                        | 6 passed against local Auth, PostgreSQL and the production build                                                        |

The browser test imported a verified overdue invoice, found it by customer, confirmed and cancelled a promise, snoozed and resumed follow-up, resolved a dispute, and checked that a missed promise generated a different recommendation. Explicit payment verification moved the invoice to Closed and recorded the receipt in its timeline.

## Communication intelligence delivered on 2026-11-29

- Members can paste an English or German email on an invoice, inspect the original text and evidence, and confirm, correct or dismiss a suggested workflow update. Pending inbound replies suppress routine reminders until reviewed. Claimed payments require independent verification.
- A provider-independent extraction interface supports the local mock and an opt-in OpenAI adapter. Zod validates output, quoted evidence must exist in the source, and deterministic checks govern dates, currencies and exact amounts. Failed extraction routes the original email to human review. [Setup, limits and evaluation](docs/communication-review.md)
- Tenant-aware foreign keys, row-level security, a server-only result writer and version checks protect the review. Confirmation atomically links the message to the resulting promise or blocker. Daily quotas and reservation IDs bound provider requests.

## Milestone 4 verification

| Check                                                                            | Result                                                                                     |
| -------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------ |
| Formatting, lint, strict TypeScript, Supabase configuration and production build | Passed                                                                                     |
| Vitest                                                                           | 65 tests passed                                                                            |
| pgTAP                                                                            | 125 assertions passed on the upgraded database and after a clean migration and seed replay |
| Chromium                                                                         | 7 end-to-end tests passed against local Auth and PostgreSQL                                |
| Bilingual mock evaluation                                                        | 3 checks passed across 159 labeled synthetic messages                                      |

On the 72 held-out messages, the mock achieved classification macro F1 of 1.00, matched all 9 labeled dates, grounded 72 of 72 evidence quotes, and routed all 62 required reviews. It produced zero false clear promises. The browser test confirmed a German promise, dismissed an ambiguous English reply and preserved the invoice balance after a claim of payment. The optional external adapter was exercised with simulated HTTP responses. Paid API usage was zero.

## Limitations and next review

- Hosted CI passed for Milestone 2. Milestone 3 verification used the local Windows development environment, Linux containers and a separate clean database. [Milestone 2 CI run](https://github.com/siddharthgangwar25/ar-copilot/actions/runs/46037534801)
- The Docker bridge requests localhost binding, but Docker Desktop reported wildcard port listeners on the test machine. Use a trusted development network. The local stack was stopped after verification.
- Authentication was verified with local email capture. The shared development inbox can read both demo codes. Hosted email delivery and team invitations are outside this milestone.
- Snapshot times are supplied by the importer. Ambiguous identities and conflicting snapshots block the entire batch and require correction before a new preview. Each CSV has a 5 MB and 5,000-row limit.
- The queue ranks all workspace invoices on the server when loaded. Large-register performance has not been benchmarked. Freshness and cooldown default to seven calendar days. A member records commitments, blockers and contact manually. Installment schedules require human review.
- Mock extraction supports a limited bilingual vocabulary. Live provider behavior and production accuracy remain unverified. Milestone 4 checks were run locally.
- Review Milestone 4 before starting Milestone 5, drafting and approval.
