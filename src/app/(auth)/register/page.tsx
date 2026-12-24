"use client";

import { FormEvent, useState } from "react";
import Link from "next/link";
import { getSupabaseBrowserClient } from "@/lib/supabase/browser";

export default function RegisterPage() {
  const [mode,setMode]=useState<"email"|"phone">("email");
  const [name,setName]=useState("");
  const [email,setEmail]=useState("");
  const [password,setPassword]=useState("");
  const [phone,setPhone]=useState("+91");
  const [otp,setOtp]=useState("");
  const [otpSent,setOtpSent]=useState(false);
  const [message,setMessage]=useState("");
  const [busy,setBusy]=useState(false);

  async function submit(event:FormEvent<HTMLFormElement>) {
    event.preventDefault();setBusy(true);setMessage("");
    try {
      const supabase=getSupabaseBrowserClient();
      if(mode==="email") {
        const {data,error}=await supabase.auth.signUp({email,password,options:{data:{display_name:name}}});
        if(error)throw error;
        setMessage(data.session?"Account created. Opening your workspace…":"Account created. Check your email to confirm your address, then sign in.");
        if(data.session)window.location.assign("/chat");
      } else if(!otpSent) {
        if(!/^\+91[6-9]\d{9}$/.test(phone))throw new Error("Enter a valid Indian mobile number with +91.");
        const {error}=await supabase.auth.signInWithOtp({phone,options:{shouldCreateUser:true,data:{display_name:name}}});
        if(error)throw error;
        setOtpSent(true);setMessage("OTP sent to your phone. Enter it to finish registration.");
      } else {
        const {error}=await supabase.auth.verifyOtp({phone,token:otp,type:"sms"});
        if(error)throw error;
        window.location.assign("/chat");
      }
    } catch(error) {
      setMessage(error instanceof Error?error.message:"Unable to create account.");
    } finally {setBusy(false);}
  }

  return <main className="grid min-h-screen place-items-center px-4 py-10">
    <section className="w-full max-w-md rounded-3xl border border-white/10 bg-white/[.035] p-7">
      <Link href="/" className="text-sm text-violet-300">← ZENX AI</Link>
      <h1 className="mt-7 text-3xl font-semibold">Create your account</h1>
      <p className="mt-2 text-sm text-zinc-400">Register with email or an Indian mobile number.</p>
      <div className="mt-6 grid grid-cols-2 rounded-xl bg-black/30 p-1 text-sm">
        <button type="button" onClick={()=>{setMode("email");setMessage("");}} className={mode==="email"?"rounded-lg bg-violet-500 px-3 py-2":"px-3 py-2 text-zinc-400"}>Email</button>
        <button type="button" onClick={()=>{setMode("phone");setMessage("");setOtpSent(false);}} className={mode==="phone"?"rounded-lg bg-violet-500 px-3 py-2":"px-3 py-2 text-zinc-400"}>+91 Phone OTP</button>
      </div>
      <form onSubmit={submit} className="mt-6 space-y-4">
        <label className="block text-sm text-zinc-300">Name<input required minLength={2} maxLength={80} value={name} onChange={e=>setName(e.target.value)} className="mt-2 w-full rounded-xl border border-white/10 bg-black/30 px-4 py-3 outline-none focus:border-violet-400"/></label>
        {mode==="email"?<>
          <label className="block text-sm text-zinc-300">Email<input required type="email" autoComplete="email" value={email} onChange={e=>setEmail(e.target.value)} className="mt-2 w-full rounded-xl border border-white/10 bg-black/30 px-4 py-3 outline-none focus:border-violet-400"/></label>
          <label className="block text-sm text-zinc-300">Password<input required type="password" minLength={10} autoComplete="new-password" value={password} onChange={e=>setPassword(e.target.value)} className="mt-2 w-full rounded-xl border border-white/10 bg-black/30 px-4 py-3 outline-none focus:border-violet-400"/><span className="mt-1 block text-xs text-zinc-500">Use at least 10 characters.</span></label>
        </>:<>
          <label className="block text-sm text-zinc-300">Indian mobile number<input required inputMode="tel" value={phone} onChange={e=>setPhone(e.target.value)} placeholder="+919876543210" className="mt-2 w-full rounded-xl border border-white/10 bg-black/30 px-4 py-3 outline-none focus:border-violet-400"/></label>
          {otpSent&&<label className="block text-sm text-zinc-300">Verification code<input required inputMode="numeric" autoComplete="one-time-code" value={otp} onChange={e=>setOtp(e.target.value)} className="mt-2 w-full rounded-xl border border-white/10 bg-black/30 px-4 py-3 outline-none focus:border-violet-400"/></label>}
        </>}
        {message&&<p role="status" className="rounded-xl bg-violet-500/10 p-3 text-sm text-violet-200">{message}</p>}
        <button disabled={busy} className="w-full rounded-xl bg-violet-500 px-4 py-3 font-medium disabled:opacity-50">{busy?"Please wait…":mode==="phone"?(otpSent?"Verify OTP":"Send registration OTP"):"Create account"}</button>
      </form>
      <p className="mt-6 text-center text-sm text-zinc-400">Already registered? <Link className="text-violet-300" href="/login">Sign in</Link></p>
    </section>
  </main>;
}