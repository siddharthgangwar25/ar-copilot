"use client";

import { useActionState } from "react";
import { authenticate, type SignInState } from "./actions";

export function SignInForm() {
  const [state, action, pending] = useActionState(
    authenticate,
    {} as SignInState,
  );
  return (
    <form action={action} className="space-y-5">
      {state.email ? (
        <>
          <p>
            Enter the code sent to <strong>{state.email}</strong>.
          </p>
          <input type="hidden" name="email" value={state.email} />
          <label className="field">
            Sign-in code
            <input
              name="code"
              autoComplete="one-time-code"
              inputMode="numeric"
              pattern="[0-9]{6}"
              maxLength={6}
              required
            />
          </label>
        </>
      ) : (
        <label className="field">
          Email address
          <input
            name="email"
            type="email"
            autoComplete="email"
            maxLength={254}
            required
          />
        </label>
      )}
      {state.error && (
        <p role="alert" className="text-red-800">
          {state.error}
        </p>
      )}
      <input
        type="hidden"
        name="intent"
        value={state.email ? "verify" : "request"}
      />
      <button className="primary" disabled={pending}>
        {state.email ? "Sign in" : "Email me a code"}
      </button>
      {state.email && (
        <a className="text-link ml-4" href="/sign-in">
          Request another code
        </a>
      )}
    </form>
  );
}
