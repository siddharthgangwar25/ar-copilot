import { z } from "zod";
export const classifications = [
  "payment_promised",
  "payment_claimed",
  "partial_payment_promised",
  "invoice_copy_requested",
  "missing_purchase_order",
  "internal_approval_pending",
  "invoice_disputed",
  "payment_details_requested",
  "extension_requested",
  "out_of_office",
  "unrelated",
  "uncertain",
] as const;
export type Classification = (typeof classifications)[number];
export const categories = [
  "payment_claim",
  "unclear_promise",
  "invoice_copy",
  "missing_po",
  "dispute",
  "reply_review",
  "other",
] as const;
export const extractionSchema = z.strictObject({
  classification: z.enum(classifications),
  secondary_classifications: z.array(z.enum(classifications)).max(11),
  summary: z.string().min(1).max(500),
  promised_payment_date: z.iso.date().nullable(),
  promised_amount_minor: z
    .string()
    .regex(/^\d{1,19}$/)
    .nullable(),
  currency: z
    .string()
    .regex(/^[A-Z]{3}$/)
    .nullable(),
  blocker_category: z.enum(categories).nullable(),
  blocker_description: z.string().max(500).nullable(),
  evidence_quote: z.string().min(1).max(500),
  date_ambiguity: z.boolean(),
  requires_human_review: z.boolean(),
});
export type Extraction = z.infer<typeof extractionSchema>;
export type MessageContext = {
  body: string;
  occurredAt: string;
  timezone: string;
  direction: "inbound" | "outbound";
  language: "en" | "de";
  invoiceNumber: string;
  outstandingMinor: string;
  currency: string;
};
export const labels: Record<Classification, [string, string]> = {
  payment_promised: ["Payment promise", "Zahlungszusage"],
  partial_payment_promised: ["Partial payment promise", "Teilzahlungszusage"],
  payment_claimed: ["Claimed payment", "Gemeldete Zahlung"],
  invoice_copy_requested: [
    "Invoice copy requested",
    "Rechnungskopie angefordert",
  ],
  missing_purchase_order: ["Missing purchase order", "Fehlende Bestellnummer"],
  internal_approval_pending: [
    "Internal approval pending",
    "Interne Freigabe ausstehend",
  ],
  invoice_disputed: ["Invoice disputed", "Rechnung beanstandet"],
  payment_details_requested: [
    "Payment details requested",
    "Zahlungsdaten angefordert",
  ],
  extension_requested: ["Extension requested", "Fristverlängerung angefragt"],
  out_of_office: ["Out of office", "Abwesenheitsmeldung"],
  unrelated: ["Unrelated message", "Sachfremde Nachricht"],
  uncertain: ["Unclear message", "Unklare Nachricht"],
};
export const issueFor: Partial<
  Record<Classification, (typeof categories)[number]>
> = {
  payment_claimed: "payment_claim",
  partial_payment_promised: "unclear_promise",
  invoice_copy_requested: "invoice_copy",
  missing_purchase_order: "missing_po",
  internal_approval_pending: "other",
  invoice_disputed: "dispute",
  payment_details_requested: "other",
  extension_requested: "unclear_promise",
  out_of_office: "other",
  uncertain: "reply_review",
};
export function sanitizeBody(raw: string) {
  return raw
    .normalize("NFC")
    .replace(/\r\n?/g, "\n")
    .replace(/[\p{Cc}\p{Cf}]/gu, (c) => (c === "\n" || c === "\t" ? c : ""))
    .trim();
}
