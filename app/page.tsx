import Link from "next/link";

export default function Home() {
  return (
    <main className="flex flex-1 flex-col items-center justify-center px-6 py-24">
      <div className="max-w-xl text-center">
        <h1 className="text-4xl font-semibold tracking-tight">Teddy K Books</h1>
        <p className="mt-4 text-lg text-zinc-600">
          Books and compliance for US small businesses, in one place, so no IRS
          or state deadline slips past you.
        </p>
        <Link
          href="/login"
          className="mt-8 inline-block rounded-md bg-zinc-900 px-5 py-2.5 text-sm font-medium text-white hover:bg-zinc-800"
        >
          Sign in
        </Link>
        <p className="mt-8 text-sm text-zinc-500">
          Teddy K Books reminds you of deadlines; it does not give tax advice.
          Check with the IRS, your state tax authority or your CPA.
        </p>
      </div>
    </main>
  );
}
