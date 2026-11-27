import { expect, test, type Page } from "@playwright/test";
import { randomUUID } from "node:crypto";
import { signIn } from "./local-auth";

test.use({ trace: "off", timezoneId: "UTC" });
async function save(
  page: Page,
  kind: string,
  input?: { label: string; value: string },
) {
  await page
    .getByRole("combobox", { name: "Workflow change", exact: true })
    .selectOption(kind);
  if (input)
    await page.getByLabel(input.label, { exact: true }).fill(input.value);
  if (kind === "confirm_payment") await page.getByRole("checkbox").check();
  await page.getByRole("button", { name: "Save workflow change" }).click();
}
test("a member reviews an overdue invoice, manages holds and verifies settlement", async ({
  page,
}) => {
  test.setTimeout(90000);
  await signIn(page, "queue-" + randomUUID() + "@workspace.example");
  await page.getByLabel("Organization name").fill("Workflow verification");
  await page.getByRole("button", { name: "Create workspace" }).click();
  await expect(
    page.getByRole("heading", { name: "Workflow verification" }),
  ).toBeVisible();
  const base = new URL(page.url()).pathname;
  await page.getByRole("link", { name: "Imports", exact: true }).click();
  const csv =
    "invoice_number,customer_name,customer_email,issue_date,due_date,currency,original_amount,outstanding_amount\nQ-100,Elm Works,ap@elm.example,2020-01-01,2020-02-01,EUR,125.00,125.00";
  await page.getByLabel("CSV file").setInputFiles({
    name: "workflow.csv",
    mimeType: "text/csv",
    buffer: Buffer.from(csv),
  });
  const now = Date.now();
  const tomorrow = new Date(now + 2 * 86400000).toISOString().slice(0, 10);
  await page
    .getByLabel("Balance snapshot time")
    .fill(new Date(now - 60000).toISOString().slice(0, 16));
  await page.getByRole("button", { name: "Preview import" }).click();
  await page.getByRole("button", { name: "Commit import" }).click();
  await expect(
    page.getByRole("heading", { name: "Import complete" }),
  ).toBeVisible();
  await page.getByRole("link", { name: "Action queue", exact: true }).click();
  await expect(
    page.getByRole("row").filter({ hasText: "Q-100" }),
  ).toContainText("Send payment reminder");
  await page.getByLabel("Find invoice or customer").fill("no match");
  await page.getByRole("button", { name: "Search" }).click();
  await expect(
    page.getByText("No matching invoices in follow-ups."),
  ).toBeVisible();
  await page.getByLabel("Find invoice or customer").fill("elm");
  await page.getByRole("button", { name: "Search" }).click();
  await page.getByRole("link", { name: "Q-100", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Q-100" })).toBeVisible();
  const url = page.url();
  const activity = page.getByRole("list", {
    name: "Invoice activity, newest first",
  });
  await save(page, "confirm_promise", {
    label: "Confirmed payment date",
    value: tomorrow,
  });
  await expect(
    page.getByText("Wait until promised date", { exact: true }),
  ).toBeVisible();
  await page.goto(base);
  await expect(page.getByText(/1 confirmed promises due/)).toBeVisible();
  await page.goto(url);
  await save(page, "cancel_promise");
  await expect(
    page.getByText("Send payment reminder", { exact: true }),
  ).toBeVisible();
  await save(page, "snooze", { label: "Resume date", value: tomorrow });
  await expect(
    page.getByText("Wait for snooze to end", { exact: true }),
  ).toBeVisible();
  await save(page, "resume");
  await expect(
    page.getByText("Send payment reminder", { exact: true }),
  ).toBeVisible();
  await save(page, "open_blocker", {
    label: "Issue description",
    value: "Disputed service line",
  });
  await expect(page.getByText("Review dispute", { exact: true })).toBeVisible();
  await page.goto(base + "/action-queue?lane=review");
  await expect(
    page.getByRole("row").filter({ hasText: "Q-100" }),
  ).toContainText("Review dispute");
  await page.getByRole("link", { name: "Q-100", exact: true }).click();
  await save(page, "resolve_blocker", {
    label: "Resolution note",
    value: "Credit note reviewed",
  });
  await expect(
    page.getByText("Send payment reminder", { exact: true }),
  ).toBeVisible();
  await save(page, "confirm_promise", {
    label: "Confirmed payment date",
    value: "2020-04-01",
  });
  await expect(
    page.getByText("Follow up on missed promise", { exact: true }),
  ).toBeVisible();
  await save(page, "confirm_payment", {
    label: "Payment verification reference",
    value: "Synthetic receipt 123",
  });
  await expect(
    page.getByText("No action required", { exact: true }),
  ).toBeVisible();
  await expect(activity.getByRole("listitem").first()).toContainText(
    "Synthetic receipt 123",
  );
  await expect(page.getByText("EUR 0.00", { exact: true })).toBeVisible();
  await page.goto(base + "/action-queue");
  await expect(
    page.getByRole("link", { name: "Q-100", exact: true }),
  ).toHaveCount(0);
  await page.getByRole("link", { name: /Closed · 1/ }).click();
  await expect(
    page.getByRole("row").filter({ hasText: "Q-100" }),
  ).toContainText("No action required");
});
