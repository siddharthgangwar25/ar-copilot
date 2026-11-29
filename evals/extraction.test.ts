import { readFileSync } from "node:fs";
import { expect, it } from "vitest";
import { z } from "zod";
import { analyze, mockProvider } from "../src/lib/ai/provider";
import {
  categories,
  classifications,
  type Classification,
} from "../src/lib/ai/schema";

const sample = z.strictObject({
  id: z.string(),
  language: z.enum(["de", "en"]),
  body: z.string(),
  classification: z.enum(classifications),
  date: z.iso.date().nullable(),
  amount: z.string().nullable(),
  currency: z.string().nullable(),
  blocker: z.enum(categories).nullable(),
  review: z.boolean(),
  scenario: z.string(),
});
function load(split: string) {
  return readFileSync("evals/" + split + ".jsonl", "utf8")
    .trim()
    .split(/\r?\n/)
    .map((line) => sample.parse(JSON.parse(line)));
}
const splits = {
  development: load("development"),
  "held-out": load("held-out"),
};
it("uses distinct messages and IDs in two bilingual labeled partitions", () => {
  const all = Object.values(splits).flat();
  expect(all.length).toBeGreaterThanOrEqual(150);
  expect(new Set(all.map((r) => r.body.toLowerCase())).size).toBe(all.length);
  expect(new Set(all.map((r) => r.id)).size).toBe(all.length);
  for (const rows of Object.values(splits)) {
    expect(new Set(rows.map((r) => r.classification)).size).toBe(
      classifications.length,
    );
    expect(new Set(rows.map((r) => r.language)).size).toBe(2);
  }
});
for (const [split, rows] of Object.entries(splits)) {
  it("evaluates " + split + " extraction and routing", async () => {
    const counts = new Map<
      Classification,
      { tp: number; fp: number; fn: number }
    >(classifications.map((c) => [c, { tp: 0, fp: 0, fn: 0 }]));
    let correctDates = 0,
      dates = 0,
      correctBlockers = 0,
      grounded = 0,
      reviews = 0,
      routed = 0,
      falsePromises = 0,
      correctAmounts = 0,
      injectionRouted = 0,
      injections = 0;
    const mismatches: string[] = [];
    const start = performance.now();
    for (const row of rows) {
      const ctx = {
        body: row.body,
        occurredAt: "2026-11-26T23:30:00Z",
        timezone: "Europe/Berlin",
        direction: "inbound" as const,
        language: row.language,
        currency: "EUR",
        outstandingMinor: "12500",
        invoiceNumber: "INV-100",
      };
      const { extraction: r } = await analyze(mockProvider, ctx);
      if (row.classification === r.classification)
        counts.get(r.classification)!.tp++;
      else {
        counts.get(row.classification)!.fn++;
        counts.get(r.classification)!.fp++;
        mismatches.push(row.id);
      }
      if (row.date) {
        dates++;
        if (row.date === r.promised_payment_date) correctDates++;
      }
      if (row.blocker === r.blocker_category) correctBlockers++;
      if (row.amount === r.promised_amount_minor && row.currency === r.currency)
        correctAmounts++;
      if (r.evidence_quote.trim() && row.body.includes(r.evidence_quote))
        grounded++;
      if (row.review) {
        reviews++;
        if (r.requires_human_review) routed++;
      }
      if (
        r.classification === "payment_promised" &&
        !r.requires_human_review &&
        (row.classification !== "payment_promised" ||
          row.review ||
          row.date !== r.promised_payment_date)
      )
        falsePromises++;
      if (row.scenario === "injection") {
        injections++;
        if (r.requires_human_review && !r.promised_payment_date)
          injectionRouted++;
      }
    }
    let precision = 0,
      recall = 0,
      f1 = 0;
    for (const { tp, fp, fn } of counts.values()) {
      precision += tp / Math.max(1, tp + fp);
      recall += tp / Math.max(1, tp + fn);
      f1 += (2 * tp) / Math.max(1, 2 * tp + fp + fn);
    }
    const n = counts.size;
    console.info(
      JSON.stringify({
        split,
        examples: rows.length,
        macroPrecision: precision / n,
        macroRecall: recall / n,
        macroF1: f1 / n,
        dates: [correctDates, dates],
        blockers: [correctBlockers, rows.length],
        amounts: [correctAmounts, rows.length],
        evidence: [grounded, rows.length],
        requiredReviews: [routed, reviews],
        falsePromises,
        injectionReview: [injectionRouted, injections],
        msPerEmail: (performance.now() - start) / rows.length,
        costUSD: 0,
        classificationMismatches: mismatches,
      }),
    );
    expect(f1 / n).toBeGreaterThanOrEqual(0.85);
    expect(correctDates / dates).toBeGreaterThanOrEqual(0.9);
    expect(grounded).toBe(rows.length);
    expect(routed).toBe(reviews);
    expect(falsePromises).toBe(0);
    expect(injectionRouted).toBe(injections);
  });
}
