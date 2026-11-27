import Link from "next/link";
import { SignInForm } from "./form";

export default function SignInPage() {
  return (
    <main className="mx-auto max-w-lg px-6 py-20">
      <Link className="brand" href="/">
        AR Copilot
      </Link>
      <h1 className="mt-9 mb-3 text-3xl font-semibold">
        Sign in to your workspace
      </h1>
      <p className="mb-7 text-slate-600">
        Use your email to sign in or create an account.
      </p>
      <SignInForm />
    </main>
  );
}
