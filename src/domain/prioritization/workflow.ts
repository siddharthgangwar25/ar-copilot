import { z } from "zod";

export const blockerLabels = {
  dispute: "Dispute",
  payment_claim: "Claimed payment",
  reply_review: "Reply awaiting review",
  unclear_promise: "Unclear or partial promise",
  missing_po: "Missing purchase order",
  invoice_copy: "Invoice copy requested",
  other: "Other blocker",
} as const;
export const blockerCategory = z.enum(
  Object.keys(blockerLabels) as (keyof typeof blockerLabels)[],
);

export const workflowInvoice = z.object({
  id: z.uuid(),
  invoice_number: z.string(),
  company_name: z.string(),
  primary_contact_email: z.string().nullable(),
  ambiguous_recipient: z.boolean(),
  currency: z.string(),
  outstanding_minor: z.string().regex(/^\d+$/),
  due_date: z.iso.date(),
  days_overdue: z.int().nonnegative().nullable(),
  payment_status: z.enum(["open", "partially_paid", "paid", "void", "unknown"]),
  workflow_status: z.string(),
  revision: z.string().regex(/^[1-9]\d*$/),
  last_verified_at: z.string().nullable(),
  snoozed_until: z.iso.date().nullable(),
  last_followup_at: z.string().nullable(),
  last_communication_at: z.string().nullable(),
  unanswered_followups: z.int().nonnegative(),
  promised_date: z.iso.date().nullable(),
  promised_minor: z.string().regex(/^\d+$/).nullable(),
  open_items: z.array(
    z.object({
      id: z.uuid(),
      category: blockerCategory,
      description: z.string(),
    }),
  ),
  pending_reply: z.boolean().optional(),
});
export type WorkflowInvoice = z.infer<typeof workflowInvoice>;

export const lanes = ["followup", "review", "waiting", "closed"] as const;
export type Lane = (typeof lanes)[number];
export const laneLabels: Record<Lane, string> = {
  followup: "Follow-ups",
  review: "Human review",
  waiting: "Waiting",
  closed: "Closed",
};
export type Recommendation = {
  lane: Lane;
  action: string;
  reason: string;
  priority: number;
  nextDate: string | null;
};
const calendarFormatters = new Map<string, Intl.DateTimeFormat>();
export function localDay(instant: Date | string, timezone: string) {
  let formatter = calendarFormatters.get(timezone);
  if (!formatter) {
    formatter = new Intl.DateTimeFormat("en-CA", {
      timeZone: timezone,
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    });
    calendarFormatters.set(timezone, formatter);
  }
  return formatter.format(new Date(instant));
}
const dayMs = 86_400_000;
export function calendarDays(from: string, to: string) {
  return (Date.parse(to) - Date.parse(from)) / dayMs;
}
function after(day: string, count: number) {
  const next = Math.min(
    Date.parse("9999-12-31"),
    Date.parse(day) + count * dayMs,
  );
  return new Date(next).toISOString().slice(0, 10);
}
export function promiseStatus(row: WorkflowInvoice, today: string) {
  if (!row.promised_date) return null;
  return row.promised_date < today ? "Missed" : "Confirmed";
}

export function effectiveWorkflowStatus(
  row: WorkflowInvoice,
  today: string,
  lane: Lane,
) {
  if (lane === "closed") return "closed";
  if (row.open_items.length) return row.workflow_status.replaceAll("_", " ");
  if (row.snoozed_until && row.snoozed_until > today) return "snoozed";
  if (promiseStatus(row, today) === "Confirmed") return "waiting for promise";
  return "active";
}

// Thresholds are in each currency's own minor units. An unconfigured currency has no amount weight.
const amountSteps: Readonly<Record<string, bigint | undefined>> = {
  EUR: 50000n,
  GBP: 50000n,
  USD: 50000n,
  CHF: 50000n,
  JPY: 75000n,
};
export const defaultPolicy = { freshDays: 7, cooldownDays: 7, amountSteps };

export function balanceReviewReason(
  row: WorkflowInvoice,
  today: string,
  timezone: string,
  freshDays = defaultPolicy.freshDays,
) {
  if (row.payment_status === "unknown") return "The payment status is unknown.";
  if (!row.last_verified_at) return "There is no verified balance snapshot.";
  const verified = localDay(row.last_verified_at, timezone);
  if (verified > today)
    return "The balance verification date is in the future.";
  if (calendarDays(verified, today) > freshDays)
    return (
      "The balance was last verified on " +
      verified +
      ", more than " +
      freshDays +
      " days ago."
    );
  return null;
}

const blockerActions: Record<keyof typeof blockerLabels, [string, number]> = {
  dispute: ["Review dispute", 95],
  payment_claim: ["Verify claimed payment", 94],
  reply_review: ["Review ambiguous communication", 92],
  unclear_promise: ["Request payment-date clarification", 90],
  missing_po: ["Resolve missing purchase order", 88],
  invoice_copy: ["Resend requested invoice", 86],
  other: ["Resolve blocker", 84],
};

export function recommend(
  row: WorkflowInvoice,
  today: string,
  timezone: string,
  policy = defaultPolicy,
): Recommendation {
  const result = (
    lane: Lane,
    action: string,
    reason: string,
    priority = 0,
    nextDate: string | null = null,
  ): Recommendation => ({ lane, action, reason, priority, nextDate });
  const balance = BigInt(row.outstanding_minor);
  if (
    row.payment_status === "paid" ||
    row.payment_status === "void" ||
    (balance === 0n &&
      row.payment_status !== "unknown" &&
      row.last_verified_at !== null)
  )
    return result(
      "closed",
      "No action required",
      balance === 0n
        ? "The outstanding balance is zero."
        : "The invoice is " + row.payment_status + ".",
    );
  const issues = [...row.open_items].sort(
    (a, b) => blockerActions[b.category][1] - blockerActions[a.category][1],
  );
  const issue = issues[0];
  if (issue) {
    const [action, priority] = blockerActions[issue.category];
    return result(
      "review",
      action,
      blockerLabels[issue.category] + " — " + issue.description,
      priority,
    );
  }
  if (
    ["disputed", "blocked", "awaiting_verification", "closed"].includes(
      row.workflow_status,
    )
  ) {
    return result(
      "review",
      "Review workflow status",
      "The recorded workflow status is " +
        row.workflow_status.replaceAll("_", " ") +
        ".",
      90,
    );
  }
  if (row.pending_reply)
    return result(
      "review",
      "Review incoming email",
      "A customer reply is awaiting a reviewed decision.",
      92,
    );
  const balanceIssue = balanceReviewReason(
    row,
    today,
    timezone,
    policy.freshDays,
  );
  if (balanceIssue)
    return result("review", "Verify outstanding balance", balanceIssue, 89);
  if (
    !row.company_name.trim() ||
    row.ambiguous_recipient ||
    !z.email().safeParse(row.primary_contact_email).success
  )
    return result(
      "review",
      "Verify customer contact",
      "A unique customer and valid recipient email are required.",
      85,
    );
  if (row.promised_minor && balance > BigInt(row.promised_minor))
    return result(
      "review",
      "Request payment-date clarification",
      "The current balance exceeds the confirmed promise.",
      90,
    );
  if (
    (row.workflow_status === "snoozed" && !row.snoozed_until) ||
    (row.workflow_status === "waiting_for_promise" && !row.promised_date)
  )
    return result(
      "review",
      "Review workflow status",
      "The recorded hold is missing its date.",
      85,
    );

  // All holds must expire. Evaluate against one organization-local calendar day.
  const dueEligible = after(row.due_date, 1);
  const holds = [
    {
      date: dueEligible,
      action: "No action required",
      reason: "The invoice is due on " + row.due_date + ".",
    },
  ];
  if (row.promised_date)
    holds.push({
      date: after(row.promised_date, 1),
      action: "Wait until promised date",
      reason: "Payment was promised by " + row.promised_date + ".",
    });
  if (row.snoozed_until)
    holds.push({
      date: row.snoozed_until,
      action: "Wait for snooze to end",
      reason: "Follow-up was snoozed until " + row.snoozed_until + ".",
    });
  if (row.last_followup_at) {
    const sent = localDay(row.last_followup_at, timezone);
    holds.push({
      date: after(sent, policy.cooldownDays),
      action: "Wait for follow-up cooldown",
      reason: "The last follow-up was recorded on " + sent + ".",
    });
  }
  const hold = holds.sort((a, b) => b.date.localeCompare(a.date))[0]!;
  if (hold.date > today)
    return result("waiting", hold.action, hold.reason, 0, hold.date);
  const overdue = calendarDays(row.due_date, today);
  const missed = promiseStatus(row, today) === "Missed";
  const step = policy.amountSteps[row.currency];
  const amount = step ? balance / step : 0n;
  const agePoints = Math.min(30, overdue);
  const amountPoints = Number(amount > 20n ? 20n : amount);
  const schedulePoints = Math.min(10, calendarDays(hold.date, today));
  const historyPoints = Math.min(10, 2 * row.unanswered_followups);
  const score = Math.min(
    100,
    agePoints +
      amountPoints +
      schedulePoints +
      historyPoints +
      (missed ? 30 : 0),
  );
  const reason =
    overdue +
    " days overdue." +
    (missed
      ? " The confirmed promise dated " + row.promised_date + " was missed."
      : "") +
    " Priority points: age " +
    agePoints +
    ", balance " +
    amountPoints +
    ", schedule " +
    schedulePoints +
    ", unanswered follow-ups " +
    historyPoints +
    (missed ? ", missed promise 30." : ".");
  return result(
    "followup",
    missed ? "Follow up on missed promise" : "Send payment reminder",
    reason,
    score,
    hold.date,
  );
}
