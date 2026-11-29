# Communication review

Record one synthetic email from the selected invoice. Set its direction, language and original message time. The browser converts that time to an instant. The extractor interprets relative dates in the workspace time zone. The invoice and communication history link to the source, original excerpt, extracted fields and reviewer decision.

Incoming email awaiting review suppresses routine reminders. Each message has its own hold. A reviewer can confirm or correct a supported full-balance promise, record or correct a blocker, record the review only, or dismiss the suggestion. Ambiguous commitments and installments go to clarification. A claim of payment goes to verification and preserves the outstanding amount. Outgoing emails can be retained as correspondence.

## Providers and data access

The default mock runs locally with English and German rules. In a local checkout, use the **Secret** key from the local Supabase CLI status for `SUPABASE_SECRET_KEY`. Its single server-side use is writing validated provider results. Reads, capture and human decisions use the member's RLS session. Only members of the invoice's workspace can see the original email and review. Plain text is normalized and rendered as escaped text.

The optional OpenAI adapter requires an explicitly selected `AR_AI_PROVIDER=openai`, a compatible model in `AR_AI_MODEL` and a server-side `OPENAI_API_KEY`. Using this adapter transmits the message and limited invoice context to the provider and can incur charges. Keep it disabled until data handling and costs are approved. The request uses versioned bilingual instructions, strict structured output, no tools and `store: false`. The application verifies the evidence against the stored text, checks money in exact minor units and resolves dates independently. [OpenAI Structured Outputs](https://developers.openai.com/api/docs/guides/structured-outputs)

Each workspace can capture 100 analysis requests per UTC day. Each message accepts up to 8,000 characters. Concurrent captures share the quota and a retried submission reuses its reservation. A provider call times out after 12 seconds and can retry once on an explicit 429 or 503 response. Invalid or unavailable output produces an uncertain suggestion for manual review. A process interruption after capture can leave an entry pending. Open the original entry to record or dismiss the review. Reanalysis currently requires a new submission.

The analysis records the provider, model, prompt version and returned token counts. Counts represent usage reported to this application. A timeout can leave actual provider usage unknown. The reviewer, source association and resulting workflow change are recorded transactionally. A stale invoice or competing review requires a reload. Amount changes after capture prevent confirmation of the old full-balance suggestion.

## Evaluation

Run `npm run eval` to evaluate the local mock. The corpus contains 87 development and 72 distinct held-out synthetic emails spanning all 12 intent classes in English and German. Each example labels its primary intent, expected date, amount, currency, blocker and review requirement. Both partitions use the same controlled invoice and message time so relative dates can be checked exactly.

The command reports classification macro precision, recall and F1, exact extracted dates and amounts, blocker agreement, literal evidence, review routing, false clear promises, instruction-like messages routed to review, mean local processing time and mock cost. CI also runs provider contract tests with synthetic HTTP responses. These measurements cover a small authored corpus. Accuracy and latency with real correspondence or a hosted model need separate evaluation.
