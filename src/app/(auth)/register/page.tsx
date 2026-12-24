"use client";

import { FormEvent, useState } from "react";
import Link from "next/link";
import { getSupabaseBrowserClient } from "@/lib/supabase/browser";

export default function RegisterPage() {
  const [name,setName] = useState("");
  const [email,setEmail] = useState("");
  const [password,setPassword] = useState("");
  const [message,setMessage] = useState("");
  const [busy,setBusy] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setMessage("");
    try {
      const supabase = getSupabaseBrowserClient();
      const { data, error } = await supabase.auth.signUp({
        email,
        password,
        options: { data: { display_name: name } },
      });
      if (error) throw error;
      setMessage(data.session ? "Account created. Opening your workspace…" : "Account created. Check your email to confirm your address, then sign in.");
      if (data.session) window.location.assign("/chat");
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Unable to create account.");
    } finally {
      setBusy(false);
    }
  }

  return <main className="grid min-h-screen place-items-center px-4 py-10">
    <section className="w-full max-w-md rounded-3xl border border-white/10 bg-white/[.035] p-7">
      <Link href="/" className="text-sm text-violet-300">← ZENX AI</Link>
      <h1 className="mt-7 text-3xl font-semibold">Create your account</h1>
      <p className="mt-2 text-sm text-zinc-400">Start with a verified email address.</p>
      <form onSubmit={submit} className="mt-7 space-y-4">
        <label className="block text-sm text-zinc-300">Name<input required minLength={2} maxLength={80} value={name} onChange={e=>setName(e.target.value)} className="mt-2 w-full rounded-xl border border-white/10 bg-black/30 px-4 py-3 outline-none focus:border-violet-400"/></label>
        <label className="block text-sm text-zinc-300">Email<input required type="email" autoComplete="email" value={email} onChange={e=>setEmail(e.target.value)} className="mt-2 w-full rounded-xl border border-white/10 bg-black/30 px-4 py-3 outline-none focus:border-violet-400"/></label>
        <label className="block text-sm text-zinc-300">Password<input required type="password" minLength={10} autoComplete="new-password" value={password} onChange={e=>setPassword(e.target.value)} className="mt-2 w-full rounded-xl border border-white/10 bg-black/30 px-4 py-3 outline-none focus:border-violet-400"/><span className="mt-1 block text-xs text-zinc-500">Use at least 10 characters.</span></label>
        {message && <p role="status" className="rounded-xl bg-violet-500/10 p-3 text-sm text-violet-200">{message}</p>}
        <button disabled={busy} className="w-full rounded-xl bg-violet-500 px-4 py-3 font-medium disabled:opacity-50">{busy?"Creating account…":"Create account"}</button>
      </form>
      <p className="mt-6 text-center text-sm text-zinc-400">Already registered? <Link className="text-violet-300" href="/login">Sign in</Link></p>
    </section>
  </main>;
}