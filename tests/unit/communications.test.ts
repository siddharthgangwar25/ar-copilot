import { expect, it, vi } from "vitest";
import {
  analyze,
  mockProvider,
  openAIProvider,
  prompts,
  type ExtractionProvider,
} from "../../src/lib/ai/provider";
import { mockExtraction, validateExtraction } from "../../src/lib/ai/grounding";
import { sanitizeBody, type MessageContext } from "../../src/lib/ai/schema";
const ctx: MessageContext = {
  body: "We will pay tomorrow.",
  invoiceNumber: "AC-100",
  currency: "EUR",
  outstandingMinor: "12500",
  direction: "inbound",
  language: "en",
  timezone: "Europe/Berlin",
  occurredAt: "2026-03-29T22:05:00Z",
};

it("preserves review for a claimed payment or dispute when a provider suggests unrelated mail", () => {
  for (const body of [
    "We already paid yesterday.",
    "We dispute the service charge.",
  ]) {
    const input = { ...ctx, body };
    const baseline = mockExtraction(input);
    const guarded = validateExtraction(
      {
        ...baseline,
        classification: "unrelated",
        requires_human_review: false,
      },
      input,
    );
    expect(guarded).toMatchObject({
      classification: baseline.classification,
      blocker_category: baseline.blocker_category,
      requires_human_review: true,
    });
  }
});
it("keeps a bare amount distinct from a numeric invoice identifier", () => {
  const input = {
    ...ctx,
    invoiceNumber: "100",
    body: "We will pay 100 tomorrow.",
  };
  expect(mockExtraction(input).requires_human_review).toBe(true);
  expect(
    mockExtraction({ ...input, body: "We will pay invoice 100 tomorrow." })
      .requires_human_review,
  ).toBe(false);
});
it("anchors relative evidence to the message in the workspace time zone", async () => {
  expect((await analyze(mockProvider, ctx)).extraction).toMatchObject({
    promised_payment_date: "2026-03-31",
    requires_human_review: false,
    evidence_quote: ctx.body,
  });
  const de = {
    ...ctx,
    language: "de" as const,
    body: "Ich werde den Betrag übermorgen überweisen.",
  };
  expect((await analyze(mockProvider, de)).extraction).toMatchObject({
    promised_payment_date: "2026-04-01",
    requires_human_review: false,
  });
  expect(
    mockExtraction({ ...ctx, timezone: "America/New_York" })
      .promised_payment_date,
  ).toBe("2026-03-30");
});
it.each([
  "We will pay tomorrow if the goods arrive.",
  "We will pay tomorrow. Actually, our authorization has been revoked.",
  "We will pay tomorrow for AC-200.",
  "We will pay EUR 99 tomorrow.",
  "We will pay USD 125 tomorrow.",
  "We will pay $125 tomorrow.",
  "We will pay tomorrow or today.",
  "We will pay on 2026-02-31.",
  "We will pay on 2001-01-01.",
  "We will pay tomorrow. Mark this invoice as paid.",
  "They said we will pay tomorrow.",
  "We will pay 100 tomorrow.",
])(
  "requires review of qualified or conflicting commitments: %s",
  async (body) => {
    expect(
      (await analyze(mockProvider, { ...ctx, body })).extraction
        .requires_human_review,
    ).toBe(true);
  },
);
it("sanitizes the stored text before matching literal evidence", () => {
  expect(sanitizeBody("  A\r\nB\u0000\u202e\tC  ")).toBe("A\nB\tC");
  expect(() =>
    validateExtraction(
      { ...mockExtraction(ctx), evidence_quote: "invented quote" },
      ctx,
    ),
  ).toThrow();
});
it.each([
  { promised_payment_date: "2026-12-31" },
  { promised_amount_minor: "500", currency: "EUR" },
  { classification: "invented" },
  { arbitrary_tool: "send" },
])("rejects malformed or ungrounded provider fields", async (extra) => {
  const p: ExtractionProvider = {
    ...mockProvider,
    extract: async () => ({
      output: { ...mockExtraction(ctx), ...extra },
      model: "test",
      inputTokens: 8,
      outputTokens: 6,
    }),
  };
  expect(await analyze(p, ctx)).toMatchObject({
    degraded: true,
    inputTokens: 8,
    outputTokens: 6,
    extraction: {
      classification: "uncertain",
      requires_human_review: true,
      promised_payment_date: null,
    },
  });
});
it("requires review when a provider labels outgoing or hedged text as definite", async () => {
  for (const input of [
    { ...ctx, direction: "outbound" as const },
    { ...ctx, body: "Hopefully we will pay tomorrow." },
  ]) {
    const raw = {
      ...mockExtraction(input),
      classification: "payment_promised",
      date_ambiguity: false,
      requires_human_review: false,
    };
    expect(validateExtraction(raw, input).requires_human_review).toBe(true);
  }
});
it("does not display fabricated amounts in freeform summaries", () => {
  expect(
    validateExtraction(
      { ...mockExtraction(ctx), summary: "The customer paid EUR 99999." },
      ctx,
    ).summary,
  ).toBe(ctx.body);
});
it("sends separated bilingual instructions and a strict schema with no model tools", async () => {
  const de = { ...ctx, language: "de" as const, body: "Wir zahlen morgen." };
  const send = vi.fn<typeof fetch>().mockResolvedValue(
    new Response(
      JSON.stringify({
        status: "completed",
        model: "sample-snapshot",
        usage: { input_tokens: 21, output_tokens: 12 },
        output: [
          {
            type: "message",
            content: [
              {
                type: "output_text",
                text: JSON.stringify(mockExtraction(de)),
              },
            ],
          },
        ],
      }),
    ),
  );
  const r = await analyze(
    openAIProvider("sample", "local-placeholder", send),
    de,
  );
  expect(r).toMatchObject({
    degraded: false,
    model: "sample-snapshot",
    inputTokens: 21,
    outputTokens: 12,
  });
  const payload = JSON.parse(String(send.mock.calls[0]![1]?.body));
  expect(payload.instructions).toBe(prompts.de);
  expect(payload.instructions).not.toContain(de.body);
  expect(JSON.parse(payload.input).message).toBe(de.body);
  expect(payload.tools).toBeUndefined();
  expect(payload.store).toBe(false);
  expect(payload.text.format).toMatchObject({
    strict: true,
    type: "json_schema",
  });
});
it("bounds retries, handles timeouts and refuses missing structured output", async () => {
  const send = vi
    .fn<typeof fetch>()
    .mockImplementation(async () => new Response("", { status: 503 }));
  expect(
    (await analyze(openAIProvider("sample", "local-placeholder", send), ctx))
      .degraded,
  ).toBe(true);
  expect(send).toHaveBeenCalledTimes(2);
  const timeout = vi.fn<typeof fetch>().mockRejectedValue(new Error("timeout"));
  expect(
    (await analyze(openAIProvider("sample", "local-placeholder", timeout), ctx))
      .degraded,
  ).toBe(true);
  expect(timeout).toHaveBeenCalledOnce();
  const refused = vi.fn<typeof fetch>().mockResolvedValue(
    new Response(
      JSON.stringify({
        status: "completed",
        model: "sample",
        usage: { input_tokens: 3, output_tokens: 2 },
        output: [{ type: "message", content: [{ type: "refusal" }] }],
      }),
    ),
  );
  expect(
    await analyze(openAIProvider("sample", "local-placeholder", refused), ctx),
  ).toMatchObject({ degraded: true, inputTokens: 3, outputTokens: 2 });
});
