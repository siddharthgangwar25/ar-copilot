"use client";

import { useActionState } from "react";
import { commitImport } from "@/app/workspaces/[organizationId]/imports/actions";
export function CommitButton({ org, batch }: { org: string; batch: string }) {
  const [result, action, pending] = useActionState(
    () => commitImport(org, batch),
    { error: "" },
  );
  return (
    <form action={action} className="mt-6">
      <button className="primary" disabled={pending}>
        {pending ? "Committing…" : "Commit import"}
      </button>
      {result.error && (
        <p className="mt-2 text-red-800" role="alert">
          {result.error}
        </p>
      )}
    </form>
  );
}
