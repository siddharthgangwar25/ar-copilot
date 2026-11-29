import { money } from "@/domain/receivables/money";
import { getInvoice, pageNumber } from "@/services/receivables";
import { getWorkspace } from "@/services/workspaces";
import {
  localDay,
  recommend,
  promiseStatus,
  blockerLabels,
  balanceReviewReason,
  effectiveWorkflowStatus,
} from "@/domain/prioritization/workflow";
import { invoiceActivity, dateTime } from "@/services/workflow";
import { WorkflowForm } from "@/features/action-queue/workflow-form";
import { PageLinks } from "@/components/page-links";
import { randomUUID } from "node:crypto";
import Link from "next/link";
import { communicationList } from "@/services/communications";

export default async function InvoiceDetail({
  params,
  searchParams,
}: {
  params: Promise<{ organizationId: string; invoiceId: string }>;
  searchParams: Promise<{ page?: string }>;
}) {
  const { organizationId, invoiceId } = await params;
  const workspace = await getWorkspace(organizationId);
  const row = await getInvoice(workspace, invoiceId);
  const { timezone } = workspace.organizations;
  const today = localDay(new Date(), timezone);
  const recommendation = recommend(row, today, timezone);
  const page = pageNumber((await searchParams).page);
  const [history, communications] = await Promise.all([
    invoiceActivity(workspace, invoiceId, page),
    communicationList(workspace, invoiceId, 1, 1),
  ]);
  const mailPath =
    "/workspaces/" +
    organizationId +
    "/invoices/" +
    invoiceId +
    "/communications";
  const latest = communications.rows[0];
  const fields = {
    Customer: row.company_name,
    Contact: row.primary_contact_email ?? "Unavailable",
    Issued: row.issue_date,
    Due: row.due_date,
    "Original amount": money(row.original_minor, row.currency),
    "Outstanding balance": money(row.outstanding_minor, row.currency),
    "Payment status": row.payment_status.replaceAll("_", " "),
    "Workflow status": effectiveWorkflowStatus(row, today, recommendation.lane),
    "Payment promise": row.promised_date
      ? promiseStatus(row, today) +
        " · " +
        row.promised_date +
        " · " +
        money(row.promised_minor!, row.currency)
      : "None recorded",
    "Snoozed until":
      row.snoozed_until && row.snoozed_until > today
        ? row.snoozed_until
        : "No active snooze",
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
      <section className="mt-8 max-w-2xl border-t-2 border-emerald-800 pt-4">
        <h2 className="text-xl font-semibold">Next action</h2>
        <p className="mt-3 font-semibold">{recommendation.action}</p>
        <p>{recommendation.reason}</p>
        {recommendation.lane === "waiting" && (
          <p>Eligible from {recommendation.nextDate}</p>
        )}
        {row.open_items.length > 0 && (
          <ul className="mt-3 list-disc pl-5">
            {row.open_items.map((b) => (
              <li key={b.id}>
                {blockerLabels[b.category]} · {b.description}
              </li>
            ))}
          </ul>
        )}
        {recommendation.lane !== "closed" &&
          BigInt(row.outstanding_minor) > 0n && (
            <WorkflowForm
              key={row.revision}
              org={organizationId}
              invoice={row}
              request={randomUUID()}
              canPromise={!balanceReviewReason(row, today, timezone)}
            />
          )}
      </section>
      <section className="mt-8 max-w-2xl">
        <h2 className="text-xl font-semibold">Communications</h2>
        {latest && (
          <p className="mt-2">
            <Link
              className="text-link"
              href={mailPath + "/" + latest.communication_id}
            >
              Latest email review
            </Link>{" "}
            · {latest.state} · {latest.result?.summary ?? "Awaiting analysis"}
          </p>
        )}
        <Link className="text-link mt-2 inline-block" href={mailPath}>
          Record or review email
        </Link>
      </section>
      <section className="mt-8 max-w-2xl">
        <h2 className="text-xl font-semibold">Activity history</h2>
        <ol
          aria-label="Invoice activity, newest first"
          className="mt-3 divide-y divide-stone-200"
        >
          {history.rows.map((event) => (
            <li key={event.id} className="py-3">
              <time
                className="text-sm text-slate-600"
                dateTime={event.occurred_at}
              >
                {dateTime(event.occurred_at, timezone)} · {timezone}
              </time>
              <p>{event.description}</p>
            </li>
          ))}
        </ol>
        <PageLinks
          path={"/workspaces/" + organizationId + "/invoices/" + invoiceId}
          page={page}
          total={history.total}
        />
      </section>
    </>
  );
}
