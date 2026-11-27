import { expect, it } from "vitest";
import {
  emailAddress,
  signInCode,
  organizationName,
} from "../../src/lib/auth/validation";

it("validates bounded email and six-digit code input", () => {
  expect(emailAddress.parse(" lena@linden.example ")).toBe(
    "lena@linden.example",
  );
  expect(emailAddress.safeParse("not an email").success).toBe(false);
  expect(signInCode.parse("012345")).toBe("012345");
  expect(signInCode.safeParse("12345a").success).toBe(false);
});

it("requires a nonblank organization name of at most 120 characters", () => {
  expect(organizationName.parse(" Linden Studio ")).toBe("Linden Studio");
  expect(organizationName.safeParse("   ").success).toBe(false);
  expect(organizationName.safeParse("a".repeat(121)).success).toBe(false);
});
