import Link from "next/link";
import { Suspense } from "react";
import { Logo } from "@/components/logo";
import { LoginForm } from "./login-form";

export const metadata = { title: "Sign in · Teddy K Books" };

export default function LoginPage() {
  return (
    <main className="flex flex-1 flex-col items-center justify-center px-6 py-16">
      <div className="w-full max-w-sm">
        <Link href="/" aria-label="Teddy K Books home">
          <Logo />
        </Link>
        <h1 className="mt-8 font-display text-2xl font-semibold tracking-tight text-teal">
          Sign in
        </h1>
        <p className="mt-2 mb-6 text-sm text-ink-muted">
          Enter your email and we&apos;ll send you a magic link to sign in or
          create your account.
        </p>
        <Suspense fallback={<div className="h-40" />}>
          <LoginForm />
        </Suspense>
      </div>
    </main>
  );
}
