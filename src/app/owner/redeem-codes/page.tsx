"use client";

import { FormEvent, useEffect, useState } from "react";
import Link from "next/link";
import { OwnerNav } from "@/components/owner-nav";

type RedeemCode = {id:string;code:string;type:string;status:string;creditsAmount:number|null;planName:string|null;durationDays:number|null;maxUses:number|null;usedCount:number;maxUsesPerUser:number;expiresAt:string|null};

export default function OwnerRedeemCodesPage() {
  const [codes,setCodes] = useState<RedeemCode[]>([]);
  const [type,setType] = useState("CREDITS");
  const [credits,setCredits] = useState("100");
  const [plan,setPlan] = useState("PRO");
  const [days,setDays] = useState("30");
  const [maxUses,setMaxUses] = useState("100");
  const [message,setMessage] = useState("");
  const [usage,setUsage] = useState<{codeId:string;redemptions:Array<{id:string;userId:string;redeemedAt:string}>}|null>(null);
  const [busy,setBusy] = useState(false);

  async function load() {
    const response = await fetch("/api/owner/redeem-codes");
    if (response.status===403) { setMessage("Owner verification required. Open the owner dashboard and verify your device token first."); return; }
    const payload = await response.json();
    if (!response.ok) { setMessage(payload.error??"Unable to load codes."); return; }
    setCodes(payload.codes??[]);
  }
  useEffect(()=>{void load();},[]);

  async function create(event:FormEvent<HTMLFormElement>) {
    event.preventDefault(); setBusy(true); setMessage("");
    try {
      const response = await fetch("/api/owner/redeem-codes",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({
        type,creditsAmount:type==="CREDITS"?Number(credits):undefined,planName:type==="CREDITS"?undefined:plan,durationDays:type==="CREDITS"?undefined:Number(days),maxUses:maxUses?Number(maxUses):null,maxUsesPerUser:1,
      })});
      const payload=await response.json();
      if(!response.ok) throw new Error(payload.error??"Unable to create code.");
      setMessage("Created redeem code: "+payload.code.code);
      await load();
    } catch(err) {setMessage(err instanceof Error?err.message:"Unable to create code.");}
    finally {setBusy(false);}
  }

  async function changeStatus(code:RedeemCode,status:string) {
    const response=await fetch(`/api/owner/redeem-codes/${code.id}`,{method:"PATCH",headers:{"Content-Type":"application/json"},body:JSON.stringify({status})});
    if(!response.ok){setMessage("Unable to update code.");return;}
    await load();
  }
  async function showUsage(code:RedeemCode) {
    const response=await fetch(`/api/owner/redeem-codes/${code.id}/usage`);
    const payload=await response.json();
    if(!response.ok){setMessage(payload.error??"Unable to load usage.");return;}
    setUsage({codeId:code.id,redemptions:payload.redemptions??[]});
  }
  async function remove(code:RedeemCode) {
    if(!window.confirm(`Delete or revoke ${code.code}?`)) return;
    const response=await fetch(`/api/owner/redeem-codes/${code.id}`,{method:"DELETE"});
    const payload=await response.json();
    if(!response.ok){setMessage(payload.error??"Unable to remove code.");return;}
    setMessage(payload.action==="disabled"?"Used code revoked; redemption history preserved.":"Unused code deleted.");
    await load();
  }

  return <main className="mx-auto min-h-screen max-w-6xl px-4 py-8">
    <header className="flex items-center justify-between"><Link href="/owner" className="font-semibold">ZENX AI · Owner</Link><Link href="/chat" className="text-xs text-zinc-400">Exit</Link></header>
    <OwnerNav/>
    <h1 className="mt-8 text-3xl font-semibold">Redeem code management</h1>
    <form onSubmit={create} className="mt-6 grid gap-3 rounded-2xl border border-white/10 bg-white/[.03] p-5 sm:grid-cols-2">
      <label className="text-sm text-zinc-300">Reward type<select value={type} onChange={e=>setType(e.target.value)} className="mt-2 w-full rounded-lg border border-white/10 bg-[#11111b] p-3"><option value="CREDITS">Credits</option><option value="SUBSCRIPTION">Subscription</option><option value="PRO">Pro</option></select></label>
      {type==="CREDITS"?<label className="text-sm text-zinc-300">Credits<input type="number" min="1" value={credits} onChange={e=>setCredits(e.target.value)} className="mt-2 w-full rounded-lg border border-white/10 bg-[#11111b] p-3"/></label>:<><label className="text-sm text-zinc-300">Plan name<input value={plan} onChange={e=>setPlan(e.target.value)} className="mt-2 w-full rounded-lg border border-white/10 bg-[#11111b] p-3"/></label><label className="text-sm text-zinc-300">Duration (days)<input type="number" min="1" max="3660" value={days} onChange={e=>setDays(e.target.value)} className="mt-2 w-full rounded-lg border border-white/10 bg-[#11111b] p-3"/></label></>}
      <label className="text-sm text-zinc-300">Maximum total uses<input type="number" min="1" value={maxUses} onChange={e=>setMaxUses(e.target.value)} className="mt-2 w-full rounded-lg border border-white/10 bg-[#11111b] p-3"/></label>
      <button disabled={busy} className="self-end rounded-lg bg-violet-500 p-3 text-sm font-medium disabled:opacity-50">{busy?"Creating…":"Generate code"}</button>
    </form>
    {message&&<p role="status" className="mt-4 rounded-xl bg-violet-500/10 p-3 text-sm text-violet-200">{message}</p>}
    <section className="mt-8 space-y-3">{codes.map(code=><article key={code.id} className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-white/10 p-4">
      <div><p className="font-mono font-semibold">{code.code}</p><p className="mt-1 text-xs text-zinc-500">{code.type} · {code.usedCount}/{code.maxUses??"∞"} used · {code.status}</p></div>
      <div className="flex gap-2"><button onClick={()=>showUsage(code)} className="rounded-lg border border-white/10 px-3 py-2 text-xs">Usage</button><button onClick={()=>changeStatus(code,code.status==="ACTIVE"?"DISABLED":"ACTIVE")} className="rounded-lg border border-white/10 px-3 py-2 text-xs">{code.status==="ACTIVE"?"Disable":"Enable"}</button><button onClick={()=>remove(code)} className="rounded-lg border border-red-400/20 px-3 py-2 text-xs text-red-300">Delete / revoke</button></div>
    </article>)}</section>
  </main>;
}