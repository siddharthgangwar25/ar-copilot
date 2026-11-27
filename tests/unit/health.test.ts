import { expect, it } from "vitest";
import { GET } from "../../src/app/api/health/route";

it("returns a credential-free liveness response", async () => {
  const response = GET();

  expect(response.status).toBe(200);
  expect(response.headers.get("content-type")).toContain("application/json");
  expect(response.headers.get("cache-control")).toBe("no-store");
  expect(await response.json()).toEqual({ status: "ok" });
});
