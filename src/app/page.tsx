export default function Home() {
  return (
    <main className="mx-auto max-w-3xl px-6 py-20 sm:py-32">
      <div className="border-t-4 border-emerald-800 pt-8">
        <h1 className="text-4xl font-semibold tracking-tight sm:text-5xl">
          AR Copilot
        </h1>
        <p className="mt-4 text-lg text-slate-700">
          The local development server is running.
        </p>
        <a
          href="/api/health"
          className="mt-8 inline-block rounded-sm font-medium text-emerald-800 underline underline-offset-4 focus-visible:outline-2 focus-visible:outline-offset-4"
        >
          View server health
        </a>
      </div>
    </main>
  );
}
