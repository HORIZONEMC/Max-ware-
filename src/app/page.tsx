import Link from "next/link";

const models = [
  { name: "ZenGPT", description: "Fast help with coding, ideas and everyday work.", initials: "Z" },
  { name: "Broxy", description: "Careful analysis, long documents and structured writing.", initials: "B" },
  { name: "Proxy", description: "Image and file understanding with creative exploration.", initials: "P" },
] as const;

export default function HomePage() {
  return (
    <main className="min-h-screen px-4 py-6 sm:px-8">
      <header className="mx-auto flex max-w-7xl items-center justify-between border-b border-white/10 pb-5">
        <Link href="/" className="flex items-center gap-3 font-semibold tracking-wide">
          <span className="grid size-10 place-items-center rounded-xl bg-violet-500 text-lg font-black">Z</span>
          <span>ZENX <span className="text-violet-400">AI</span></span>
        </Link>
        <div className="flex items-center gap-2"><Link href="/login" className="rounded-xl border border-white/10 px-4 py-2 text-sm text-zinc-300 hover:bg-white/5">Sign in</Link><Link href="/register" className="rounded-xl bg-violet-500 px-4 py-2 text-sm font-medium">Get started</Link></div>
      </header>
      <section className="mx-auto max-w-5xl py-20 text-center sm:py-28">
        <div className="mb-5 inline-flex rounded-full border border-violet-400/20 bg-violet-400/10 px-4 py-2 text-xs text-violet-200">One workspace. Three specialized assistants.</div>
        <h1 className="text-4xl font-semibold tracking-tight sm:text-6xl">Meet your new <span className="text-violet-400">AI workspace.</span></h1>
        <p className="mx-auto mt-6 max-w-2xl text-base leading-7 text-zinc-400 sm:text-lg">Switch between focused AI assistants for everyday tasks, deep analysis and multimodal creativity.</p>
        <div className="mt-12 grid gap-4 text-left md:grid-cols-3">
          {models.map((model) => <article key={model.name} className="rounded-2xl border border-white/10 bg-white/[.035] p-6 transition hover:border-violet-400/40">
            <div className="mb-5 grid size-12 place-items-center rounded-xl bg-violet-500/15 text-xl font-semibold text-violet-300">{model.initials}</div>
            <h2 className="text-xl font-semibold">{model.name}</h2>
            <p className="mt-2 min-h-12 text-sm leading-6 text-zinc-400">{model.description}</p>
            <span className="mt-5 inline-flex rounded-full border border-white/10 px-3 py-1 text-xs text-zinc-500">Model connection pending</span>
          </article>)}
        </div>
        <div className="mt-12 rounded-2xl border border-white/10 bg-white/[.025] p-6 text-left">
          <p className="text-sm font-medium">Workspace setup in progress</p>
          <p className="mt-2 text-sm leading-6 text-zinc-400">Authentication, model connections and chat history will be enabled after server configuration. No API keys are exposed in this preview.</p>
        </div>
      </section>
      <footer className="mx-auto max-w-7xl border-t border-white/10 py-6 text-center text-xs text-zinc-600">ZENX AI · Built with a security-first, serverless architecture.</footer>
    </main>
  );
}