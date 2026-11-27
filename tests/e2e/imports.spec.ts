import { expect, test, type Page } from "@playwright/test";
import { randomUUID } from "node:crypto";
import { readFileSync } from "node:fs";
import { signIn } from "./local-auth";

test.use({ trace: "off" });
const example = readFileSync("public/examples/linden-invoices.csv", "utf8");
async function preview(
  page: Page,
  base: string,
  csv: string,
  snapshot: string,
) {
  await page.goto(base + "/imports");
  await page.getByLabel("CSV file").setInputFiles({
    name: "invoices.csv",
    mimeType: "text/csv",
    buffer: Buffer.from(csv),
  });
  await page.getByLabel("Balance snapshot time").fill(snapshot);
  await page.getByRole("button", { name: "Preview import" }).click();
}

test("preview, commit, retry, reconcile and browse 100 invoices with exact dashboard totals", async ({
  page,
}) => {
  test.setTimeout(90000);
  await signIn(page, "csv-" + randomUUID() + "@workspace.example");
  await page.getByLabel("Organization name").fill("Import verification");
  await page.getByRole("button", { name: "Create workspace" }).click();
  await expect(
    page.getByRole("heading", { name: "Import verification" }),
  ).toBeVisible();
  const base = new URL(page.url()).pathname;
  await preview(
    page,
    base,
    example.replace("150.00,150.00", "150.00,151.00"),
    "2026-11-03T12:00",
  );
  await expect(
    page.getByRole("region", { name: "Validation issues" }),
  ).toContainText("Row 2");
  await expect(page.getByRole("button", { name: "Commit import" })).toHaveCount(
    0,
  );
  await preview(page, base, example, "2026-11-03T12:00");
  await expect(
    page.getByRole("heading", { name: "Import preview" }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Commit import" }).click();
  await expect(
    page.getByRole("heading", { name: "Import complete" }),
  ).toBeVisible();
  await page.getByRole("link", { name: "View dashboard" }).click();
  const balance = page
    .getByRole("region", { name: "EUR receivables" })
    .locator("dl div")
    .filter({ has: page.locator("dt", { hasText: "Outstanding" }) })
    .locator("dd");
  await expect(balance).toHaveText("EUR 150.00");

  await preview(page, base, example, "2026-11-03T12:00");
  await expect(page.locator("tbody tr").first()).toContainText("unchanged");
  await page.getByRole("button", { name: "Commit import" }).click();
  await expect(
    page.getByRole("heading", { name: "Import complete" }),
  ).toBeVisible();

  const header = example.split("\n")[0]!;
  const rows = Array.from({ length: 99 }, (_, i) =>
    [
      "NEW-" + i,
      "Elm Works",
      "accounts@elm.example",
      "2020-01-01",
      "2020-01-31",
      "EUR",
      "1.01",
      "1.01",
      "extra-" + i,
    ].join(","),
  );
  const csv = [
    header,
    "LS-001,Elm Works,accounts@elm.example,2026-11-01,2026-12-01,EUR,150.00,78.53,001",
    ...rows,
  ].join("\n");
  await preview(page, base, csv, "2026-11-04T12:00");
  await expect(
    page.getByRole("heading", { name: "Import preview" }),
  ).toBeVisible();
  await expect(
    page.getByRole("navigation", { name: "Pagination" }),
  ).toContainText("100 rows");
  await page.getByRole("button", { name: "Commit import" }).click();
  await page.getByRole("link", { name: "View dashboard" }).click();
  await expect(balance).toHaveText("EUR 178.52");
  await expect(page.locator("figure svg.recharts-surface")).toBeVisible();
  await page.getByRole("link", { name: "Invoices", exact: true }).click();
  await expect(
    page.getByRole("navigation", { name: "Pagination" }),
  ).toContainText("100 rows");
  await page.getByRole("link", { name: "Next", exact: true }).click();
  await page.getByRole("link", { name: "LS-001", exact: true }).click();
  await expect(page.getByRole("heading", { name: "LS-001" })).toBeVisible();
  await expect(page.getByText("EUR 78.53", { exact: true })).toBeVisible();
  await expect(page.getByText("partially paid", { exact: true })).toBeVisible();
});
