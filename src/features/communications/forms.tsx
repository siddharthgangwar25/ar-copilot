"use client";
import { useActionState, useState } from "react";
import {
  captureEmail,
  reviewEmail,
} from "@/app/workspaces/[organizationId]/invoices/[invoiceId]/communications/actions";
import { blockerLabels } from "@/domain/prioritization/workflow";
import type { Extraction } from "@/lib/ai/schema";

type Identity = { org: string; invoice: string; message: string };
export function IntakeForm({
  org,
  invoice,
  message,
  language,
}: { language: string } & Identity) {
  const [error, action, pending] = useActionState(
    async (_prev: string, form: FormData) => {
      const timestamp = new Date(String(form.get("time")));
      if (!Number.isFinite(timestamp.getTime()))
        return "Enter the message date and time.";
      form.set("occurredAt", timestamp.toISOString());
      return captureEmail(org, invoice, message, form);
    },
    "",
  );
  return (
    <form action={action} className="mt-5 grid max-w-2xl gap-4">
      <label className="field">
        Email text
        <textarea
          required
          maxLength={8000}
          name="body"
          rows={6}
          className="mt-2 block w-full rounded-md border border-stone-400 bg-white p-3"
        />
      </label>
      <div className="grid gap-3 sm:grid-cols-3">
        <label className="field">
          Message time (your local time)
          <input name="time" type="datetime-local" required />
        </label>
        <label className="field">
          Direction
          <select name="direction">
            <option value="inbound">From customer</option>
            <option value="outbound">To customer</option>
          </select>
        </label>
        <label className="field">
          Email language
          <select name="language" defaultValue={language}>
            <option value="en">English</option>
            <option value="de">German</option>
          </select>
        </label>
      </div>
      <button className="primary justify-self-start" disabled={pending}>
        {pending ? "Analyzing…" : "Analyze email"}
      </button>
      {error && <p role="alert">{error}</p>}
    </form>
  );
}
export function ReviewForm({
  org,
  invoice,
  message,
  version,
  result,
  inbound,
  open,
}: {
  version: string;
  result?: Extraction;
  inbound: boolean;
  open: boolean;
} & Identity) {
  const [kind, setKind] = useState("");
  const [error, action, pending] = useActionState(
    (_prev: string, form: FormData) =>
      reviewEmail(org, invoice, message, version, form),
    "",
  );
  const canPromise =
    inbound &&
    open &&
    result?.classification === "payment_promised" &&
    !result.requires_human_review &&
    !!result.promised_payment_date;
  return (
    <form action={action} className="mt-4 grid max-w-xl gap-4">
      <label className="field">
        Review decision
        <select
          name="kind"
          value={kind}
          required
          onChange={(e) => setKind(e.target.value)}
        >
          <option value="" disabled>
            Choose a decision
          </option>
          {canPromise && (
            <option value="promise">Confirm full-balance promise</option>
          )}
          {inbound && open && result && (
            <option value="blocker">Record or correct a blocker</option>
          )}
          <option value="record_only">
            Record review without a workflow change
          </option>
          <option value="dismiss">Dismiss suggestion</option>
        </select>
      </label>
      {kind === "promise" && (
        <label className="field">
          Confirmed promise date
          <input
            type="date"
            name="date"
            defaultValue={result?.promised_payment_date ?? ""}
            required
          />
        </label>
      )}
      {kind === "blocker" && (
        <label className="field">
          Confirmed issue
          <select
            name="category"
            defaultValue={result?.blocker_category ?? "reply_review"}
          >
            {Object.entries(blockerLabels).map(([id, label]) => (
              <option key={id} value={id}>
                {label}
              </option>
            ))}
          </select>
        </label>
      )}
      {(kind === "blocker" || kind === "promise") && (
        <label className="field">
          Reviewer note
          <input name="note" required maxLength={500} />
        </label>
      )}
      <button
        className="primary justify-self-start"
        disabled={pending || !kind}
      >
        {pending ? "Saving…" : "Save reviewed decision"}
      </button>
      {error && <p role="alert">{error}</p>}
    </form>
  );
}
