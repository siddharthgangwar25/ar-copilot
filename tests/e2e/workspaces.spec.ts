import { expect, test, type Page } from "@playwright/test";
import { randomUUID } from "node:crypto";
import { z } from "zod";

test.use({ trace: "off" }); // Auth exchanges contain session cookies and single-use codes.

// Read only synthetic mail delivered to the local development inbox.
const inbox = "http://127.0.0.1:54324/api/v1";
async function latestMessage(page: Page, email: string) {
  const response = await page.request.get(inbox + "/search", {
    params: { query: "to:" + email, limit: 1 },
  });
  expect(response.ok()).toBe(true);
  const data = z
    .object({ messages: z.array(z.object({ ID: z.string() })) })
    .parse(await response.json());
  return data.messages[0]?.ID;
}

async function signIn(page: Page, email: string) {
  const previous = await latestMessage(page, email);
  await page.goto("/sign-in");
  await page.getByLabel("Email address").fill(email);
  await page.getByRole("button", { name: "Email me a code" }).click();
  await expect(page.getByLabel("Sign-in code")).toBeVisible();
  let id: string | undefined;
  await expect
    .poll(async () => {
      id = await latestMessage(page, email);
      return Boolean(id && id !== previous);
    })
    .toBe(true);
  const message = await page.request.get(inbox + "/message/" + id);
  const { Text } = z.object({ Text: z.string() }).parse(await message.json());
  const code = Text.match(/\b\d{6}\b/)?.[0];
  if (!code)
    throw new Error("The synthetic sign-in message did not contain a code.");
  await page.getByLabel("Sign-in code").fill(code);
  await page.getByRole("button", { name: "Sign in", exact: true }).click();
  await expect(page).toHaveURL(/\/workspaces$/);
}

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
