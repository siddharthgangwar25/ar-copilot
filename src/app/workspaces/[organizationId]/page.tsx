import { getWorkspace } from "@/services/workspaces";
import { dashboard } from "@/services/receivables";
import { AgingChart } from "@/features/dashboard/aging-chart";
import { money } from "@/domain/receivables/money";
import Link from "next/link";
import { actionQueue } from "@/services/workflow";
import { calendarDays } from "@/domain/prioritization/workflow";

export default async function OrganizationPage({
  params,
}: {
  params: Promise<{ organizationId: string }>;
}) {
  const { organizationId } = await params;
  const workspace = await getWorkspace(organizationId);
  const { organizations: org, role } = workspace;
  const [{ totals, lastVerified, unverified }, { entries, today }] =
    await Promise.all([dashboard(workspace), actionQueue(workspace)]);
  const actions = entries.filter(
    (e) =>
      e.recommendation.lane === "followup" ||
      e.recommendation.lane === "review",
  );
  const soon = entries.filter(
    ({ invoice, recommendation }) =>
      invoice.promised_date &&
      recommendation.lane !== "closed" &&
      invoice.promised_date >= today &&
      calendarDays(today, invoice.promised_date) < 7,
  );
  const bands = [
    "Not overdue",
    "1–30 days",
    "31–60 days",
    "61–90 days",
    "Over 90 days",
  ];
  return (
    <>
      <h1 className="text-4xl font-semibold tracking-tight">{org.name}</h1>
      <h2 className="mt-8 text-2xl font-semibold">Receivables overview</h2>
      {lastVerified && (
        <p className="mt-1 text-sm text-slate-600">
          Latest balance snapshot ·{" "}
          {new Intl.DateTimeFormat("en-GB", {
            dateStyle: "medium",
            timeStyle: "short",
            timeZone: org.timezone,
          }).format(new Date(lastVerified))}{" "}
          ({org.timezone})
        </p>
      )}
      {unverified > 0 && (
        <p className="mt-4 text-amber-900">
          {unverified} unverified invoices excluded from balances.
        </p>
      )}
      {!totals.length && (
        <p className="mt-4">
          No invoices yet.{" "}
          <Link
            className="text-link"
            href={"/workspaces/" + org.id + "/imports"}
          >
            Import a CSV
          </Link>
        </p>
      )}
      <div className="mt-5 grid gap-6">
        {totals.map((t) => {
          const largest = t.bands.reduce((a, b) => (a > b ? a : b), 0n);
          return (
            <section
              aria-label={t.currency + " receivables"}
              key={t.currency}
              className="rounded-lg border border-stone-200 bg-white p-5 sm:p-7"
            >
              <h3 className="font-semibold">{t.currency} receivables</h3>
              <dl className="mt-4 grid gap-4 sm:grid-cols-3">
                {Object.entries({
                  Outstanding: money(t.outstanding, t.currency),
                  "Overdue balance": money(t.overdue, t.currency),
                  "Overdue invoices": t.overdueCount,
                }).map(([k, v]) => (
                  <div key={k}>
                    <dt className="text-sm text-slate-600">{k}</dt>
                    <dd className="mt-1 text-xl font-semibold tabular-nums">
                      {v}
                    </dd>
                  </div>
                ))}
              </dl>
              <AgingChart
                rows={t.bands.map((n, i) => ({
                  label: bands[i]!,
                  amount: money(n, t.currency),
                  relative: largest ? Number((n * 10000n) / largest) : 0,
                }))}
              />
            </section>
          );
        })}
      </div>
      <section className="mt-8 max-w-3xl rounded-lg border border-stone-200 bg-white p-5">
        <h2 className="text-xl font-semibold">Priority actions</h2>
        <p className="mt-2">
          {actions.length} invoices requiring action · {soon.length} confirmed
          promises due in the next seven days
        </p>
        <ol className="my-4 divide-y divide-stone-200">
          {actions.slice(0, 5).map(({ invoice, recommendation }) => (
            <li key={invoice.id} className="py-2">
              <Link
                className="text-link"
                href={"/workspaces/" + org.id + "/invoices/" + invoice.id}
              >
                {invoice.invoice_number} · {invoice.company_name}
              </Link>
              <p>{recommendation.action}</p>
            </li>
          ))}
        </ol>
        <Link
          className="text-link"
          href={
            "/workspaces/" +
            org.id +
            "/action-queue?lane=" +
            (actions[0]?.recommendation.lane ?? "followup")
          }
        >
          Open action queue
        </Link>
      </section>
      <section className="mt-10 max-w-2xl border-t-2 border-emerald-800 pt-5">
        <h2 className="text-xl font-semibold">Workspace details</h2>
        <dl className="mt-4 divide-y divide-stone-200">
          {Object.entries({
            "Your role": role,
            "Time zone": org.timezone,
            Currency: org.default_currency,
            Language: org.default_language === "de" ? "German" : "English",
          }).map(([key, value]) => (
            <div
              key={key}
              className="flex flex-wrap justify-between gap-2 py-3"
            >
              <dt className="text-slate-600">{key}</dt>
              <dd className="font-medium">{value}</dd>
            </div>
          ))}
        </dl>
      </section>
    </>
  );
}
