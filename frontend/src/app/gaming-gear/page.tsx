import Link from "next/link";

export default function GamingGearPage() {
  return (
    <main className="mx-auto flex min-h-screen w-full max-w-4xl flex-col items-start justify-center px-4 py-16 sm:px-8">
      <h1 className="text-3xl font-semibold text-foreground sm:text-4xl">Gaming Gear</h1>
      <p className="mt-4 max-w-2xl text-sm leading-7 text-muted-foreground sm:text-base">
        The dedicated GhostPlay Gaming Gear page is reserved for a separate experience and does not require sign-in.
      </p>
      <Link
        href="/"
        className="mt-8 rounded-lg border border-white/15 bg-white/5 px-4 py-2 text-sm text-foreground hover:bg-white/10"
      >
        Back to Home
      </Link>
    </main>
  );
}
