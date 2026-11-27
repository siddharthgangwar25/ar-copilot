"use server";

import { z } from "zod";
import { revalidatePath } from "next/cache";
import { blockerCategory } from "@/domain/prioritization/workflow";
import { getWorkspace } from "@/services/workspaces";

const note = z.string().trim().min(1).max(500);
const command = z.discriminatedUnion("kind", [
  z.object({ kind: z.literal("confirm_promise"), date: z.iso.date() }),
  z.object({ kind: z.literal("snooze"), date: z.iso.date() }),
  z.object({
    kind: z.literal("open_blocker"),
    category: blockerCategory,
    note,
  }),
  z.object({ kind: z.literal("resolve_blocker"), blocker: z.uuid(), note }),
  z.object({ kind: z.literal("confirm_payment"), note }),
  z.object({ kind: z.enum(["resume", "cancel_promise", "log_followup"]) }),
]);
export async function saveWorkflow(
  org: string,
  invoice: string,
  revision: string,
  request: string,
  form: FormData,
) {
  const { client } = await getWorkspace(org);
  const parsed = command.safeParse(Object.fromEntries(form));
  if (
    !z.uuid().safeParse(invoice).success ||
    !z.uuid().safeParse(request).success ||
    !z
      .string()
      .regex(/^[1-9]\d{0,18}$/)
      .safeParse(revision).success ||
    !parsed.success
  )
    return "Check the date, selection and required fields.";
  if (parsed.data.kind === "confirm_payment" && form.get("verified") !== "yes")
    return "Confirm that you verified full payment against payment records.";
  const { error } = await client.rpc("change_invoice_workflow", {
    org,
    invoice,
    expected_revision: revision,
    request,
    change: parsed.data,
  });
  if (error) {
    if (error.code === "40001")
      return "This invoice changed. Reload the page and review the current state.";
    if (error.code === "23505")
      return "An open item of this type already exists.";
    if (error.code === "22023") return error.message;
    return "Could not save the change. Reload the invoice and check its activity.";
  }
  revalidatePath("/workspaces/" + org, "layout");
  return "";
}
