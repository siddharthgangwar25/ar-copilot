# AR Copilot progress

## Milestone tracker

| Milestone                               | Status                                                    |
| --------------------------------------- | --------------------------------------------------------- |
| 0 · Project foundation                  | Complete                                                  |
| 1 · Authentication and database         | Implemented and locally verified. Ready for human review. |
| 2 · Invoice import and dashboard        | Next, pending review of Milestone 1                       |
| 3 · Action queue and workflow engine    | Planned                                                   |
| 4 · AI communication intelligence       | Planned                                                   |
| 5 · Drafting and approval               | Planned                                                   |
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

## Limitations and next review

- Hosted GitHub Actions execution is pending the first push. Verification so far used a local Windows machine with Linux containers.
- The Docker bridge requests localhost binding, but Docker Desktop reported wildcard port listeners on the test machine. Use a trusted development network. The local stack was stopped after verification.
- Authentication was verified with local email capture. The shared development inbox can read both demo codes. Hosted email delivery and team invitations are outside this milestone.
- Customer and invoice tables are read-only for application users. Review Milestone 1 before starting Milestone 2, invoice import and dashboard.
