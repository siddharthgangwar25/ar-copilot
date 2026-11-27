"use server";

import { z } from "zod";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { getWorkspace } from "@/services/workspaces";
import {
  normalizeRows,
  readCsv,
  settingsSchema,
  type Problem,
} from "@/features/imports/csv";

type PreviewResult = { batchId: string } | { problems: Problem[] };
export async function previewImport(
  organizationId: string,
  form: FormData,
  options: unknown,
): Promise<PreviewResult> {
  const { client } = await getWorkspace(organizationId);
  const settings = settingsSchema.safeParse(options);
  const file = form.get("file");
  if (
    !settings.success ||
    !(file instanceof File) ||
    Date.parse(settings.data.snapshot) > Date.now()
  ) {
    return {
      problems: [
        {
          line: 0,
          message:
            "Choose a file, source, mapping and a balance snapshot time in the past.",
        },
      ],
    };
  }
  let parsed;
  try {
    parsed = normalizeRows(
      await readCsv(file, settings.data.delimiter),
      settings.data,
    );
  } catch (error) {
    return {
      problems: [
        {
          line: 0,
          message:
            error instanceof Error ? error.message : "Could not read CSV.",
        },
      ],
    };
  }
  if (parsed.problems.length) return { problems: parsed.problems };
  const { data, error } = await client.rpc("preview_invoice_import", {
    org: organizationId,
    source_name: settings.data.source,
    snapshot_time: settings.data.snapshot,
    records: parsed.records,
  });
  if (error)
    return {
      problems: [
        {
          line: 0,
          message:
            "Could not save the import preview. Check the settings and try again.",
        },
      ],
    };
  return { batchId: z.uuid().parse(data) };
}

export async function commitImport(
  organizationId: string,
  batchId: string,
): Promise<{ error: string } | never> {
  const { client } = await getWorkspace(organizationId);
  if (!z.uuid().safeParse(batchId).success)
    return { error: "Invalid import preview." };
  const { error } = await client.rpc("commit_invoice_import", {
    org: organizationId,
    batch: batchId,
  });
  if (error)
    return {
      error:
        error.code === "P0001"
          ? "The invoice or customer data changed, or a row needs review. Create a new preview before committing."
          : "Could not confirm the commit. Reload this receipt before trying again.",
    };
  const base = "/workspaces/" + organizationId;
  revalidatePath(base, "layout");
  redirect(base + "/imports/" + batchId);
}
