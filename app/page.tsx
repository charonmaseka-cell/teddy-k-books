import Link from "next/link";
import { Logo } from "@/components/logo";

export default function Home() {
  return (
    <main className="flex flex-1 flex-col items-center justify-center px-6 py-24">
      <div className="max-w-xl text-center">
        <Logo className="justify-center" />
        <h1 className="mt-8 font-display text-4xl font-semibold tracking-tight text-teal">
          Your books, at a glance
        </h1>
        <p className="mt-4 text-lg text-ink-muted">
          Books and compliance for US small businesses, in one place, so no IRS
          or state deadline slips past you.
        </p>
        <Link
          href="/login"
          className="mt-8 inline-block rounded-md bg-teal px-5 py-2.5 text-sm font-medium text-white hover:bg-teal-dark"
        >
          Sign in
        </Link>
        <p className="mt-8 text-sm text-ink-muted">
          Teddy K Books reminds you of deadlines; it does not give tax advice.
          Check with the IRS, your state tax authority or your CPA.
        </p>
      </div>
    </main>
  );
}
