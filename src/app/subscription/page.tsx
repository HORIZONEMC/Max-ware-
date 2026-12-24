"use client";

import Script from "next/script";
import { useEffect, useState } from "react";
import Link from "next/link";

type Plan={id:"credits_100"|"pro_monthly";name:string;amountPaise:number};
declare global {
  interface Window {
    Razorpay?: new (options: Record<string, unknown>) => { open: () => void };
  }
}

export default function SubscriptionPage() {
  const [plans,setPlans]=useState<Plan[]>([]);
  const [message,setMessage]=useState("");
  const [busy,setBusy]=useState<string|null>(null);
  const [scriptReady,setScriptReady]=useState(false);

  useEffect(()=>{
    fetch("/api/payments/plans").then(async response=>{const payload=await response.json();setPlans(payload.plans??[]);})
      .catch(()=>setMessage("Unable to load plans."));
  },[]);

  async function checkout(plan:Plan) {
    if(!scriptReady||!window.Razorpay){setMessage("Payment checkout is still loading.");return;}
    setBusy(plan.id);setMessage("");
    try {
      const response=await fetch("/api/payments/order",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({planId:plan.id})});
      const order=await response.json();
      if(!response.ok)throw new Error(order.error??"Unable to start payment.");
      const checkoutInstance=new window.Razorpay({
        key:order.keyId,
        amount:order.amount,
        currency:order.currency,
        name:"ZENX AI",
        description:plan.name,
        order_id:order.orderId,
        theme:{color:"#8b5cf6"},
        modal:{ondismiss:()=>setMessage("Checkout closed. No access is granted until the payment webhook is verified.")},
        handler:()=>setMessage("Payment submitted. Your account updates only after the verified payment webhook is processed."),
      });
      checkoutInstance.open();
    } catch(error) {
      setMessage(error instanceof Error?error.message:"Unable to start payment.");
    } finally {setBusy(null);}
  }

  return <main className="mx-auto min-h-screen max-w-5xl px-4 py-8">
    <Script src="https://checkout.razorpay.com/v1/checkout.js" strategy="afterInteractive" onLoad={()=>setScriptReady(true)} onError={()=>setMessage("Payment checkout could not be loaded.")}/>
    <header className="flex items-center justify-between border-b border-white/10 pb-5"><Link href="/chat" className="font-semibold">ZENX <span className="text-violet-400">AI</span></Link><Link href="/chat" className="text-xs text-zinc-400">Back to chat</Link></header>
    <section className="py-12 text-center"><h1 className="text-4xl font-semibold">Plans and credits</h1><p className="mt-3 text-sm text-zinc-400">Payments are processed securely. Credits and subscriptions activate only after server-side webhook verification.</p></section>
    {plans.length===0?<div className="rounded-2xl border border-white/10 p-7 text-center text-sm text-zinc-400">No paid plans are configured yet. The owner must set plan prices and payment credentials first.</div>:<div className="mx-auto grid max-w-3xl gap-4 sm:grid-cols-2">{plans.map(plan=><article key={plan.id} className="rounded-2xl border border-white/10 bg-white/[.035] p-6">
      <h2 className="text-xl font-semibold">{plan.name}</h2><p className="mt-3 text-3xl font-semibold">{new Intl.NumberFormat("en-IN",{style:"currency",currency:"INR"}).format(plan.amountPaise/100)}</p>
      <button onClick={()=>checkout(plan)} disabled={busy!==null||!scriptReady} className="mt-6 w-full rounded-xl bg-violet-500 px-4 py-3 text-sm font-medium disabled:opacity-50">{busy===plan.id?"Opening checkout…":"Continue to checkout"}</button>
    </article>)}</div>}
    {message&&<p role="status" className="mx-auto mt-6 max-w-3xl rounded-xl bg-violet-500/10 p-3 text-sm text-violet-200">{message}</p>}
  </main>;
}