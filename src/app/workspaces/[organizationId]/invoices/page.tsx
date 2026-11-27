import Link from "next/link";
import { PageLinks } from "@/components/page-links";
import { money } from "@/domain/receivables/money";
import { listInvoices, pageNumber } from "@/services/receivables";
import { getWorkspace } from "@/services/workspaces";

export default async function Invoices({
  params,
  searchParams,
}: {
  params: Promise<{ organizationId: string }>;
  searchParams: Promise<{ page?: string }>;
}) {
  const { organizationId } = await params;
  const workspace = await getWorkspace(organizationId);
  const page = pageNumber((await searchParams).page);
  const { rows, total } = await listInvoices(workspace, page);
  const base = "/workspaces/" + organizationId + "/invoices";
  return (
    <>
      <p className="mb-1 text-sm text-slate-600">
        {workspace.organizations.name}
      </p>
      <h1 className="title">Invoices</h1>
      {total === 0 ? (
        <p className="mt-6">
          No invoices yet.{" "}
          <Link
            className="text-link"
            href={"/workspaces/" + organizationId + "/imports"}
          >
            Import a CSV
          </Link>
        </p>
      ) : (
        <>
          <div className="table-wrap">
            <table>
              <caption className="sr-only">
                Invoices ordered by due date
              </caption>
              <thead>
                <tr>
                  {[
                    "Invoice",
                    "Customer",
                    "Due date",
                    "Outstanding",
                    "Payment status",
                  ].map((h) => (
                    <th key={h}>{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {rows.map((r) => (
                  <tr key={r.id}>
                    <td>
                      <Link className="text-link" href={base + "/" + r.id}>
                        {r.invoice_number}
                      </Link>
                    </td>
                    <td>{r.company_name}</td>
                    <td>{r.due_date}</td>
                    <td className="tabular-nums">
                      {money(r.outstanding_minor, r.currency)}
                    </td>
                    <td>{r.payment_status.replaceAll("_", " ")}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <PageLinks page={page} total={total} path={base} />
        </>
      )}
    </>
  );
}
