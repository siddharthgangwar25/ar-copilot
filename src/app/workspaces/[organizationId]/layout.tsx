import type { ReactNode } from "react";
import Link from "next/link";

export default async function OrganizationLayout({
  children,
  params,
}: {
  children: ReactNode;
  params: Promise<{ organizationId: string }>;
}) {
  const { organizationId } = await params;
  const base = "/workspaces/" + encodeURIComponent(organizationId);
  return (
    <>
      <nav
        aria-label="Organization navigation"
        className="mb-8 flex flex-wrap gap-6 border-b border-stone-200 pb-4 text-sm"
      >
        <Link className="text-link" href={base}>
          Overview
        </Link>
        <Link className="text-link" href={base + "/action-queue"}>
          Action queue
        </Link>
        <Link className="text-link" href={base + "/invoices"}>
          Invoices
        </Link>
        <Link className="text-link" href={base + "/imports"}>
          Imports
        </Link>
      </nav>
      {children}
    </>
  );
}
