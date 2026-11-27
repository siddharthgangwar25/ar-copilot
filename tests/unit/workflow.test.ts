import { describe, expect, it } from "vitest";
import {
  defaultPolicy,
  localDay,
  promiseStatus,
  recommend,
  type WorkflowInvoice,
} from "../../src/domain/prioritization/workflow";

const today = "2026-11-20";
const invoice: WorkflowInvoice = {
  id: "40000000-0000-4000-8000-000000000001",
  invoice_number: "DEV-1",
  company_name: "Elm Works",
  primary_contact_email: "ap@elm.example",
  ambiguous_recipient: false,
  currency: "EUR",
  outstanding_minor: "100000",
  due_date: "2026-11-01",
  days_overdue: 19,
  payment_status: "open",
  workflow_status: "active",
  revision: "1",
  last_verified_at: "2026-11-20T09:00:00Z",
  snoozed_until: null,
  last_followup_at: null,
  last_communication_at: null,
  unanswered_followups: 0,
  promised_date: null,
  promised_minor: null,
  open_items: [],
};
function action(fields: Partial<WorkflowInvoice> = {}, day = today) {
  return recommend({ ...invoice, ...fields }, day, "Europe/Berlin");
}
describe("daily recommendations", () => {
  it("explains priority with exact currency-specific weights", () => {
    const r = action();
    expect(r).toMatchObject({
      lane: "followup",
      action: "Send payment reminder",
      priority: 31,
      nextDate: "2026-11-02",
    });
    expect(r.reason).toContain("age 19, balance 2, schedule 10");
    expect(action({ currency: "JPY" }).priority).toBe(30);
    expect(action({ currency: "AUD" }).priority).toBe(29);
    expect(
      action({
        outstanding_minor: "9223372036854775807",
        due_date: "2025-01-01",
        promised_date: "2025-02-01",
        promised_minor: "9223372036854775807",
        unanswered_followups: 100,
      }).priority,
    ).toBe(100);
  });
  it.each([
    [{ payment_status: "paid" }, "closed"],
    [{ payment_status: "void" }, "closed"],
    [{ outstanding_minor: "0" }, "closed"],
    [{ payment_status: "unknown" }, "review"],
    [{ payment_status: "unknown", outstanding_minor: "0" }, "review"],
    [{ last_verified_at: null }, "review"],
    [{ last_verified_at: "2026-11-12T08:00:00Z" }, "review"],
    [{ primary_contact_email: null }, "review"],
    [{ primary_contact_email: "broken" }, "review"],
    [{ ambiguous_recipient: true }, "review"],
    [{ workflow_status: "disputed" }, "review"],
    [{ workflow_status: "waiting_for_promise" }, "review"],
    [{ due_date: today }, "waiting"],
    [{ due_date: "2027-01-01" }, "waiting"],
    [{ due_date: "9999-12-31" }, "waiting"],
  ] as [Partial<WorkflowInvoice>, string][])(
    "suppresses reminders for %o",
    (fields, lane) => {
      expect(action(fields).lane).toBe(lane);
    },
  );
  it("treats a promise as active through its date and missed on the following local day", () => {
    const fields = {
      promised_date: today,
      promised_minor: "100000",
      workflow_status: "waiting_for_promise",
    };
    expect(action(fields)).toMatchObject({
      lane: "waiting",
      action: "Wait until promised date",
      nextDate: "2026-11-21",
    });
    expect(action(fields, "2026-11-21")).toMatchObject({
      lane: "followup",
      action: "Follow up on missed promise",
    });
    expect(promiseStatus({ ...invoice, ...fields }, "2026-11-21")).toBe(
      "Missed",
    );
    expect(action({ ...fields, outstanding_minor: "40000" }).lane).toBe(
      "waiting",
    );
    expect(action({ ...fields, outstanding_minor: "120000" }).lane).toBe(
      "review",
    );
  });
  it.each([
    ["dispute", "Review dispute"],
    ["payment_claim", "Verify claimed payment"],
    ["reply_review", "Review ambiguous communication"],
    ["missing_po", "Resolve missing purchase order"],
    ["invoice_copy", "Resend requested invoice"],
    ["unclear_promise", "Request payment-date clarification"],
    ["other", "Resolve blocker"],
  ] as [WorkflowInvoice["open_items"][number]["category"], string][])(
    "routes %s to human review even during a hold",
    (category, title) => {
      const issue = {
        id: invoice.id,
        category,
        description: "Recorded by member",
      };
      expect(
        action({
          open_items: [issue],
          snoozed_until: "2026-11-23",
          promised_date: today,
        }),
      ).toMatchObject({ lane: "review", action: title });
    },
  );
  it("honors all holds and resumes on the latest eligible local date", () => {
    const fields = {
      snoozed_until: "2026-11-22",
      promised_date: "2026-11-20",
      last_followup_at: "2026-11-17T22:00:00Z",
    };
    expect(action(fields)).toMatchObject({
      nextDate: "2026-11-24",
      action: "Wait for follow-up cooldown",
    });
    expect(action(fields, "2026-11-24").action).toBe(
      "Follow up on missed promise",
    );
    expect(
      action({ snoozed_until: today, workflow_status: "snoozed" }).lane,
    ).toBe("followup");
  });
  it("evaluates freshness and cooldown across local midnight and daylight saving", () => {
    expect(localDay("2026-03-29T22:05:00Z", "Europe/Berlin")).toBe(
      "2026-03-30",
    );
    expect(localDay("2026-03-29T22:05:00Z", "America/New_York")).toBe(
      "2026-03-29",
    );
    expect(action({ last_verified_at: "2026-11-12T23:05:00Z" }).lane).toBe(
      "followup",
    );
    expect(
      recommend(invoice, today, "Europe/Berlin", {
        ...defaultPolicy,
        cooldownDays: 3,
      }).action,
    ).toBe("Send payment reminder");
    expect(
      recommend(
        { ...invoice, last_followup_at: "2026-11-18T23:01:00Z" },
        today,
        "Europe/Berlin",
        { ...defaultPolicy, cooldownDays: 3 },
      ).nextDate,
    ).toBe("2026-11-22");
  });
});
