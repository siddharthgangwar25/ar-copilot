"use server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { categories, sanitizeBody } from "@/lib/ai/schema";
import { analyze, configuredProvider, promptVersion } from "@/lib/ai/provider";
import { getWorkspace } from "@/services/workspaces";
import { getInvoice } from "@/services/receivables";
import { analysisWriter } from "@/lib/db/analysis-writer";

const intake = z.object({
  body: z
    .string()
    .max(16000)
    .transform(sanitizeBody)
    .pipe(z.string().min(1).max(8000)),
  occurredAt: z.iso.datetime().refine((s) => Date.parse(s) <= Date.now()),
  language: z.enum(["en", "de"]),
  direction: z.enum(["inbound", "outbound"]),
});
export async function captureEmail(
  org: string,
  invoice: string,
  message: string,
  form: FormData,
): Promise<string> {
  const w = await getWorkspace(org);
  const row = await getInvoice(w, invoice);
  const parsed = intake.safeParse(Object.fromEntries(form));
  if (!z.uuid().safeParse(message).success || !parsed.success)
    return "Enter a message of up to 8,000 characters and its past date and time.";
  const ctx = {
    ...parsed.data,
    timezone: w.organizations.timezone,
    invoiceNumber: row.invoice_number,
    outstandingMinor: row.outstanding_minor,
    currency: row.currency,
  };
  const provider = configuredProvider();
  const finish = analysisWriter();
  if (!finish)
    return "Configure the local analysis writer as described in the README before analyzing email.";
  const captured = await w.client.rpc("capture_communication", {
    org,
    invoice,
    message,
    body: ctx.body,
    sent_at: ctx.occurredAt,
    message_direction: ctx.direction,
    message_language: ctx.language,
    analysis_provider: provider.name,
    analysis_model: provider.model,
    prompt: promptVersion,
    expected_revision: row.revision,
  });
  if (captured.error)
    return captured.error.code === "P0001"
      ? "This workspace has reached its daily analysis limit."
      : "Could not save the communication. Check the fields and reload before retrying.";
  const base = "/workspaces/" + org;
  if (captured.data) {
    const result = await analyze(provider, ctx);
    const saved = await finish({
      org,
      invoice,
      message,
      extraction: result.extraction,
      fallback: result.degraded,
      model_used: result.model,
      tokens_in: result.inputTokens,
      tokens_out: result.outputTokens,
    });
    if (saved.error) {
      revalidatePath(base, "layout");
      return "The email was saved, but its analysis could not be stored. Open its entry in communication history to review it.";
    }
  }
  revalidatePath(base, "layout");
  redirect(base + "/invoices/" + invoice + "/communications/" + message);
}
const note = z.string().trim().min(1).max(500);
const review = z.discriminatedUnion("kind", [
  z.object({ kind: z.enum(["dismiss", "record_only"]) }),
  z.object({ kind: z.literal("promise"), date: z.iso.date(), note }),
  z.object({ kind: z.literal("blocker"), category: z.enum(categories), note }),
]);
export async function reviewEmail(
  org: string,
  invoice: string,
  message: string,
  version: string,
  form: FormData,
): Promise<string> {
  const w = await getWorkspace(org);
  const choice = review.safeParse(Object.fromEntries(form));
  if (
    !choice.success ||
    !z.uuid().safeParse(invoice).success ||
    !z.uuid().safeParse(message).success ||
    !/^[1-9]\d{0,18}$/.test(version)
  )
    return "Check the decision, date and reviewer note.";
  const { error } = await w.client.rpc("review_communication", {
    org,
    invoice,
    message,
    expected_revision: version,
    choice: choice.data,
  });
  if (error) {
    if (error.code === "40001")
      return "The invoice or review changed. Reload before confirming.";
    if (error.code === "22023") return error.message;
    return "The review could not be saved.";
  }
  revalidatePath("/workspaces/" + org, "layout");
  redirect(
    "/workspaces/" +
      org +
      "/invoices/" +
      invoice +
      "/communications/" +
      message,
  );
}
