import Link from "next/link";
import { z } from "zod";
import { getWorkspace } from "@/services/workspaces";
import { ImportForm } from "@/features/imports/import-form";

export default async function Imports({
  params,
}: {
  params: Promise<{ organizationId: string }>;
}) {
  const { organizationId } = await params;
  const workspace = await getWorkspace(organizationId);
  const { data, error } = await workspace.client
    .from("import_batches")
    .select("id,source,created_at,committed_at")
    .eq("organization_id", organizationId)
    .order("created_at", { ascending: false })
    .limit(10);
  if (error) throw new Error("Could not load imports.");
  const batches = z
    .array(
      z.object({
        id: z.uuid(),
        source: z.string(),
        created_at: z.string(),
        committed_at: z.string().nullable(),
      }),
    )
    .parse(data);
  return (
    <>
      <p className="mb-1 text-sm text-slate-600">
        {workspace.organizations.name}
      </p>
      <h1 className="title">Import invoices</h1>
      <p className="mt-2">
        Upload a UTF-8 CSV with up to 5,000 invoices and a maximum size of 5 MB.{" "}
        <a className="text-link" href="/examples/linden-invoices.csv" download>
          Download example CSV
        </a>
      </p>
      <ImportForm organizationId={organizationId} />
      {batches.length > 0 && (
        <section className="mt-10">
          <h2 className="text-xl font-semibold">Recent imports</h2>
          <ul className="mt-3 space-y-2">
            {batches.map((b) => (
              <li key={b.id}>
                <Link
                  className="text-link"
                  href={"/workspaces/" + organizationId + "/imports/" + b.id}
                >
                  {b.source} · {b.created_at.slice(0, 19).replace("T", " ")} UTC
                  · {b.committed_at ? "Committed" : "Preview"}
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}
    </>
  );
}
