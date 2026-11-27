import { z } from "zod";
import { notFound } from "next/navigation";
import { requireUser } from "@/lib/auth/server";

const membership = z.object({
  role: z.enum(["owner", "admin", "member"]),
  organizations: z.object({
    id: z.uuid(),
    name: z.string(),
    timezone: z.string(),
    default_currency: z.string(),
    default_language: z.enum(["en", "de"]),
  }),
});

async function membershipQuery() {
  const { client, user } = await requireUser();
  // Both the membership query and its embedded organization are subject to RLS.
  const query = client
    .from("organization_memberships")
    .select(
      "role, organizations!inner(id, name, timezone, default_currency, default_language)",
    )
    .eq("user_id", user.id);
  return { query, email: user.email, userId: user.id, client };
}

export async function listWorkspaces() {
  const { query, email } = await membershipQuery();
  const { data, error } = await query.order("organization_id");
  if (error) throw new Error("Could not load your workspaces.");
  return { memberships: z.array(membership).parse(data), email };
}

export async function getWorkspace(id: string) {
  const { query, client, userId } = await membershipQuery();
  if (!z.uuid().safeParse(id).success) notFound();
  const { data, error } = await query.eq("organization_id", id).maybeSingle();
  if (error) throw new Error("Could not load your workspace.");
  if (!data) notFound();
  return { ...membership.parse(data), client, userId };
}
