import { expect, test } from "@playwright/test";
import { randomUUID } from "node:crypto";
import { signIn } from "./local-auth";

test.use({ trace: "off" }); // Auth exchanges contain session cookies and single-use codes.

const linden = {
  email: "lena@linden.example",
  name: "Linden Studio",
  id: "20000000-0000-4000-8000-000000000001",
};
const harbor = {
  email: "sam@harbor.example",
  name: "Harbor Consulting",
  id: "20000000-0000-4000-8000-000000000002",
};

for (const [own, other] of [
  [linden, harbor],
  [harbor, linden],
] as const) {
  test(
    own.name + " session can open only its organization",
    async ({ page }) => {
      await signIn(page, own.email);
      await expect(
        page.getByRole("link", { name: other.name, exact: false }),
      ).toHaveCount(0);
      await page.getByRole("link", { name: own.name, exact: false }).click();
      await expect(page.getByRole("heading", { name: own.name })).toBeVisible();
      await page.reload();
      await expect(page.getByRole("heading", { name: own.name })).toBeVisible();
      await page.getByRole("link", { name: "Invoices", exact: true }).click();
      const ownNumber = own.id === linden.id ? "LS-001" : "HC-001";
      await page.getByRole("link", { name: ownNumber }).click();
      await expect(
        page.getByRole("heading", { name: ownNumber }),
      ).toBeVisible();
      const foreignInvoice = other.id.replace(/^2/, "4");
      await page.goto("/workspaces/" + own.id + "/invoices/" + foreignInvoice);
      await expect(page.getByRole("heading", { name: "404" })).toBeVisible();
      await page.goto("/workspaces/" + other.id);
      await expect(page.getByRole("heading", { name: "404" })).toBeVisible();
      await expect(page.getByText(other.name)).toHaveCount(0);

      await page.goto("/workspaces");
      await page.getByRole("button", { name: "Sign out" }).click();
      await expect(page).toHaveURL(/\/sign-in$/);
      await page.goto("/workspaces/" + own.id);
      await expect(page).toHaveURL(/\/sign-in$/);
    },
  );
}

test("a new account creates its first workspace and receives the owner role", async ({
  page,
}) => {
  await signIn(page, "test-" + randomUUID() + "@workspace.example");
  await page.getByLabel("Organization name").fill("Synthetic Workshop");
  await page.getByRole("button", { name: "Create workspace" }).click();
  await expect(
    page.getByRole("heading", { name: "Synthetic Workshop" }),
  ).toBeVisible();
  await expect(page.getByText("owner", { exact: true })).toBeVisible();
  await page.goto("/workspaces");
  await expect(
    page.getByRole("link", { name: "Synthetic Workshop owner" }),
  ).toBeVisible();
});
