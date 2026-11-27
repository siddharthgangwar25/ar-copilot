import { expect, test } from "@playwright/test";

test("the home page links to the running server's health endpoint", async ({
  page,
}) => {
  const home = await page.goto("/");
  expect(home?.status()).toBe(200);
  await expect(page).toHaveTitle("AR Copilot");
  await expect(
    page.getByRole("heading", { name: "AR Copilot", level: 1 }),
  ).toBeVisible();

  const healthResponse = page.waitForResponse(
    (response) => new URL(response.url()).pathname === "/api/health",
  );
  await page.getByRole("link", { name: "View server health" }).click();
  const response = await healthResponse;
  expect(response.status()).toBe(200);
  expect(await response.json()).toEqual({ status: "ok" });
});
