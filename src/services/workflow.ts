import { z } from "zod";
import {
  localDay,
  recommend,
  workflowInvoice,
  type WorkflowInvoice,
  type Recommendation,
} from "@/domain/prioritization/workflow";
import { pageSize, type Workspace } from "./receivables";

export type QueueEntry = {
  invoice: WorkflowInvoice;
  recommendation: Recommendation;
};

export async function actionQueue(workspace: Workspace) {
  const { id, timezone } = workspace.organizations;
  const today = localDay(new Date(), timezone);
  const entries: QueueEntry[] = [];
  // Keyset pagination keeps the queue independent of PostgREST's response cap.
  let cursor: string | undefined;
  for (;;) {
    let query = workspace.client
      .from("invoice_workflow")
      .select("*")
      .eq("organization_id", id)
      .order("id")
      .limit(500);
    if (cursor) query = query.gt("id", cursor);
    const { data, error } = await query;
    if (error) throw new Error("Could not load the action queue.");
    const rows = z.array(workflowInvoice).parse(data);
    for (const invoice of rows)
      entries.push({
        invoice,
        recommendation: recommend(invoice, today, timezone),
      });
    if (rows.length < 500) break;
    cursor = rows.at(-1)!.id;
  }
  entries.sort(
    (a, b) =>
      b.recommendation.priority - a.recommendation.priority ||
      a.invoice.due_date.localeCompare(b.invoice.due_date) ||
      a.invoice.id.localeCompare(b.invoice.id),
  );
  return { entries, today };
}

const activity = z.object({
  id: z.uuid(),
  event_type: z.string(),
  occurred_at: z.string(),
  description: z.string(),
});
export async function invoiceActivity(
  workspace: Workspace,
  invoiceId: string,
  page: number,
) {
  const { data, error, count } = await workspace.client
    .from("invoice_activity")
    .select("id,event_type,occurred_at,description", { count: "exact" })
    .eq("organization_id", workspace.organizations.id)
    .eq("invoice_id", invoiceId)
    .order("occurred_at", { ascending: false })
    .order("id")
    .range((page - 1) * pageSize, page * pageSize - 1);
  if (error) throw new Error("Could not load invoice activity.");
  return { rows: z.array(activity).parse(data), total: count ?? 0 };
}

export function dateTime(value: string, timezone: string) {
  return new Intl.DateTimeFormat("en-GB", {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone: timezone,
  }).format(new Date(value));
}
