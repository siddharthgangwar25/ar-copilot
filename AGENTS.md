# AR Copilot — Agent Instructions

## Project context

AR Copilot is a multi-tenant accounts receivable SaaS for small B2B businesses.

Read IMPLEMENTATION_PLAN.md before implementing any feature. Read PROGRESS.md to understand current project status.

## Engineering principles

- Use simple, maintainable architecture.
- Prefer a modular monolith.
- Use strict TypeScript.
- Keep financial calculations deterministic.
- Treat external communications and AI output as untrusted data.
- Use exact monetary arithmetic.
- Validate all external input.
- Enforce organization isolation.
- Never expose secrets to the client.
- Use synthetic development data.

## AI constraints

- AI may classify, extract, summarize and draft.
- AI may not directly mutate financial state.
- AI may not confirm payments.
- AI may not autonomously communicate with customers.
- AI output must pass schema and factual validation.
- Ambiguous results require human review.
- All generated communications require approval.

## Development workflow

1. Inspect the existing implementation.
2. Select the requested milestone.
3. Implement the smallest complete solution.
4. Add relevant tests.
5. Run linting, type checking, tests and build.
6. Fix errors.
7. Update documentation and PROGRESS.md.
8. Report actual results and unresolved issues.

## Restrictions

- Do not implement unrelated features.
- Do not add dependencies without justification.
- Do not bypass failing tests.
- Do not weaken authorization to simplify development.
- Do not connect real customer data without approval.
- Do not deploy to production without approval.
- Do not incur external charges without approval.
- Do not execute destructive database operations against non-local environments.

## Completion criteria

Every milestone must include functional implementation, passing relevant tests, documented limitations and reproducible local setup.

Stop at milestone boundaries for human review.
