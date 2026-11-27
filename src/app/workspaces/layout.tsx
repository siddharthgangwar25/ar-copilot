import type { ReactNode } from "react";
import Link from "next/link";
import { signOut } from "@/app/sign-in/actions";

export default function WorkspaceLayout({ children }: { children: ReactNode }) {
  return (
    <>
      <header className="border-b border-stone-200 bg-white">
        <nav
          aria-label="Workspace navigation"
          className="mx-auto flex max-w-5xl items-center gap-6 px-6 py-5"
        >
          <Link className="brand" href="/">
            AR Copilot
          </Link>
          <Link href="/workspaces" className="text-link">
            Workspaces
          </Link>
          <form action={signOut} className="ml-auto">
            <button className="text-link">Sign out</button>
          </form>
        </nav>
      </header>
      <main className="mx-auto max-w-5xl px-6 py-12">{children}</main>
    </>
  );
}
