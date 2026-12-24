"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { OwnerNav } from "@/components/owner-nav";

type Payment={id:string;userId:string;gateway:string;gatewayOrderId:string|null;amountPaise:number;currency:string;status:string;paidAt:string|null;createdAt:string};

export default function OwnerPaymentsPage() {
  const [payments,setPayments]=useState<Payment[]>([]);
  const [message,setMessage]=useState("");
  useEffect(()=>{fetch("/api/owner/payments").then(async response=>{const payload=await response.json();if(!response.ok)throw new Error(payload.error??"Unable to load payments.");setPayments(payload.payments??[]);}).catch(error=>setMessage(error instanceof Error?error.message:"Unable to load payments."));},[]);
  return <main className="mx-auto min-h-screen max-w-6xl px-4 py-8">
    <header className="flex items-center justify-between"><Link href="/owner" className="font-semibold">ZENX AI · Owner</Link><Link href="/chat" className="text-xs text-zinc-400">Exit</Link></header><OwnerNav/>
    <h1 className="mt-8 text-3xl font-semibold">Payment records</h1>
    <p className="mt-2 text-sm text-zinc-500">Amounts are stored in paise and displayed in INR. Refund actions remain disabled until gateway verification is configured.</p>
    {message&&<p role="alert" className="mt-4 rounded-xl bg-amber-500/10 p-3 text-sm text-amber-200">{message}</p>}
    <div className="mt-6 space-y-3">{payments.map(payment=><article key={payment.id} className="rounded-xl border border-white/10 p-4">
      <div className="flex flex-wrap justify-between gap-2"><span className="font-medium">{new Intl.NumberFormat("en-IN",{style:"currency",currency:"INR"}).format(payment.amountPaise/100)}</span><span className="text-xs text-zinc-400">{payment.status}</span></div>
      <p className="mt-2 break-all text-xs text-zinc-500">{payment.gateway} · {payment.gatewayOrderId||payment.id}</p><p className="mt-1 text-xs text-zinc-600">{new Date(payment.createdAt).toLocaleString()}</p>
    </article>)}</div>
  </main>;
}