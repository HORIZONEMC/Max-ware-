"use client";

import { useState } from "react";
import Link from "next/link";
import { OwnerNav } from "@/components/owner-nav";

type Analytics = { users:number; activeUsers:number; conversations:number; paymentRecords:number; usageEvents:number; revenuePaise:number; currency:string };

export default function OwnerPage() {
  const [deviceToken,setDeviceToken] = useState("");
  const [analytics,setAnalytics] = useState<Analytics|null>(null);
  const [error,setError] = useState("");
  const [notice,setNotice] = useState("");
  const [busy,setBusy] = useState(false);

  async function bootstrap() {
    setBusy(true); setError(""); setNotice("");
    try {
      const response = await fetch("/api/owner/bootstrap",{method:"POST",headers:{"x-owner-device-token":deviceToken}});
      const payload = await response.json();
      if (!response.ok) throw new Error(payload.error ?? "Owner activation failed.");
      setNotice(payload.message ?? "Owner account activated.");
      await fetch("/api/owner/session",{method:"POST",headers:{"x-owner-device-token":deviceToken}});
    } catch (err) { setError(err instanceof Error ? err.message : "Owner activation failed."); }
    finally { setBusy(false); }
  }

  async function load() {
    setBusy(true); setError("");
    try {
      const sessionResponse = await fetch("/api/owner/session",{method:"POST",headers:{"x-owner-device-token":deviceToken}});
      if (!sessionResponse.ok) throw new Error("Owner identity or device token verification failed.");
      const response = await fetch("/api/owner/overview");
      const payload = await response.json();
      if (!response.ok) throw new Error(payload.error ?? "Owner access denied.");
      setAnalytics(payload);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to load owner dashboard.");
      setAnalytics(null);
    } finally { setBusy(false); }
  }

  return <main className="mx-auto min-h-screen max-w-6xl px-4 py-8">
    <header className="flex items-center justify-between border-b border-white/10 pb-5">
      <Link href="/chat" className="font-semibold">ZENX <span className="text-violet-400">AI</span></Link>
      <span className="rounded-full border border-amber-400/20 bg-amber-400/10 px-3 py-1 text-xs text-amber-200">Owner verification required</span>
    </header>
    <OwnerNav />
    <section className="mx-auto mt-12 max-w-xl rounded-3xl border border-white/10 bg-white/[.035] p-7">
      <h1 className="text-3xl font-semibold">Owner control center</h1>
      <p className="mt-2 text-sm leading-6 text-zinc-400">Access requires the verified allowlisted email and phone, an OWNER database role, and the registered device token. The token is held only in this page&apos;s memory.</p>
      <label className="mt-7 block text-sm text-zinc-300">Registered device token<input type="password" autoComplete="off" value={deviceToken} onChange={event=>setDeviceToken(event.target.value)} className="mt-2 w-full rounded-xl border border-white/10 bg-black/30 px-4 py-3 outline-none focus:border-violet-400"/></label>
      <button onClick={bootstrap} disabled={busy||deviceToken.length<32} className="mt-4 w-full rounded-xl border border-white/10 px-4 py-3 text-sm disabled:opacity-50">{busy?"Verifying…":"Activate first owner account"}</button>
      <button onClick={load} disabled={busy||deviceToken.length<32} className="mt-2 w-full rounded-xl bg-violet-500 px-4 py-3 font-medium disabled:opacity-50">{busy?"Verifying…":"Verify and load analytics"}</button>
      {notice && <p role="status" className="mt-4 rounded-xl bg-emerald-500/10 p-3 text-sm text-emerald-200">{notice}</p>}
      {error && <p role="alert" className="mt-4 rounded-xl bg-red-500/10 p-3 text-sm text-red-200">{error}</p>}
    </section>
    {analytics && <section className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
      {[
        ["Registered users",analytics.users.toLocaleString()],
        ["Active users (5 min)",analytics.activeUsers.toLocaleString()],
        ["Conversations",analytics.conversations.toLocaleString()],
        ["Payment records",analytics.paymentRecords.toLocaleString()],
        ["Usage events",analytics.usageEvents.toLocaleString()],
        ["Recorded revenue",new Intl.NumberFormat("en-IN",{style:"currency",currency:"INR"}).format(analytics.revenuePaise/100)],
      ].map(([label,value])=><article key={label} className="rounded-2xl border border-white/10 bg-white/[.035] p-5"><p className="text-sm text-zinc-500">{label}</p><p className="mt-2 text-2xl font-semibold">{value}</p></article>)}
    </section>}
  </main>;
}