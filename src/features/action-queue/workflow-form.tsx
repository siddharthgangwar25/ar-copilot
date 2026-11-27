"use client";

import { useActionState, useState } from "react";
import {
  blockerLabels,
  type WorkflowInvoice,
} from "@/domain/prioritization/workflow";
import { saveWorkflow } from "@/app/workspaces/[organizationId]/invoices/actions";

const labels = {
  confirm_promise: "Confirm full-balance promise",
  cancel_promise: "Cancel payment promise",
  open_blocker: "Record blocker or dispute",
  resolve_blocker: "Resolve an open issue",
  snooze: "Snooze follow-up",
  resume: "Resume follow-up",
  log_followup: "Log an externally sent follow-up",
  confirm_payment: "Confirm verified full payment",
};
type Kind = keyof typeof labels;
export function WorkflowForm({
  org,
  invoice,
  request,
  canPromise,
}: {
  org: string;
  invoice: WorkflowInvoice;
  request: string;
  canPromise: boolean;
}) {
  const options = (Object.keys(labels) as Kind[]).filter((k) => {
    if (k === "confirm_promise") return !invoice.promised_date && canPromise;
    if (k === "cancel_promise") return Boolean(invoice.promised_date);
    if (k === "resolve_blocker") return invoice.open_items.length > 0;
    if (k === "resume") return Boolean(invoice.snoozed_until);
    return true;
  });
  const [kind, setKind] = useState<Kind>(options[0]!);
  const [error, action, pending] = useActionState(
    (_prev: string, form: FormData) =>
      saveWorkflow(org, invoice.id, invoice.revision, request, form),
    "",
  );
  return (
    <form
      action={action}
      className="mt-4 grid max-w-xl gap-4 rounded-lg border border-stone-200 bg-white p-5"
    >
      <label className="field">
        Workflow change
        <select
          name="kind"
          value={kind}
          onChange={(e) => setKind(e.target.value as Kind)}
        >
          {options.map((k) => (
            <option key={k} value={k}>
              {labels[k]}
            </option>
          ))}
        </select>
      </label>
      <div key={kind} className="grid gap-3">
        {(kind === "confirm_promise" || kind === "snooze") && (
          <label className="field">
            {kind === "snooze" ? "Resume date" : "Confirmed payment date"}
            <input type="date" name="date" required />
          </label>
        )}
        {kind === "confirm_promise" && (
          <p className="text-sm">
            Use the date the customer explicitly confirmed for the full
            outstanding balance. Record partial or uncertain commitments as an
            issue.
          </p>
        )}
        {kind === "open_blocker" && (
          <label className="field">
            Issue category
            <select name="category">
              {Object.entries(blockerLabels).map(([id, name]) => (
                <option key={id} value={id}>
                  {name}
                </option>
              ))}
            </select>
          </label>
        )}
        {kind === "resolve_blocker" && (
          <label className="field">
            Open issue
            <select name="blocker">
              {invoice.open_items.map((b) => (
                <option key={b.id} value={b.id}>
                  {blockerLabels[b.category]} · {b.description}
                </option>
              ))}
            </select>
          </label>
        )}
        {["open_blocker", "resolve_blocker", "confirm_payment"].includes(
          kind,
        ) && (
          <label className="field">
            {kind === "confirm_payment"
              ? "Payment verification reference"
              : kind === "resolve_blocker"
                ? "Resolution note"
                : "Issue description"}
            <input name="note" required maxLength={500} />
          </label>
        )}
        {kind === "confirm_payment" && (
          <label className="text-sm">
            <input type="checkbox" name="verified" value="yes" required /> I
            checked payment records and verified that the full balance was
            received.
          </label>
        )}
      </div>
      {error && (
        <p role="alert" className="text-red-800">
          {error}
        </p>
      )}
      <button className="primary justify-self-start" disabled={pending}>
        {pending ? "Saving…" : "Save workflow change"}
      </button>
    </form>
  );
}
