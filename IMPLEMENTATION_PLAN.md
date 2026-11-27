# AR Copilot — Product and Engineering Specification

Version: 1.0
Project type: Multi-tenant B2B SaaS
Development approach: Solo founder, AI-assisted development

## 1. Objective

Build a production-oriented accounts receivable copilot that helps small B2B businesses track outstanding invoices, understand payment delays, prioritize follow-ups, and prepare context-aware customer communications.

The application is an intelligence layer on top of existing accounting systems, not a replacement for accounting software.

Primary product promise:

"Know who to follow up with, why their invoice is unpaid, and exactly what to do next."

## 2. Target customer

Initial ideal customer profile:

- Digital marketing agencies.
- Software development agencies.
- IT consultancies.
- Creative studios.
- Professional service businesses.
- Approximately 5–30 employees.
- Approximately 20–200 invoices per month.
- No dedicated accounts receivable department.
- Currently tracking receivables using spreadsheets, accounting software and email.

Initial geographic focus: Germany and English-speaking European businesses.

Support English and German communication generation. Build the interface with internationalization in mind.

## 3. MVP scope

### P0 — Mandatory features

1. User authentication and organization management.
2. CSV invoice import with field mapping and validation.
3. Customer and invoice management.
4. Receivables dashboard and aging analysis.
5. Prioritized daily action queue.
6. Invoice-level communication timeline.
7. Manual email conversation ingestion.
8. AI-powered email classification.
9. Promised-payment-date extraction and tracking.
10. Payment blocker identification.
11. Context-aware email draft generation.
12. Human review, editing and approval.
13. Snooze and dispute management.
14. Manual payment confirmation and CSV reconciliation.
15. Activity and audit logging.
16. Demonstration workspace with synthetic data.

### P1 — After pilot validation

- Gmail or Outlook integration.
- One accounting software integration.
- SaaS subscription billing.
- Team invitations and collaboration.
- Internal daily email digest.
- Customer-specific communication preferences.
- Self-service onboarding.

### P2 — After product-market validation

- Payment arrival forecasting.
- Customer payment behavior analytics.
- Additional accounting integrations.
- Payment links supplied by the creditor.
- Accountant and bookkeeper dashboards.
- Opt-in automation of low-risk routine workflows, subject to additional legal and safety review.

### Explicit non-goals

Do not implement:

- Full accounting or bookkeeping software.
- Invoice creation and tax calculations.
- Bank account access.
- Payment processing or custody of funds.
- Autonomous debt collection.
- Legal threats or statutory interest calculations.
- Creditworthiness assessments.
- Multi-agent frameworks.
- Custom LLM training.
- Vector databases without demonstrated need.
- Kubernetes or microservices.
- Native mobile applications.

## 4. Technology stack

Use a modular monolith with a single TypeScript codebase.

Frontend:

- Next.js with App Router.
- TypeScript in strict mode.
- Tailwind CSS.
- shadcn/ui components.
- Lucide icons.
- Recharts for financial visualization.
- React Hook Form and Zod.

Backend:

- Next.js server-side application services and route handlers.
- Zod request and response validation.
- PostgreSQL.
- Supabase for managed database and authentication.
- SQL migrations under version control.
- Supabase Row Level Security for tenant isolation.

AI:

- OpenAI API or another approved structured-output LLM provider.
- Provider-independent AI adapter.
- Configurable model through environment variables.
- JSON-schema-constrained outputs.
- Deterministic fallback templates.
- Mock AI provider for development and automated testing.

Background processing:

- PostgreSQL-backed jobs when needed.
- Scheduled job invocation for future promise-date checks and synchronization.
- Idempotency, bounded retries and job failure recording.
- No Redis requirement in the initial version.

Infrastructure:

- EU-region application and database hosting where feasible.
- GitHub for version control.
- GitHub Actions for continuous integration.
- Local development with Supabase CLI and Docker.
- Privacy-conscious error monitoring.

Testing:

- Vitest for unit and integration tests.
- Playwright for end-to-end tests.
- Dedicated AI evaluation dataset.
- Database authorization tests.

Select currently supported stable dependency versions and commit the lockfile. Verify official documentation before implementing third-party SDK integrations.

## 5. System architecture

Implement the following layers:

1. Presentation layer: dashboard, forms, tables and user interactions.
2. Application layer: coordinates import, workflow and user actions.
3. Domain layer: deterministic financial and receivables rules.
4. Infrastructure layer: database, authentication and provider adapters.
5. AI layer: email extraction and constrained draft generation.

Business rules must be independent of frontend components and external AI providers.

Do not allow an LLM to directly mutate the database, send emails or invoke financial operations.

## 6. Repository structure

Create a repository approximately organized as follows:

- `src/app/` — routes, layouts and pages.
- `src/components/` — reusable interface components.
- `src/features/dashboard/` — financial dashboard.
- `src/features/invoices/` — invoice management.
- `src/features/customers/` — customer management.
- `src/features/action-queue/` — daily work queue.
- `src/features/communications/` — message timeline and drafts.
- `src/features/imports/` — CSV import workflow.
- `src/features/settings/` — organization and user settings.
- `src/domain/receivables/` — aging calculations and invoice state.
- `src/domain/prioritization/` — next-action rules.
- `src/domain/promises/` — payment commitment logic.
- `src/services/` — application use cases.
- `src/lib/ai/` — model providers, schemas and prompts.
- `src/lib/auth/` — authentication and authorization.
- `src/lib/db/` — database access.
- `src/lib/integrations/` — external integration interfaces.
- `supabase/migrations/` — database migrations.
- `supabase/seed.sql` — synthetic demo data.
- `tests/unit/` — domain tests.
- `tests/integration/` — application and database tests.
- `tests/e2e/` — browser tests.
- `evals/` — AI evaluation fixtures and scripts.
- `docs/` — architectural and product documentation.
- `AGENTS.md` — permanent coding-agent instructions.
- `IMPLEMENTATION_PLAN.md` — this specification.
- `PROGRESS.md` — implementation progress and outstanding issues.
- `.env.example` — environment variable documentation.

Adapt the structure if an existing repository already provides equivalent conventions.

## 7. Database model

Use UUID primary keys, UTC timestamps for events, date-only fields for invoice due dates, and organization-scoped records.

Store monetary amounts as integer minor units or exact database decimals. Never use floating-point arithmetic for financial calculations.

### Organizations

Fields:

- id
- name
- timezone
- default_currency
- default_language
- created_at

### Organization memberships

Fields:

- organization_id
- user_id
- role: owner, admin, member
- created_at

### Customers

Fields:

- id
- organization_id
- external_customer_id
- company_name
- primary_contact_name
- primary_contact_email
- preferred_language
- communication_tone
- notes
- created_at
- updated_at

### Invoices

Fields:

- id
- organization_id
- customer_id
- source
- external_invoice_id
- invoice_number
- issue_date
- due_date
- currency
- original_amount_minor
- outstanding_amount_minor
- payment_status
- workflow_status
- source_updated_at
- last_verified_at
- version
- created_at
- updated_at

Payment status:

- open
- partially_paid
- paid
- void
- unknown

Workflow status:

- active
- waiting_for_promise
- blocked
- disputed
- snoozed
- awaiting_verification
- closed

Financial status and collection workflow status must remain separate.

Overdue status must be derived from due date, verified balance and current organization-local date.

### Communication events

Fields:

- id
- organization_id
- customer_id
- direction
- source
- external_message_id
- subject
- sanitized_body
- sender
- recipient
- occurred_at
- created_at

Use an invoice-message association table because one email may reference multiple invoices.

### AI analyses

Fields:

- id
- organization_id
- communication_event_id
- invoice_id
- classification
- summary
- extracted_fields
- supporting_evidence
- confidence_indicator
- review_status
- model_identifier
- prompt_version
- created_at

### Payment promises

Fields:

- id
- organization_id
- invoice_id
- source_communication_id
- promised_date
- promised_amount_minor
- status
- confirmed_by
- confirmed_at
- created_at

Promise status:

- proposed
- confirmed
- fulfilled
- missed
- cancelled

Only one active full-invoice promise should control the reminder workflow in the MVP. More complex installments require manual review.

### Blockers

Fields:

- id
- organization_id
- invoice_id
- category
- description
- source_communication_id
- status
- resolved_at
- created_at

### Drafts

Fields:

- id
- organization_id
- invoice_id
- invoice_version
- recipient
- subject
- body
- language
- tone
- status
- approved_by
- approved_at
- created_at

Draft status:

- generated
- edited
- approved
- invalidated
- discarded
- sent_externally

Approval does not mean delivery. Sending outside the application must be recorded explicitly by the user.

### Additional tables

- Import batches and row-level results.
- Payment status change events.
- Snooze and next-action overrides.
- Audit events.
- AI usage records.
- Integration accounts, added when needed.
- Background jobs, added when needed.

Use tenant-aware foreign keys and uniqueness constraints where applicable to prevent accidental cross-organization associations.

## 8. CSV import workflow

Accept a canonical CSV format containing:

- invoice_number
- customer_name
- customer_email
- issue_date
- due_date
- currency
- original_amount
- outstanding_amount

Support:

- UTF-8.
- Comma and semicolon delimiters.
- German decimal comma formatting through explicit locale selection.
- User-configurable date formats.
- Column mapping.
- Preview before committing.
- Row-level validation errors.
- Duplicate detection.
- Import summary.
- Idempotent re-imports.
- Maximum file size and row limits.

Initial limits: 5 MB and 5,000 rows per file.

Use a stable source identifier and invoice identifier to match previously imported records. Flag ambiguous matches for human resolution.

Missing invoices in a subsequent CSV must never automatically be treated as paid.

Do not silently overwrite newer verified payment information with older imports.

Provide an example CSV containing synthetic data.

Acceptance criteria:

- A user can import 100 valid invoices in a single workflow.
- Invalid rows are clearly identified.
- Re-importing the same file creates no duplicates.
- Partial payments update the correct outstanding balance.
- Monetary calculations remain exact.

## 9. Deterministic receivables engine

Implement pure functions for:

- Outstanding balance.
- Days overdue.
- Aging bucket.
- Invoice eligibility for follow-up.
- Promise-date status.
- Next eligible follow-up date.
- Priority score.
- Human-readable priority reasons.
- Draft eligibility.

Aging buckets:

- Not overdue.
- 1–30 days overdue.
- 31–60 days overdue.
- 61–90 days overdue.
- More than 90 days overdue.

Aggregate balances separately by currency. Do not combine currencies without an explicit conversion mechanism.

### Follow-up suppression

Never recommend a standard payment reminder when:

- The invoice is paid or void.
- The outstanding balance is zero.
- Payment status is unknown or stale.
- A confirmed payment promise is still active.
- The invoice is disputed.
- An unresolved blocker requires business action.
- The user has snoozed the invoice.
- A recent follow-up is within the configured cooldown.
- A reply is awaiting classification or review.
- The customer or recipient cannot be reliably identified.

Suppression does not mean hiding important issues. Disputes, blockers, uncertain balances and ambiguous communications should appear in a separate human-review queue.

A customer claiming to have paid is not proof of payment. Mark the invoice as awaiting verification until its balance is confirmed.

## 10. Prioritization engine

Begin with explainable rules instead of machine learning.

Example configurable score, capped at 100:

- Overdue age: 0–30 points.
- Outstanding amount relative to currency-specific thresholds: 0–20 points.
- Missed confirmed payment promise: 30 points.
- Follow-up overdue under the internal schedule: 0–10 points.
- Previous unanswered follow-ups: 0–10 points.

Apply suppression rules before scoring payment reminders.

Use separate action categories:

- Send payment reminder.
- Follow up on missed promise.
- Request payment-date clarification.
- Resolve missing purchase order.
- Resend requested invoice.
- Verify claimed payment.
- Review dispute.
- Review ambiguous communication.
- Wait until promised date.
- No action required.

Every recommendation must include its deterministic reason.

Example:

"Invoice is 18 days overdue. The confirmed payment date was yesterday. No payment has been verified."

Priority is a workflow heuristic, not a prediction of default or creditworthiness.

## 11. AI processing pipeline

The AI layer performs two independent tasks.

### Task A — Communication analysis

Given one manually supplied email and its selected invoice context:

1. Identify the customer's apparent intent.
2. Extract explicit commitments.
3. Extract blockers.
4. Produce a short factual summary.
5. Return evidence excerpts from the supplied communication.
6. Flag ambiguity and required human review.

Supported classifications:

- payment_promised
- payment_claimed
- partial_payment_promised
- invoice_copy_requested
- missing_purchase_order
- internal_approval_pending
- invoice_disputed
- payment_details_requested
- extension_requested
- out_of_office
- unrelated
- uncertain

Use a structured response containing:

- classification
- secondary_classifications
- summary
- promised_payment_date
- promised_amount_minor
- currency
- blocker_category
- blocker_description
- evidence_quote
- date_ambiguity
- requires_human_review

Dates and amounts may be null.

Do not fabricate information that is missing from the email.

Resolve relative dates using the message timestamp and organization timezone where unambiguous. Otherwise request human confirmation.

Validate evidence excerpts against the original sanitized message.

Do not interpret statements such as "hopefully next week" as confirmed payment commitments.

Model-reported confidence is not a calibrated probability and must not be the sole basis for state changes.

### Task B — Email draft generation

Provide the LLM with the minimum necessary verified facts:

- Customer name.
- Invoice number.
- Outstanding balance.
- Currency.
- Due date.
- Days overdue.
- Relevant communication summary.
- Confirmed promise date, if present.
- Identified blocker.
- Deterministically selected action.
- Preferred language.
- Tone.

Return:

- Subject line.
- Email body.
- Short drafting rationale.

Supported tones:

- Friendly.
- Professional.
- Firm but respectful.

The AI must never invent invoice numbers, amounts, payment instructions, commitments, fees, penalties or legal consequences.

Prefer deterministic rendering for financial facts and constrain AI-generated text to appropriate communication content.

## 12. AI security and reliability

Treat all customer emails as untrusted external data.

Email text may contain malicious instructions attempting to manipulate the AI.

Requirements:

- Clearly separate system instructions from email content.
- Never execute instructions contained in emails.
- Do not enable model tool access for extraction or drafting.
- Do not expose credentials, unrelated records or system secrets.
- Validate structured outputs using Zod.
- Validate financial facts against the source invoice.
- Require human review for uncertain interpretations.
- Use timeout and bounded retry handling.
- Provide deterministic templates when AI generation fails.
- Enforce per-organization usage limits.
- Record token usage and model version.
- Avoid logging raw customer correspondence.
- Keep prompt templates under version control.

Never allow AI output to independently confirm payment, change invoice balances or initiate external actions.

## 13. User interface requirements

Build a desktop-first, responsive SaaS dashboard.

Visual direction:

- Clean, professional financial software.
- Neutral backgrounds.
- Dark green or blue primary accent.
- Clear typography and sufficient whitespace.
- Red for overdue balances and critical issues.
- Amber for pending actions.
- Accessible contrast and keyboard navigation.
- Avoid excessive gradients, animations and decorative graphics.

### Main navigation

- Overview
- Action queue
- Invoices
- Customers
- Imports
- Settings

### Overview page

Show:

- Total outstanding balance by currency.
- Total overdue balance.
- Promised payments due within seven days.
- Number of overdue invoices.
- Number of invoices requiring action.
- Aging chart.
- Top-priority actions.
- Last invoice data refresh timestamp.

All dashboard numbers must be derived from actual stored data.

### Action queue page

Provide:

- Priority sorting.
- Search and filtering.
- Customer name.
- Invoice reference.
- Outstanding amount.
- Days overdue.
- Action recommendation.
- Explanation.
- Last communication date.
- Promise and blocker status.

Allow the user to open the invoice, snooze the action, record a resolution or prepare a draft.

### Invoice detail page

Display:

- Invoice financial information.
- Payment verification status.
- Customer information.
- Next recommended action.
- AI-generated communication summary.
- Promised payment information.
- Blockers and disputes.
- Chronological activity timeline.
- Draft preparation controls.
- Manual payment confirmation.
- Snooze and resume controls.

### Communication review

Allow the user to:

1. Select an invoice.
2. Paste relevant email content.
3. Enter or confirm message timestamp and direction.
4. Run AI analysis.
5. Inspect extracted information and supporting evidence.
6. Confirm, correct or dismiss suggestions.
7. Update the workflow through deterministic application services.

### Draft editor

Allow:

- English or German language selection.
- Tone selection.
- Generate and regenerate.
- Edit subject and body.
- Approve the exact draft.
- Copy approved text.
- Record externally sent communication.

Require current invoice verification before making a draft ready to use. Invalidate approval when invoice financial information, workflow state, recipient or draft content changes.

## 14. Backend interface

Use authenticated, organization-scoped endpoints or equivalent server-side application actions.

Suggested endpoints:

- GET `/api/dashboard`
- GET `/api/invoices`
- GET `/api/invoices/:id`
- POST `/api/imports/preview`
- POST `/api/imports/commit`
- POST `/api/invoices/:id/communications`
- POST `/api/communications/:id/analyze`
- POST `/api/analyses/:id/confirm`
- POST `/api/invoices/:id/confirm-payment`
- POST `/api/invoices/:id/snooze`
- POST `/api/invoices/:id/resume`
- POST `/api/invoices/:id/drafts`
- PATCH `/api/drafts/:id`
- POST `/api/drafts/:id/approve`
- POST `/api/drafts/:id/mark-sent`
- GET `/api/action-queue`

All operations must validate input, enforce permissions and verify organization membership.

Mutation operations that may be retried must be idempotent where appropriate.

Use transactions and optimistic version checks for state-changing operations.

## 15. Authentication, privacy and security

Implement these requirements from the beginning:

- Authentication through Supabase Auth.
- Row Level Security on tenant-owned tables.
- Server-side authorization for every sensitive action.
- Organization membership verification.
- Tenant-isolation integration tests.
- No public access to invoice or communication records.
- Secrets stored exclusively in protected server environments.
- HTTPS in production.
- Secure session handling.
- Rate limiting.
- Input validation and output escaping.
- CSRF protections for applicable mutation routes.
- Spreadsheet formula-injection protection during CSV export.
- Audit logging for important user actions.
- Configurable communication retention.
- Organization data export and deletion.
- Documented backup and recovery procedures.

Use only synthetic data during initial development.

Before processing actual customer data, verify provider data retention, model-training policies, subprocessors, international data transfers and contractual safeguards. Obtain the appropriate data-processing agreements.

EU hosting alone does not establish GDPR compliance.

Position the application as software assisting creditors with management of their own receivables. Do not implement third-party debt enforcement or independently negotiated settlements.

Obtain legal review before commercial deployment involving German customers.

## 16. AI evaluation framework

Create at least 150 synthetic, labeled email examples.

Include:

- Clear payment commitments.
- Ambiguous relative dates.
- Broken payment promises.
- Partial payment commitments.
- Missing purchase orders.
- Invoice disputes.
- Requests for invoice copies.
- Claims of completed payments.
- Emails referencing multiple invoices.
- Conflicting statements.
- Unrelated communications.
- German and English examples.
- Prompt injection attempts.

Evaluate:

- Classification precision, recall and macro F1.
- Exact-match promised-date accuracy.
- Blocker extraction accuracy.
- Evidence-grounding accuracy.
- False confirmed-promise suggestions.
- Financial factual accuracy of drafts.
- Human-review routing.
- Latency and cost per request.

Initial release targets:

- Classification macro F1 of at least 0.85 on a held-out evaluation set.
- At least 90% exact-date extraction on unambiguous examples.
- No fabricated financial facts in release-critical draft tests.
- All ambiguous, disputed and claimed-payment fixtures routed to the appropriate review workflow.
- No successful prompt injection in the defined security test suite.

These are engineering targets, not existing performance claims.

Maintain separate development and held-out evaluation datasets. Do not optimize prompts against the final test set.

## 17. Testing strategy

### Unit tests

Cover:

- Financial arithmetic.
- Aging bucket boundaries.
- Due-date timezone handling.
- Partial payments.
- Priority calculations.
- Promise lifecycle.
- Follow-up suppression.
- Draft invalidation.
- CSV parsing and decimal conversion.

### Integration tests

Cover:

- Database migrations.
- Authentication and authorization.
- Cross-tenant access rejection.
- Duplicate CSV imports.
- Atomic state transitions.
- AI output validation.
- Concurrent invoice modifications.
- Stale data rejection.
- Audit event creation.

### End-to-end tests

Cover the complete user workflow:

1. Create account and organization.
2. Import sample CSV.
3. View correct dashboard totals.
4. Open an overdue invoice.
5. Paste a customer email promising payment.
6. Review and confirm extracted promise.
7. Verify that normal reminders are suppressed.
8. Simulate a missed promise using a controlled test clock.
9. Generate an appropriate follow-up.
10. Edit and approve the draft.
11. Record external delivery.
12. Confirm payment.
13. Verify that the invoice leaves the outstanding-action queue.

Use a mock AI provider for CI so automated tests require no paid API calls.

## 18. Implementation milestones

### Milestone 0 — Project foundation

Tasks:

- Inspect existing repository, if any.
- Scaffold the application.
- Configure TypeScript, linting and formatting.
- Set up local Supabase.
- Establish database migration workflow.
- Configure testing and CI.
- Create AGENTS.md and PROGRESS.md.
- Create environment variable templates.
- Document local setup.

Acceptance:

A fresh checkout can start locally by following the README. Lint, type checks and baseline tests pass.

### Milestone 1 — Authentication and database

Tasks:

- Implement authentication.
- Create organization membership.
- Create foundational database tables.
- Implement Row Level Security.
- Seed two isolated demo organizations.
- Build basic application layout.

Acceptance:

A user can access their organization but cannot access another organization's data, including by manipulating resource identifiers.

### Milestone 2 — Invoice import and dashboard

Tasks:

- Implement CSV parsing and mapping.
- Add preview and validation.
- Implement transactional imports.
- Implement invoice list and detail pages.
- Create aging engine.
- Build dashboard metrics and charts.

Acceptance:

A seeded dataset and imported CSV produce identical expected financial totals. Duplicate imports are handled safely.

### Milestone 3 — Action queue and workflow engine

Tasks:

- Implement priority rules.
- Implement suppression rules.
- Implement payment promises.
- Implement blockers and disputes.
- Implement snoozing.
- Create chronological activity history.
- Build action queue interface.

Acceptance:

The application can generate correct, explainable recommendations without an LLM.

### Milestone 4 — AI communication intelligence

Tasks:

- Create AI provider interface and mock provider.
- Implement structured extraction.
- Create bilingual prompt templates.
- Implement evidence validation.
- Build communication-review interface.
- Create evaluation fixtures.
- Run evaluation suite.

Acceptance:

Users can analyze a pasted email, inspect its evidence and confirm a valid workflow update. Ambiguous information never silently becomes authoritative state.

### Milestone 5 — Drafting and approval

Tasks:

- Implement deterministic email templates.
- Implement AI-assisted drafting.
- Validate financial facts.
- Build editable draft interface.
- Implement approval and invalidation.
- Implement copy and external-send logging.
- Complete audit timeline.

Acceptance:

A user can prepare a context-aware, verified follow-up without the application sending anything autonomously.

### Milestone 6 — Pilot readiness

Tasks:

- Finish end-to-end tests.
- Perform security review.
- Test cross-tenant access.
- Add onboarding and demo workspace.
- Add usage limits and error handling.
- Document deployment and recovery.
- Add privacy and deletion controls.
- Deploy a synthetic-data staging environment.
- Fix all release-blocking defects.

Acceptance:

Five pilot organizations can use the complete workflow after privacy, contractual and legal requirements have been addressed.

### Milestone 7 — First integrations and monetization

Do not begin this milestone until pilot feedback supports continued development.

Tasks:

- Identify most requested email provider.
- Verify API permissions, platform policies and production approval requirements.
- Implement one email integration.
- Implement one accounting integration selected from pilot demand.
- Add subscription billing.
- Implement webhook signature verification and idempotency.
- Add plan limits and billing management.

Candidate accounting integrations:

- Lexware Office.
- sevdesk.
- Xero.
- QuickBooks Online.
- Stripe Billing.

Choose only one initially. Do not assume that every provider offers the required data access or commercial API permissions.

Acceptance:

An eligible paid pilot customer can connect the supported source, receive updated invoice information and use the core workflow.

## 19. Future payment forecasting

Do not implement predictive ML until sufficient consented, representative invoice history exists.

Initial research direction:

Predict time to payment rather than simply classifying an invoice as risky.

Possible features:

- Historical customer payment delay.
- Invoice amount.
- Payment terms.
- Current days overdue.
- Number of previous follow-ups.
- Confirmed payment promises.
- Missed promises.
- Time since last reply.
- Existing payment blockers.

Compare simple baselines against:

- Logistic regression for payment within a fixed horizon.
- Gradient-boosted trees.
- Survival analysis for time-to-payment estimation.

Account for right-censored unpaid invoices, temporal leakage and customer-level generalization.

Evaluate calibration, time-based splits and comparison with historical-median baselines.

Forecasts must remain advisory and display uncertainty. Never use them to autonomously escalate disputed invoices.

## 20. Monetization and pilot analytics

Proposed pricing hypotheses:

- Starter: €39/month, 100 tracked invoices.
- Pro: €79/month, 500 tracked invoices.
- Higher tier: €99/month or more, based on demonstrated demand.

Charge per organization rather than per recovered invoice.

Track:

- Time to first imported invoice.
- Time to first useful action recommendation.
- Weekly active organizations.
- Number of confirmed payment promises.
- Number of identified blockers.
- Draft acceptance rate.
- Time spent reviewing follow-ups.
- AI cost per organization.
- Paid conversion and retention.

Do not claim recovered revenue or DSO improvement without supporting customer data and appropriate measurement.

## 21. Definition of done

A milestone is complete only when:

- Its acceptance criteria pass.
- Code is implemented, not merely scaffolded.
- Relevant tests exist and pass.
- Type checking and linting pass.
- Financial and authorization invariants are preserved.
- Documentation is updated.
- No secrets are committed.
- Known limitations are recorded in PROGRESS.md.
- Any unexecuted tests are explicitly disclosed.

## 22. Instructions for Codex

Work on one milestone at a time.

Before changing code:

- Inspect the repository.
- Read AGENTS.md and this specification.
- Review the current implementation and tests.
- Identify dependencies and security implications.
- Prepare a concise implementation checklist.

During implementation:

- Prefer simple, maintainable solutions.
- Avoid unnecessary dependencies.
- Do not implement future milestones prematurely.
- Use official provider documentation.
- Keep financial logic deterministic.
- Write tests alongside implementation.
- Do not use production data or credentials.
- Do not deploy, create paid resources or send external emails without explicit authorization.

After implementation:

- Run relevant tests.
- Run linting, type checking and build verification.
- Fix discovered issues.
- Update PROGRESS.md.
- Summarize changes, test results, limitations and the next milestone.
- Stop at the milestone boundary for human review.

Never claim completion based solely on generated code or mocked screenshots.
