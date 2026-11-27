import { notFound } from "next/navigation";
import { z } from "zod";
import type { getWorkspace } from "./workspaces";
import { workflowInvoice } from "@/domain/prioritization/workflow";

export type Workspace = Awaited<ReturnType<typeof getWorkspace>>;
export const pageSize = 50;
export function pageNumber(value?: string | string[]) {
  const result = z.coerce
    .number()
    .int()
    .min(1)
    .max(1_000_000)
    .safeParse(value ?? 1);
  return result.success ? result.data : 1;
}

const minor = z.string().regex(/^\d+$/);
const invoice = z.object({
  id: z.uuid(),
  invoice_number: z.string(),
  company_name: z.string(),
  primary_contact_email: z.string().nullable(),
  issue_date: z.iso.date(),
  due_date: z.iso.date(),
  currency: z.string(),
  original_minor: minor,
  outstanding_minor: minor,
  payment_status: z.string(),
  workflow_status: z.string(),
  source: z.string(),
  external_invoice_id: z.string(),
  last_verified_at: z.string().nullable(),
  days_overdue: z.int().nonnegative().nullable(),
});

export async function listInvoices(workspace: Workspace, page: number) {
  const { data, error, count } = await workspace.client
    .from("invoice_register")
    .select("*", { count: "exact" })
    .eq("organization_id", workspace.organizations.id)
    .order("due_date")
    .order("id")
    .range((page - 1) * pageSize, page * pageSize - 1);
  if (error) throw new Error("Could not load invoices.");
  return { rows: z.array(invoice).parse(data), total: count ?? 0 };
}

export async function getInvoice(workspace: Workspace, id: string) {
  if (!z.uuid().safeParse(id).success) notFound();
  const { data, error } = await workspace.client
    .from("invoice_workflow")
    .select("*")
    .eq("organization_id", workspace.organizations.id)
    .eq("id", id)
    .maybeSingle();
  if (error) throw new Error("Could not load the invoice.");
  if (!data) notFound();
  return invoice.extend(workflowInvoice.shape).parse(data);
}

const bucket = z.object({
  currency: z.string(),
  band: z.int().min(0).max(4).nullable(),
  invoice_count: z.int(),
  balance_minor: minor,
  unverified_count: z.int(),
  last_verified_at: z.string().nullable(),
});

export async function dashboard(workspace: Workspace) {
  // PostgreSQL aggregates before PostgREST paginates. Page even the grouped results
  // so the API's configured row cap never truncates a multi-currency workspace.
  const groups: z.infer<typeof bucket>[] = [];
  for (let offset = 0; ; offset += 500) {
    const { data, error } = await workspace.client
      .from("receivables_by_age")
      .select("*")
      .eq("organization_id", workspace.organizations.id)
      .order("currency")
      .order("band")
      .range(offset, offset + 499);
    if (error) throw new Error("Could not load receivables.");
    const rows = z.array(bucket).parse(data);
    groups.push(...rows);
    if (rows.length < 500) break;
  }
  const totals = new Map<
    string,
    {
      currency: string;
      outstanding: bigint;
      overdue: bigint;
      overdueCount: number;
      bands: bigint[];
    }
  >();
  let lastVerified: string | null = null,
    unverified = 0;
  for (const row of groups) {
    let total = totals.get(row.currency);
    if (!total) {
      total = {
        currency: row.currency,
        outstanding: 0n,
        overdue: 0n,
        overdueCount: 0,
        bands: [0n, 0n, 0n, 0n, 0n],
      };
      totals.set(row.currency, total);
    }
    if (
      row.last_verified_at &&
      (!lastVerified ||
        Date.parse(row.last_verified_at) > Date.parse(lastVerified))
    )
      lastVerified = row.last_verified_at;
    unverified += row.unverified_count;
    if (row.band === null) continue;
    const amount = BigInt(row.balance_minor);
    total.bands[row.band] = amount;
    total.outstanding += amount;
    if (row.band > 0) {
      total.overdue += amount;
      total.overdueCount += row.invoice_count;
    }
  }
  return { totals: [...totals.values()], lastVerified, unverified };
}
