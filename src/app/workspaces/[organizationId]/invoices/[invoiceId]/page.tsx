import { money } from "@/domain/receivables/money";
import { getInvoice } from "@/services/receivables";
import { getWorkspace } from "@/services/workspaces";

export default async function InvoiceDetail({
  params,
}: {
  params: Promise<{ organizationId: string; invoiceId: string }>;
}) {
  const { organizationId, invoiceId } = await params;
  const workspace = await getWorkspace(organizationId);
  const row = await getInvoice(workspace, invoiceId);
  const fields = {
    Customer: row.company_name,
    Contact: row.primary_contact_email ?? "Unavailable",
    Issued: row.issue_date,
    Due: row.due_date,
    "Original amount": money(row.original_minor, row.currency),
    "Outstanding balance": money(row.outstanding_minor, row.currency),
    "Payment status": row.payment_status.replaceAll("_", " "),
    "Workflow status": row.workflow_status.replaceAll("_", " "),
    "Days overdue": row.days_overdue ?? "Not applicable",
    "Last verified": row.last_verified_at ?? "Unverified",
    Source: row.source,
    "Source invoice ID": row.external_invoice_id,
  };
  return (
    <>
      <p className="mb-1 text-sm text-slate-600">
        {workspace.organizations.name}
      </p>
      <h1 className="title">{row.invoice_number}</h1>
      <dl className="mt-6 max-w-2xl divide-y divide-stone-200">
        {Object.entries(fields).map(([label, value]) => (
          <div
            className="flex flex-wrap justify-between gap-3 py-3"
            key={label}
          >
            <dt className="text-slate-600">{label}</dt>
            <dd className="font-medium tabular-nums">{value}</dd>
          </div>
        ))}
      </dl>
    </>
  );
}
