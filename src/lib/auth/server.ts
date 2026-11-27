import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/db/client";

export async function sessionClient(writable = false) {
  const jar = await cookies();
  return createClient({
    getAll: () => jar.getAll(),
    setAll: (updates) => {
      // Proxy persists refreshes for Server Components. Actions persist sign-in and sign-out.
      if (writable) {
        for (const { name, value, options } of updates)
          jar.set(name, value, options);
      }
    },
  });
}

export async function requireUser() {
  const client = await sessionClient();
  const {
    data: { user },
    error,
  } = await client.auth.getUser();
  if (error && error.status && error.status >= 500)
    throw new Error("Sign-in service unavailable.");
  if (!user) redirect("/sign-in");
  return { client, user };
}
