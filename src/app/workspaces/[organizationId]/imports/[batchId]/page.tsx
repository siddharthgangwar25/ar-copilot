import Link from "next/link";
import { notFound } from "next/navigation";
import { z } from "zod";
import { getWorkspace } from "@/services/workspaces";
import { pageNumber, pageSize } from "@/services/receivables";
import { money } from "@/domain/receivables/money";
import { PageLinks } from "@/components/page-links";
import { CommitButton } from "@/features/imports/commit-button";

export default async function Preview({
  params,
  searchParams,
}: {
  params: Promise<{ organizationId: string; batchId: string }>;
  searchParams: Promise<{ page?: string; filter?: string }>;
}) {
  const { organizationId, batchId } = await params;
  const { client, userId } = await getWorkspace(organizationId);
  if (!z.uuid().safeParse(batchId).success) notFound();
  const { data, error } = await client
    .from("import_summaries")
    .select("*")
    .eq("organization_id", organizationId)
    .eq("id", batchId)
    .maybeSingle();
  if (error) throw new Error("Could not load this import.");
  if (!data) notFound();
  const b = z
    .object({
      source: z.string(),
      snapshot_at: z.string(),
      created_by: z.uuid(),
      committed_at: z.string().nullable(),
      total: z.int(),
      inserted: z.int(),
      updated: z.int(),
      refreshed: z.int(),
      unchanged: z.int(),
      review: z.int(),
    })
    .parse(data);
  const search = await searchParams,
    page = pageNumber(search.page),
    onlyIssues = search.filter === "review";
  let query = client
    .from("import_rows")
    .select(
      "line,invoice_number,external_id,customer_name,customer_email,issue_date,due_date,currency,original_minor::text,outstanding_minor::text,disposition,reason",
    )
    .eq("organization_id", organizationId)
    .eq("batch_id", batchId);
  if (onlyIssues) query = query.eq("disposition", "review");
  const rows = await query
    .order("line")
    .range((page - 1) * pageSize, page * pageSize - 1);
  if (rows.error) throw new Error("Could not load preview rows.");
  const items = z
    .array(
      z.object({
        line: z.int(),
        invoice_number: z.string(),
        external_id: z.string(),
        customer_name: z.string(),
        customer_email: z.string(),
        issue_date: z.string(),
        due_date: z.string(),
        currency: z.string(),
        original_minor: z.string().regex(/^\d+$/),
        outstanding_minor: z.string().regex(/^\d+$/),
        disposition: z.string(),
        reason: z.string().nullable(),
      }),
    )
    .parse(rows.data);
  const path = "/workspaces/" + organizationId + "/imports",
    self = path + "/" + batchId;
  return (
    <>
      <h1 className="title">
        {b.committed_at ? "Import complete" : "Import preview"}
      </h1>
      <p className="mt-2 text-slate-600">
        {b.source} · Balance snapshot {new Date(b.snapshot_at).toISOString()}
      </p>
      <dl className="mt-6 flex flex-wrap gap-5">
        {Object.entries({
          Rows: b.total,
          New: b.inserted,
          Updated: b.updated,
          "Verified again": b.refreshed,
          Unchanged: b.unchanged,
          "Needs review": b.review,
        }).map(([k, v]) => (
          <div key={k}>
            <dt className="text-sm text-slate-600">{k}</dt>
            <dd className="text-xl font-semibold">{v}</dd>
          </div>
        ))}
      </dl>
      {b.review > 0 && (
        <p className="mt-5 text-amber-900">
          Resolve flagged rows and preview the file again.{" "}
          <Link
            className="text-link"
            href={onlyIssues ? self : self + "?filter=review"}
          >
            {onlyIssues ? "Show all rows" : "Show flagged rows"}
          </Link>
        </p>
      )}
      {!b.review && !b.committed_at && b.created_by === userId && (
        <CommitButton org={organizationId} batch={batchId} />
      )}
      <div className="mt-5 flex gap-5">
        <Link className="text-link" href={path}>
          Start another import
        </Link>
        <Link className="text-link" href={"/workspaces/" + organizationId}>
          View dashboard
        </Link>
      </div>
      <div className="table-wrap">
        <table>
          <caption className="sr-only">Import rows</caption>
          <thead>
            <tr>
              {[
                "Row",
                "Invoice",
                "Customer",
                "Issued / due",
                "Original",
                "Outstanding",
                "Result",
              ].map((s) => (
                <th key={s}>{s}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {items.map((r) => (
              <tr key={r.line}>
                <td>{r.line}</td>
                <td>
                  {r.invoice_number}
                  {r.external_id !== r.invoice_number && (
                    <small className="block">{r.external_id}</small>
                  )}
                </td>
                <td>
                  {r.customer_name}
                  <small className="block">{r.customer_email}</small>
                </td>
                <td>
                  {r.issue_date}
                  <br />
                  {r.due_date}
                </td>
                <td>{money(r.original_minor, r.currency)}</td>
                <td>{money(r.outstanding_minor, r.currency)}</td>
                <td>{r.reason ?? r.disposition}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <PageLinks
        page={page}
        total={onlyIssues ? b.review : b.total}
        path={self + (onlyIssues ? "?filter=review" : "")}
      />
    </>
  );
}
