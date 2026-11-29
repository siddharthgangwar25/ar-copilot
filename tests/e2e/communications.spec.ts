import { expect, test, type Page } from "@playwright/test";
import { randomUUID } from "node:crypto";
import { signIn } from "./local-auth";
test.use({ trace: "off", timezoneId: "UTC" });
async function analyzeEmail(page: Page, text: string, language = "en") {
  await page.getByRole("link", { name: "Record or review email" }).click();
  await page.getByLabel("Email text").fill(text);
  await page
    .getByLabel("Message time")
    .fill(new Date(Date.now() - 300000).toISOString().slice(0, 16));
  await page
    .getByRole("combobox", { name: "Email language" })
    .selectOption(language);
  await page.getByRole("button", { name: "Analyze email" }).click();
  await expect(
    page.getByRole("heading", { name: "Email review", exact: true }),
  ).toBeVisible();
  await expect(page.locator("blockquote")).toHaveText(text);
}
test("members inspect bilingual evidence, confirm a promise and review an ambiguous claim", async ({
  page,
}) => {
  test.setTimeout(90000);
  await signIn(page, "mail-review-" + randomUUID() + "@workspace.example");
  await page.getByLabel("Organization name").fill("Communication verification");
  await page.getByRole("button", { name: "Create workspace" }).click();
  await expect(
    page.getByRole("heading", { name: "Communication verification" }),
  ).toBeVisible();
  const base = new URL(page.url()).pathname;
  await page.getByRole("link", { name: "Imports", exact: true }).click();
  await page.getByLabel("CSV file").setInputFiles({
    name: "mail.csv",
    mimeType: "text/csv",
    buffer: Buffer.from(
      "invoice_number,customer_name,customer_email,issue_date,due_date,currency,original_amount,outstanding_amount\nAC-100,Elm Works,ap@elm.example,2020-01-01,2020-01-31,EUR,125.00,125.00",
    ),
  });
  await page
    .getByLabel("Balance snapshot time")
    .fill(new Date(Date.now() - 600000).toISOString().slice(0, 16));
  await page.getByRole("button", { name: "Preview import" }).click();
  await page.getByRole("button", { name: "Commit import" }).click();
  await expect(
    page.getByRole("heading", { name: "Import complete" }),
  ).toBeVisible();
  await page.getByRole("link", { name: "Invoices", exact: true }).click();
  await page.getByRole("link", { name: "AC-100", exact: true }).click();
  await expect(
    page.getByRole("heading", { name: "AC-100", exact: true }),
  ).toBeVisible();
  const invoiceUrl = page.url();
  await analyzeEmail(page, "Wir zahlen morgen.", "de");
  const reviewUrl = page.url();
  await page.goto(base + "/action-queue?lane=review");
  await expect(
    page.getByRole("row").filter({ hasText: "AC-100" }),
  ).toContainText("Review incoming email");
  await page.goto(invoiceUrl);
  await expect(page.getByText("None recorded", { exact: true })).toBeVisible();
  await page.goto(reviewUrl);
  await page
    .getByRole("combobox", { name: "Review decision" })
    .selectOption("promise");
  await page
    .getByLabel("Reviewer note")
    .fill("Verified the explicit commitment against the source.");
  await page.getByRole("button", { name: "Save reviewed decision" }).click();
  await expect(
    page.getByRole("heading", { name: "Review complete" }),
  ).toBeVisible();
  await page.goto(invoiceUrl);
  await expect(
    page.getByText("Wait until promised date", { exact: true }),
  ).toBeVisible();
  await analyzeEmail(page, "Hopefully we will pay next week.");
  await expect(
    page.getByRole("option", { name: "Confirm full-balance promise" }),
  ).toHaveCount(0);
  await page
    .getByRole("combobox", { name: "Review decision" })
    .selectOption("dismiss");
  await page.getByRole("button", { name: "Save reviewed decision" }).click();
  await expect(
    page.getByRole("heading", { name: "Review complete" }),
  ).toBeVisible();
  await page.goto(invoiceUrl);
  await analyzeEmail(page, "We already paid yesterday.");
  await page
    .getByRole("combobox", { name: "Review decision" })
    .selectOption("blocker");
  await expect(
    page.getByRole("combobox", { name: "Confirmed issue" }),
  ).toHaveValue("payment_claim");
  await page
    .getByLabel("Reviewer note")
    .fill("Verify the reported transfer against the ledger.");
  await page.getByRole("button", { name: "Save reviewed decision" }).click();
  await expect(
    page.getByRole("heading", { name: "Review complete" }),
  ).toBeVisible();
  await page.goto(invoiceUrl);
  await expect(
    page.getByText("Verify claimed payment", { exact: true }),
  ).toBeVisible();
  await expect(
    page
      .locator("dl div")
      .filter({ has: page.locator("dt", { hasText: "Outstanding balance" }) })
      .locator("dd"),
  ).toHaveText("EUR 125.00");
});
