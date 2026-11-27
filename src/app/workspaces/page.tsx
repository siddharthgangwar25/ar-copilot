import Link from "next/link";
import { listWorkspaces } from "@/services/workspaces";
import { CreateWorkspaceForm } from "./create-form";

export default async function WorkspacesPage() {
  const { memberships, email } = await listWorkspaces();
  return (
    <>
      <h1 className="text-3xl font-semibold">
        {memberships.length ? "Your workspaces" : "Create your first workspace"}
      </h1>
      <p className="mt-2 text-slate-600">Signed in as {email}</p>
      {memberships.length ? (
        <ul className="mt-8 max-w-2xl divide-y divide-stone-200 border-y border-stone-200">
          {memberships.map(({ organizations: org, role }) => (
            <li key={org.id}>
              <Link
                className="flex items-center justify-between gap-4 py-5"
                href={"/workspaces/" + org.id}
              >
                <span className="text-link text-lg">{org.name}</span>
                <span className="capitalize text-slate-600">{role}</span>
              </Link>
            </li>
          ))}
        </ul>
      ) : (
        <CreateWorkspaceForm />
      )}
    </>
  );
}
