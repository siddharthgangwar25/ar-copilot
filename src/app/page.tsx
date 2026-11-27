import Link from "next/link";

export default function Home() {
  return (
    <main className="mx-auto max-w-3xl px-6 py-20 sm:py-32">
      <div className="border-t-4 border-emerald-800 pt-8">
        <h1 className="text-4xl font-semibold tracking-tight sm:text-5xl">
          AR Copilot
        </h1>
        <p className="mt-4 text-lg text-slate-700">
          Your organization’s accounts receivable workspace.
        </p>
        <div className="mt-8 flex flex-wrap items-center gap-6">
          <Link href="/workspaces" className="primary">
            Open workspace
          </Link>
          <a href="/api/health" className="text-link">
            View server health
          </a>
        </div>
      </div>
    </main>
  );
}
