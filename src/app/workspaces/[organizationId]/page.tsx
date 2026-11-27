import { getWorkspace } from "@/services/workspaces";

export default async function OrganizationPage({
  params,
}: {
  params: Promise<{ organizationId: string }>;
}) {
  const { organizationId } = await params;
  const { organizations: org, role } = await getWorkspace(organizationId);
  return (
    <>
      <h1 className="text-4xl font-semibold tracking-tight">{org.name}</h1>
      <section className="mt-10 max-w-2xl border-t-2 border-emerald-800 pt-5">
        <h2 className="text-xl font-semibold">Workspace details</h2>
        <dl className="mt-4 divide-y divide-stone-200">
          {Object.entries({
            "Your role": role,
            "Time zone": org.timezone,
            Currency: org.default_currency,
            Language: org.default_language === "de" ? "German" : "English",
          }).map(([key, value]) => (
            <div
              key={key}
              className="flex flex-wrap justify-between gap-2 py-3"
            >
              <dt className="text-slate-600">{key}</dt>
              <dd className="font-medium">{value}</dd>
            </div>
          ))}
        </dl>
      </section>
    </>
  );
}
