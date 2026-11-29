import { notFound } from "next/navigation";
import { z } from "zod";
import { pageSize, type Workspace } from "./receivables";
import { extractionSchema } from "@/lib/ai/schema";

const header = z.object({
  communication_id: z.uuid(),
  state: z.enum(["pending", "ready", "confirmed", "dismissed"]),
  occurred_at: z.string(),
  direction: z.enum(["inbound", "outbound"]),
  language: z.enum(["en", "de"]),
  result: z.unknown(),
});
export async function communicationList(
  w: Workspace,
  invoice: string,
  page: number,
  limit = pageSize,
) {
  const { data, count, error } = await w.client
    .from("communication_reviews")
    .select("communication_id,state,occurred_at,direction,language,result", {
      count: "exact",
    })
    .eq("organization_id", w.organizations.id)
    .eq("invoice_id", invoice)
    .order("occurred_at", { ascending: false })
    .order("communication_id")
    .range((page - 1) * limit, page * limit - 1);
  if (error) throw new Error("Could not load communications.");
  return {
    rows: header
      .array()
      .parse(data)
      .map((row) => ({
        ...row,
        result: extractionSchema.safeParse(row.result).data,
      })),
    total: count ?? 0,
  };
}
const detail = header.extend({
  sanitized_body: z.string(),
  degraded: z.boolean(),
  model: z.string(),
  provider: z.string(),
  prompt_version: z.string(),
  reviewed_at: z.string().nullable(),
  decision: z.record(z.string(), z.string()).nullable(),
});
export async function communicationDetail(
  w: Workspace,
  invoice: string,
  message: string,
) {
  if (!z.uuid().safeParse(message).success) notFound();
  const { data, error } = await w.client
    .from("communication_reviews")
    .select("*")
    .eq("organization_id", w.organizations.id)
    .eq("invoice_id", invoice)
    .eq("communication_id", message)
    .maybeSingle();
  if (error) throw new Error("Could not load the communication.");
  if (!data) notFound();
  const row = detail.parse(data);
  return { ...row, result: extractionSchema.safeParse(row.result).data };
}
