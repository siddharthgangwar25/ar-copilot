"use server";

import { redirect } from "next/navigation";
import { z } from "zod";
import { requireUser } from "@/lib/auth/server";
import { organizationName } from "@/lib/auth/validation";

export async function createWorkspace(_error: string, form: FormData) {
  const { client } = await requireUser();
  const name = organizationName.safeParse(form.get("name"));
  if (!name.success)
    return "Enter an organization name of up to 120 characters.";
  const { data, error } = await client.rpc("create_first_organization", {
    workspace_name: name.data,
  });
  if (error) return "Could not create your workspace. Please try again.";
  redirect("/workspaces/" + z.uuid().parse(data));
}
