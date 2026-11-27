import Link from "next/link";
import { z } from "zod";
import { PageLinks } from "@/components/page-links";
import {
  blockerLabels,
  lanes,
  laneLabels,
  promiseStatus,
  localDay,
} from "@/domain/prioritization/workflow";
import { money } from "@/domain/receivables/money";
import { pageNumber, pageSize } from "@/services/receivables";
import { actionQueue } from "@/services/workflow";
import { getWorkspace } from "@/services/workspaces";

export default async function QueuePage({
  params,
  searchParams,
}: {
  params: Promise<{ organizationId: string }>;
  searchParams: Promise<{ lane?: string; q?: string; page?: string }>;
}) {
  const { organizationId } = await params;
  const workspace = await getWorkspace(organizationId);
  const { entries, today } = await actionQueue(workspace);
  const filters = await searchParams;
  const lane = z.enum(lanes).catch("followup").parse(filters.lane);
  const q = z.string().trim().max(160).catch("").parse(filters.q);
  const matches = entries.filter(({ invoice }) =>
    [invoice.company_name, invoice.invoice_number].some((s) =>
      s.toLowerCase().includes(q.toLowerCase()),
    ),
  );
  const rows = matches.filter((e) => e.recommendation.lane === lane);
  const page = Math.min(
    pageNumber(filters.page),
    Math.max(1, Math.ceil(rows.length / pageSize)),
  );
  const base = "/workspaces/" + organizationId;
  const path = (tab: string) =>
    base + "/action-queue?" + new URLSearchParams({ lane: tab, q });
  return (
    <>
      <p className="mb-1 text-sm text-slate-600">
        {workspace.organizations.name} · {today}
      </p>
      <h1 className="title">Action queue</h1>
      <nav aria-label="Queue filters" className="mt-6 flex flex-wrap gap-2">
        {lanes.map((tab) => (
          <Link
            key={tab}
            href={path(tab)}
            aria-current={tab === lane ? "page" : undefined}
            className={tab === lane ? "queue-tab selected" : "queue-tab"}
          >
            {laneLabels[tab]} ·{" "}
            {matches.filter((e) => e.recommendation.lane === tab).length}
          </Link>
        ))}
      </nav>
      <form className="mt-5 flex flex-wrap items-end gap-3">
        <input type="hidden" name="lane" value={lane} />
        <label className="field">
          Find invoice or customer
          <input type="search" name="q" defaultValue={q} maxLength={160} />
        </label>
        <button className="primary">Search</button>
      </form>
      {rows.length === 0 ? (
        <p className="mt-6">
          No matching invoices in {laneLabels[lane].toLowerCase()}.
        </p>
      ) : (
        <>
          <div className="table-wrap">
            <table>
              <caption className="sr-only">
                {laneLabels[lane]} ordered by priority, highest first
              </caption>
              <thead>
                <tr>
                  {[
                    "Invoice / customer",
                    "Balance / age",
                    "Recommended action",
                    "Workflow",
                    "Priority",
                  ].map((s) => (
                    <th key={s}>{s}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {rows
                  .slice((page - 1) * pageSize, page * pageSize)
                  .map(({ invoice: i, recommendation: r }) => (
                    <tr key={i.id}>
                      <td>
                        <Link
                          className="text-link"
                          href={base + "/invoices/" + i.id}
                        >
                          {i.invoice_number}
                        </Link>
                        <p>{i.company_name}</p>
                      </td>
                      <td className="tabular-nums">
                        {money(i.outstanding_minor, i.currency)}
                        <p>
                          {i.days_overdue === null
                            ? "Aging not applicable"
                            : i.days_overdue + " days past due"}
                        </p>
                      </td>
                      <td>
                        <strong>{r.action}</strong>
                        <p>{r.reason}</p>
                        {r.lane === "waiting" && (
                          <p>Eligible from {r.nextDate}</p>
                        )}
                      </td>
                      <td>
                        {i.promised_date && (
                          <p>
                            {promiseStatus(i, today)} promise ·{" "}
                            {i.promised_date}
                          </p>
                        )}
                        {i.open_items.map((b) => (
                          <p key={b.id}>{blockerLabels[b.category]}</p>
                        ))}
                        <p>
                          Last contact ·{" "}
                          {i.last_communication_at
                            ? localDay(
                                i.last_communication_at,
                                workspace.organizations.timezone,
                              )
                            : "None recorded"}
                        </p>
                      </td>
                      <td className="tabular-nums">{r.priority}</td>
                    </tr>
                  ))}
              </tbody>
            </table>
          </div>
          <PageLinks path={path(lane)} page={page} total={rows.length} />
        </>
      )}
    </>
  );
}
