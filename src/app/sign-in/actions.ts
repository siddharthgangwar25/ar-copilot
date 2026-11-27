"use server";

import { redirect } from "next/navigation";
import { sessionClient } from "@/lib/auth/server";
import { emailAddress, signInCode } from "@/lib/auth/validation";

export type SignInState = { email?: string; error?: string };

export async function authenticate(
  _state: SignInState,
  form: FormData,
): Promise<SignInState> {
  const parsed = emailAddress.safeParse(form.get("email"));
  if (!parsed.success) return { error: "Enter a valid email address." };
  const email = parsed.data;
  const client = await sessionClient(true);
  if (form.get("intent") === "request") {
    const { error } = await client.auth.signInWithOtp({ email });
    if (error)
      return {
        error: "Could not send a code. Please wait a minute and try again.",
      };
    return { email };
  }

  const token = signInCode.safeParse(form.get("code"));
  if (form.get("intent") !== "verify" || !token.success)
    return { email, error: "Enter the six-digit code from your email." };
  const { error } = await client.auth.verifyOtp({
    email,
    token: token.data,
    type: "email",
  });
  if (error)
    return {
      email,
      error: "The code is invalid or has expired. Request a new one.",
    };
  redirect("/workspaces");
}

export async function signOut() {
  const client = await sessionClient(true);
  const { error } = await client.auth.signOut({ scope: "local" });
  if (error) throw new Error("Could not sign out. Please try again.");
  redirect("/sign-in");
}
