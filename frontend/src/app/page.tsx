import { FaDiscord, FaGithub } from "react-icons/fa";
import Link from "next/link";

export const dynamic = "force-dynamic";

const vibePillars = [
  {
    title: "Dark, Not Dull",
    text: "Deep slate surfaces with soft contrast and strong readability.",
  },
  {
    title: "Lightweight Motion",
    text: "Subtle response on clicks, focus, and hovers without visual noise.",
  },
  {
    title: "Simple by Default",
    text: "Clear hierarchy and breathing room so users focus on actions.",
  },
];

export default function Home() {
  return (
    <main className="mx-auto flex min-h-screen w-full max-w-6xl items-center px-6 py-16 sm:px-10">
      <section className="w-full space-y-8 rounded-3xl border border-white/10 bg-card/75 p-6 shadow-2xl shadow-black/30 backdrop-blur-sm sm:p-10">
        <header className="space-y-4">
          <div className="inline-flex items-center gap-3 rounded-full border border-white/15 bg-white/5 px-4 py-2 text-xs tracking-wide text-foreground/85 uppercase">
            <FaGithub className="text-base text-foreground/80" />
            <span>x</span>
            <FaDiscord className="text-base text-blue-300" />
            <span>ghost ui direction</span>
          </div>

          <h1 className="max-w-3xl text-3xl leading-tight font-semibold text-foreground sm:text-5xl">
            Buy and sell gaming accounts in one clean marketplace.
          </h1>

          <p className="max-w-2xl text-sm leading-7 text-muted-foreground sm:text-base">
            Marketplace is public for browsing and purchases. Dashboard is private
            for each user to manage listings, visibility, and profile setup.
          </p>
        </header>

        <div className="grid gap-4 sm:grid-cols-3">
          {vibePillars.map((item) => (
            <article
              key={item.title}
              className="rounded-2xl border border-white/10 bg-background/50 p-5 hover:border-blue-300/30 hover:bg-background/70"
            >
              <h2 className="text-base font-medium text-foreground">{item.title}</h2>
              <p className="mt-2 text-sm leading-6 text-muted-foreground">{item.text}</p>
            </article>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <Link
            href="/marketplace"
            className="rounded-xl bg-primary px-5 py-2.5 text-sm font-medium text-primary-foreground hover:brightness-110"
          >
            Open Marketplace
          </Link>
          <Link
            href="/dashboard"
            className="rounded-xl border border-white/15 bg-white/5 px-5 py-2.5 text-sm font-medium text-foreground hover:bg-white/10"
          >
            Open Private Dashboard
          </Link>
        </div>
      </section>
    </main>
  );
}
