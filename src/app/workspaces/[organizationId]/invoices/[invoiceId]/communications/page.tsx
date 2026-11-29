import Link from "next/link";
import { randomUUID } from "node:crypto";
import { PageLinks } from "@/components/page-links";
import { IntakeForm } from "@/features/communications/forms";
import { getWorkspace } from "@/services/workspaces";
import { getInvoice, pageNumber } from "@/services/receivables";
import { communicationList } from "@/services/communications";
import { dateTime } from "@/services/workflow";
export default async function Communications({
  params,
  searchParams,
}: {
  params: Promise<{ organizationId: string; invoiceId: string }>;
  searchParams: Promise<{ page?: string }>;
}) {
  const { organizationId: org, invoiceId: invoice } = await params;
  const w = await getWorkspace(org);
  const row = await getInvoice(w, invoice);
  const page = pageNumber((await searchParams).page);
  const history = await communicationList(w, invoice, page);
  const base = "/workspaces/" + org + "/invoices/" + invoice;
  return (
    <>
      <Link className="text-link" href={base}>
        {row.invoice_number} · {row.company_name}
      </Link>
      <h1 className="title mt-4">Invoice communications</h1>
      <p className="mt-2">
        Paste one email for this invoice. Review its source and evidence before
        applying a change.
      </p>
      <IntakeForm
        org={org}
        invoice={invoice}
        message={randomUUID()}
        language={w.organizations.default_language}
      />
      <h2 className="mt-8 text-xl font-semibold">Communication history</h2>
      {history.total === 0 ? (
        <p className="mt-3">No emails recorded.</p>
      ) : (
        <>
          <ul className="mt-3 divide-y divide-stone-200">
            {history.rows.map((r) => (
              <li className="py-3" key={r.communication_id}>
                <Link
                  className="text-link"
                  href={base + "/communications/" + r.communication_id}
                >
                  {r.direction === "inbound" ? "Incoming" : "Outgoing"} email ·{" "}
                  {dateTime(r.occurred_at, w.organizations.timezone)}
                </Link>
                <p>
                  {r.result?.summary ?? "Awaiting analysis"} · {r.state}
                </p>
              </li>
            ))}
          </ul>
          <PageLinks
            page={page}
            total={history.total}
            path={base + "/communications"}
          />
        </>
      )}
    </>
  );
}
