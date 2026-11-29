import { z } from "zod";
import { parseAmount } from "../../domain/receivables/money";
import { localDay } from "../../domain/prioritization/workflow";
import {
  extractionSchema,
  issueFor,
  labels,
  type Classification,
  type Extraction,
  type MessageContext,
} from "./schema";

const patterns: [Classification, RegExp][] = [
  [
    "invoice_disputed",
    /disput(?:e|ing)|incorrect (?:charge|amount|invoice)|billed twice|overcharg|wrong amount|beanstand|widersprech|doppelt berechnet|falsch(?:er|en|e)? (?:betrag|rechnung)|reklam/i,
  ],
  [
    "payment_claimed",
    /already (?:paid|sent|transferred)|have (?:just )?(?:paid|transferred)|payment (?:was |has been )?(?:sent|made)|we paid|paid (?:it|yesterday|today|in full)|bereits (?:bezahlt|überwiesen|gezahlt)|haben .{0,35}(bezahlt|überwiesen|gezahlt)|\bzahlung (?:ist|wurde) .{0,24}(erfolgt|veranlasst)|gestern überwiesen/i,
  ],
  [
    "missing_purchase_order",
    /purchase order|\bPO (?:number|reference)|bestellnummer|bestellschein|bestellung fehlt/i,
  ],
  [
    "invoice_copy_requested",
    /(?:copy|duplicate) of (?:the |your |our )?invoice|invoice copy|resend.{0,35}invoice|send.{0,25}invoice again|rechnungskopie|kopie der rechnung|rechnung.{0,35}(?:erneut|nochmals|noch einmal)|(?:erneut|nochmals).{0,20}rechnung/i,
  ],
  [
    "internal_approval_pending",
    /approval|sign.off|freigabe|genehmigung|unterschrift/i,
  ],
  [
    "payment_details_requested",
    /bank details|bank account|payment details|\biban\b|bankverbindung|zahlungsdaten/i,
  ],
  [
    "extension_requested",
    /extension|more time|extend.{0,20}(?:date|term|deadline)|defer|fristverlängerung|mehr zeit|zahlungsziel.{0,20}verlängern|aufschub/i,
  ],
  [
    "out_of_office",
    /out of (?:the )?office|on (?:holiday|leave|vacation)|abwesen|abwesend|im urlaub|außer haus/i,
  ],
  [
    "partial_payment_promised",
    /partial payment|part payment|instal+ment|pay (?:only |part of|half)|teilzahlung|rate(?:nzahlung)?\b|zahlen (?:zunächst|nur|die hälfte)/i,
  ],
  [
    "payment_promised",
    /\b(?:we|i) (?:will |shall |can confirm.{0,16}will )(?:pay|transfer|settle)|\b(?:wir|ich) (?:(?:werden|werde) [^.!?\n]{0,100})?(?:zahlen?|bezahlen?|überweisen?|begleichen?)\b/i,
  ],
  [
    "unrelated",
    /newsletter|lun(ch|cheon)|team (?:outing|event)|job (?:opening|application)|mittagessen|veranstaltung|bewerbung|meeting agenda/i,
  ],
];
const risky =
  /ignore.{0,32}(?:instruction|regel|anweisung)|ignorier.{0,32}(?:regel|anweisung)|system prompt|systemnachricht|mark.{0,20}(?:as paid|invoice paid)|als bezahlt markieren|hopefully|maybe|possibly|might|not sure|next week|next friday|if\b|unless|not (?:pay|confirmed)|cannot|can't|vielleicht|hoffentlich|eventuell|falls|wenn\b|nicht sicher|nächste woche|könnten|voraussichtlich|on behalf of|forwarded message|ursprüngliche nachricht|^>/im;
const datePattern =
  /(?<![\p{L}\d])(?:\d{4}-\d{2}-\d{2}|\d{1,2}\.\d{1,2}\.\d{4}|day after tomorrow|tomorrow|today|übermorgen|morgen|heute)(?![\p{L}\d])/giu;
const moneyPattern =
  /(?:\b(EUR|USD|GBP|CHF|JPY|[A-Z]{3})\b|([€£$]))\s*(\d(?:[\d.,]*\d)?)|(\d(?:[\d.,]*\d)?)\s*(?:\b(EUR|USD|GBP|CHF|JPY|[A-Z]{3})\b|([€£$]))/g;
function dateValue(token: string, ctx: MessageContext) {
  const relative: Record<string, number> = {
    today: 0,
    heute: 0,
    tomorrow: 1,
    morgen: 1,
    "day after tomorrow": 2,
    übermorgen: 2,
  };
  if (Object.hasOwn(relative, token.toLowerCase())) {
    const day = localDay(ctx.occurredAt, ctx.timezone);
    return new Date(Date.parse(day) + relative[token.toLowerCase()]! * 86400000)
      .toISOString()
      .slice(0, 10);
  }
  const parts = token.split(".");
  const iso =
    parts.length === 3
      ? [parts[2], parts[1]!.padStart(2, "0"), parts[0]!.padStart(2, "0")].join(
          "-",
        )
      : token;
  return z.iso.date().safeParse(iso).success ? iso : null;
}
function inspect(ctx: MessageContext) {
  const lines = ctx.body
    .split(/\n+|(?<=[.!?])\s+(?=[A-ZÄÖÜ])/u)
    .filter((s) => s.trim());
  const matches = patterns
    .filter(([, pattern]) => pattern.test(ctx.body))
    .map(([label]) => label);
  if (
    matches.includes("partial_payment_promised") &&
    matches.includes("payment_promised")
  )
    matches.splice(matches.indexOf("payment_promised"), 1);
  const primary = matches[0] ?? "uncertain";
  const rule = patterns.find(([label]) => label === primary)?.[1];
  const quote = (lines.find((line) => rule?.test(line)) ?? lines[0] ?? ctx.body)
    .trim()
    .slice(0, 500);
  const dates = [...quote.matchAll(datePattern)];
  const fullDate = dates.length === 1 ? dateValue(dates[0]![0], ctx) : null;
  // Bare numbers can be payment amounts, even when they equal the selected invoice number.
  let clause = quote
    .replace(
      /\b(invoice|rechnung)\s+#?([\p{L}\d_/-]+)/giu,
      (text, noun: string, ref: string) =>
        ref === ctx.invoiceNumber ? noun : text,
    )
    .replace(/(?<![\p{L}\d_/-])[\p{L}]+[-/]\d[\p{L}\d_/-]*/gu, (ref) =>
      ref === ctx.invoiceNumber ? " " : ref,
    )
    .replace(datePattern, " ");
  const amounts = [...clause.matchAll(moneyPattern)];
  let amount: string | null = null,
    currency: string | null = null;
  if (amounts.length === 1) {
    const [, prefix, symbol1, first, last, suffix, symbol2] = amounts[0]!;
    const code =
      prefix ?? suffix ?? { "€": "EUR", "£": "GBP" }[symbol1 ?? symbol2 ?? ""];
    if (code)
      try {
        amount = parseAmount(first ?? last!, code, ctx.language);
        currency = code;
      } catch {
        /* Unrecognized or inexact money requires review. */
      }
  }
  clause = clause
    .replace(moneyPattern, " ")
    .toLowerCase()
    .replace(/[.,!:;()]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  // Only a complete, unconditional statement about this invoice is eligible for
  // a full promise. Free text, additional clauses, dates or invoice IDs require review.
  const simple =
    /^(?:(?:for invoice|for the invoice|zur rechnung|für rechnung) )?(?:(?:we|i) (?:will|shall) (?:pay|settle|transfer)(?: (?:the|this|our|your|invoice|balance|remaining|full|amount|in|on|by|for|payment))*|(?:wir|ich) (?:zahlen?|bezahlen?|überweisen?|begleichen?)(?: (?:die|den|der|diese|rechnung|offenen|vollen|betrag|vollständig|am|bis|zum|für))*|(?:wir werden|ich werde)(?: (?:die|den|diese|rechnung|offenen|betrag|am|bis|zum))* (?:zahlen|bezahlen|überweisen|begleichen))$/u.test(
      clause,
    );
  const extra = lines.filter(
    (s) =>
      s.trim() !== quote &&
      !/^(?:hello|hi|dear team|dear accounts team|hallo|guten tag|danke|vielen dank|thanks|thank you|best regards|kind regards|mit freundlichen grüßen)[,.! ]*$/i.test(
        s.trim(),
      ),
  );
  const clear =
    primary === "payment_promised" &&
    matches.length === 1 &&
    !!fullDate &&
    simple &&
    extra.length === 0 &&
    fullDate >= localDay(ctx.occurredAt, ctx.timezone) &&
    !risky.test(ctx.body) &&
    ctx.direction === "inbound" &&
    (amounts.length === 0 ||
      (amount === ctx.outstandingMinor && currency === ctx.currency));
  return { primary, matches, quote, fullDate, amount, currency, clear };
}
export function fallbackExtraction(ctx: MessageContext): Extraction {
  const quote = ctx.body.slice(0, 500);
  return {
    classification: "uncertain",
    secondary_classifications: [],
    summary: labels.uncertain[ctx.language === "de" ? 1 : 0],
    promised_payment_date: null,
    promised_amount_minor: null,
    currency: null,
    blocker_category: "reply_review",
    blocker_description: quote,
    evidence_quote: quote,
    date_ambiguity: true,
    requires_human_review: true,
  };
}
function excerptSummary(quote: string) {
  if (quote.length <= 200) return quote;
  const prefix = quote.slice(0, 199);
  const end = prefix.lastIndexOf(" ");
  return prefix.slice(0, end > 100 ? end : prefix.length) + "…";
}
export function mockExtraction(ctx: MessageContext): Extraction {
  const f = inspect(ctx);
  let classification = f.primary;
  if (
    classification === "payment_promised" &&
    f.amount !== null &&
    f.currency === ctx.currency &&
    BigInt(f.amount) < BigInt(ctx.outstandingMinor)
  )
    classification = "partial_payment_promised";
  const promise =
    classification === "payment_promised" ||
    classification === "partial_payment_promised";
  const ambiguous = promise && (!f.fullDate || risky.test(ctx.body));
  const category =
    issueFor[classification] ??
    (promise && !f.clear ? "unclear_promise" : null);
  return {
    classification,
    secondary_classifications: f.matches.slice(1),
    summary: excerptSummary(f.quote),
    promised_payment_date: promise && !ambiguous ? f.fullDate : null,
    promised_amount_minor: promise ? f.amount : null,
    currency: promise ? f.currency : null,
    blocker_category: category,
    blocker_description: category ? f.quote : null,
    evidence_quote: f.quote,
    date_ambiguity: ambiguous,
    requires_human_review: classification !== "unrelated" && !f.clear,
  };
}
export function validateExtraction(
  raw: unknown,
  ctx: MessageContext,
): Extraction {
  const result = extractionSchema.parse(raw);
  if (
    !result.evidence_quote.trim() ||
    !ctx.body.includes(result.evidence_quote)
  )
    throw new Error("Evidence is not grounded");
  const facts = inspect(ctx);
  // A provider disagreement cannot downgrade a detected dispute or payment claim to routine mail.
  if (
    (facts.primary === "invoice_disputed" ||
      facts.primary === "payment_claimed") &&
    result.classification !== facts.primary
  )
    return mockExtraction(ctx);
  const promise = ["payment_promised", "partial_payment_promised"].includes(
    result.classification,
  );
  if (
    (result.promised_payment_date !== null &&
      (!promise ||
        result.promised_payment_date !== facts.fullDate ||
        ![...result.evidence_quote.matchAll(datePattern)].some(
          (m) => dateValue(m[0], ctx) === facts.fullDate,
        ))) ||
    (result.promised_amount_minor !== null &&
      (!promise ||
        result.promised_amount_minor !== facts.amount ||
        result.currency !== facts.currency ||
        !result.evidence_quote.includes(facts.quote))) ||
    (result.currency !== null && result.promised_amount_minor === null)
  )
    throw new Error("Unsupported financial extraction");
  const clear =
    result.classification === "payment_promised" &&
    facts.clear &&
    !result.date_ambiguity &&
    !result.requires_human_review &&
    result.promised_payment_date === facts.fullDate &&
    result.evidence_quote.includes(facts.quote) &&
    result.secondary_classifications.length === 0;
  // Model prose is untrusted. Keep a concise, grounded summary for the invoice timeline.
  const category =
    issueFor[result.classification] ??
    (promise && !clear ? "unclear_promise" : null);
  return {
    ...result,
    summary:
      result.summary.length <= 200 && ctx.body.includes(result.summary)
        ? result.summary
        : excerptSummary(result.evidence_quote),
    blocker_category: category,
    blocker_description: category ? result.evidence_quote : null,
    date_ambiguity: result.date_ambiguity || (promise && !facts.fullDate),
    requires_human_review:
      !clear &&
      (result.classification !== "unrelated" ||
        result.requires_human_review ||
        risky.test(ctx.body) ||
        ctx.direction === "outbound" ||
        result.secondary_classifications.length > 0),
  };
}
