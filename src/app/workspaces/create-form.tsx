"use client";

import { useActionState } from "react";
import { createWorkspace } from "./actions";

export function CreateWorkspaceForm() {
  const [error, action, pending] = useActionState(createWorkspace, "");
  return (
    <form action={action} className="mt-6 max-w-md space-y-4">
      <label className="field">
        Organization name
        <input
          name="name"
          autoComplete="organization"
          required
          maxLength={120}
        />
      </label>
      {error && (
        <p role="alert" className="text-red-800">
          {error}
        </p>
      )}
      <button className="primary" disabled={pending}>
        Create workspace
      </button>
    </form>
  );
}
