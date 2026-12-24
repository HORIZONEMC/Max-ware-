"use client";

import { FormEvent, useState } from "react";
import Link from "next/link";

export default function RedeemPage() {
  const [code,setCode] = useState("");
  const [message,setMessage] = useState("");
  const [success,setSuccess] = useState(false);
  const [busy,setBusy] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true); setMessage(""); setSuccess(false);
    try {
      const response = await fetch("/api/redeem",{
        method:"POST",
        headers:{"Content-Type":"application/json"},
        body:JSON.stringify({code}),
      });
      const payload = await response.json();
      if (!response.ok) throw new Error(payload.error ?? "Unable to redeem code.");
      const result = payload.result as {creditsGranted?:number;type?:string};
      setSuccess(true);
      setMessage(result.creditsGranted ? `Success! ${result.creditsGranted} credits were added to your account.` : "Code successfully redeemed. Your subscription entitlement has been updated.");
      setCode("");
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Unable to redeem code.");
    } finally { setBusy(false); }
  }

  return <main className="grid min-h-screen place-items-center px-4 py-10">
    <section className="w-full max-w-lg rounded-3xl border border-white/10 bg-white/[.035] p-7">
      <Link href="/chat" className="text-sm text-violet-300">← Back to chat</Link>
      <h1 className="mt-7 text-3xl font-semibold">Redeem a code</h1>
      <p className="mt-2 text-sm leading-6 text-zinc-400">Apply a valid ZENX AI code to claim credits or an eligible plan.</p>
      <form onSubmit={submit} className="mt-7 space-y-4">
        <label className="block text-sm text-zinc-300">Redeem code<input required minLength={4} maxLength={64} autoCapitalize="characters" value={code} onChange={e=>setCode(e.target.value)} placeholder="ENTER-CODE" className="mt-2 w-full rounded-xl border border-white/10 bg-black/30 px-4 py-3 uppercase outline-none focus:border-violet-400"/></label>
        {message && <p role="status" className={success?"rounded-xl bg-emerald-500/10 p-3 text-sm text-emerald-200":"rounded-xl bg-red-500/10 p-3 text-sm text-red-200"}>{message}</p>}
        <button disabled={busy||!code.trim()} className="w-full rounded-xl bg-violet-500 px-4 py-3 font-medium disabled:opacity-50">{busy?"Checking code…":"Redeem code"}</button>
      </form>
    </section>
  </main>;
}