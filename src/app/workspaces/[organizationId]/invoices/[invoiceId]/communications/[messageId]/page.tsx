import Link from "next/link";
import { ReviewForm } from "@/features/communications/forms";
import { getWorkspace } from "@/services/workspaces";
import { getInvoice } from "@/services/receivables";
import { communicationDetail } from "@/services/communications";
import { dateTime } from "@/services/workflow";
import { labels } from "@/lib/ai/schema";
import { money } from "@/domain/receivables/money";
import { blockerLabels } from "@/domain/prioritization/workflow";

export default async function Review({
  params,
}: {
  params: Promise<{
    organizationId: string;
    invoiceId: string;
    messageId: string;
  }>;
}) {
  const {
    organizationId: org,
    invoiceId: invoice,
    messageId: message,
  } = await params;
  const w = await getWorkspace(org);
  const [row, mail] = await Promise.all([
    getInvoice(w, invoice),
    communicationDetail(w, invoice, message),
  ]);
  const base = "/workspaces/" + org + "/invoices/" + invoice;
  const result = mail.result;
  const lang = mail.language === "de" ? 1 : 0;
  return (
    <div className="max-w-3xl">
      <Link className="text-link" href={base}>
        {row.invoice_number} · {row.company_name}
      </Link>
      <h1 className="title mt-4">Email review</h1>
      <p className="mt-2">
        {mail.direction === "inbound" ? "From customer" : "To customer"} ·{" "}
        {dateTime(mail.occurred_at, w.organizations.timezone)} (
        {w.organizations.timezone})
      </p>
      <h2 className="mt-6 text-xl font-semibold">Source email</h2>
      <p className="mt-2 whitespace-pre-wrap break-words rounded-md border bg-white p-4">
        {mail.sanitized_body}
      </p>
      {result && (
        <section className="mt-6">
          <h2 className="text-xl font-semibold">Suggested interpretation</h2>
          <p className="mt-2">{result.summary}</p>
          <dl className="mt-3 grid gap-2">
            {Object.entries({
              Classification: [
                result.classification,
                ...result.secondary_classifications,
              ]
                .map((c) => labels[c][lang])
                .join(" · "),
              "Proposed payment date":
                result.promised_payment_date ?? "None established",
              "Proposed amount":
                result.promised_amount_minor && result.currency
                  ? money(result.promised_amount_minor, result.currency)
                  : "None established",
              "Suggested blocker": result.blocker_category
                ? blockerLabels[result.blocker_category]
                : "None",
              "Review guidance": mail.degraded
                ? "Analysis unavailable or unsupported. Review the original email."
                : result.requires_human_review
                  ? "Clarify or review before updating the workflow."
                  : "Check the evidence and confirm your decision.",
            }).map(([k, v]) => (
              <div key={k}>
                <dt className="text-sm text-slate-600">{k}</dt>
                <dd>{v}</dd>
              </div>
            ))}
          </dl>
          <h3 className="mt-4 font-semibold">Supporting excerpt</h3>
          <blockquote className="mt-2 whitespace-pre-wrap break-words border-l-4 border-emerald-700 pl-4">
            {result.evidence_quote}
          </blockquote>
          <p className="mt-3 text-sm text-slate-600">
            {mail.provider} · {mail.model} · {mail.prompt_version}
          </p>
        </section>
      )}
      {!result && (
        <p className="mt-4">
          No completed extraction is available. You can review the original
          email or reload this page.
        </p>
      )}
      {["confirmed", "dismissed"].includes(mail.state) ? (
        <section className="mt-6">
          <h2 className="text-xl font-semibold">Review complete</h2>
          <p>
            {mail.state} · {mail.decision?.kind?.replaceAll("_", " ")}{" "}
            {mail.decision?.date} {mail.decision?.category}
          </p>
          {mail.decision?.note && <p>{mail.decision.note}</p>}
        </section>
      ) : (
        <ReviewForm
          org={org}
          invoice={invoice}
          message={message}
          version={row.revision}
          result={result}
          inbound={mail.direction === "inbound"}
          open={
            BigInt(row.outstanding_minor) > 0n &&
            !["paid", "void"].includes(row.payment_status)
          }
        />
      )}
      <Link
        className="text-link mt-6 inline-block"
        href={base + "/communications"}
      >
        Communication history
      </Link>
    </div>
  );
}
