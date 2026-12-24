"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { OwnerNav } from "@/components/owner-nav";

type UserRow={id:string;name:string|null;email:string|null;phone:string|null;role:string;status:string;credits:number;createdAt:string};

export default function OwnerUsersPage() {
  const [users,setUsers]=useState<UserRow[]>([]);
  const [query,setQuery]=useState("");
  const [message,setMessage]=useState("");
  async function load() {
    const response=await fetch("/api/owner/users?q="+encodeURIComponent(query));
    const payload=await response.json();
    if(!response.ok){setMessage(payload.error??"Owner verification required.");return;}
    setUsers(payload.users??[]);setMessage("");
  }
  useEffect(()=>{void load();},[]);
  async function changeStatus(user:UserRow) {
    const status=user.status==="ACTIVE"?"SUSPENDED":"ACTIVE";
    const response=await fetch(`/api/owner/users/${user.id}`,{method:"PATCH",headers:{"Content-Type":"application/json"},body:JSON.stringify({status})});
    const payload=await response.json();
    if(!response.ok){setMessage(payload.error??"Unable to update user.");return;}
    await load();
  }
  return <main className="mx-auto min-h-screen max-w-6xl px-4 py-8">
    <header className="flex items-center justify-between"><Link href="/owner" className="font-semibold">ZENX AI · Owner</Link><Link href="/chat" className="text-xs text-zinc-400">Exit</Link></header><OwnerNav/>
    <h1 className="mt-8 text-3xl font-semibold">User management</h1>
    <form onSubmit={e=>{e.preventDefault();void load();}} className="mt-5 flex gap-2"><input value={query} onChange={e=>setQuery(e.target.value)} placeholder="Search name or email" className="min-w-0 flex-1 rounded-xl border border-white/10 bg-white/[.03] px-4 py-3 text-sm"/><button className="rounded-xl bg-violet-500 px-4 text-sm">Search</button></form>
    {message&&<p className="mt-4 rounded-xl bg-amber-500/10 p-3 text-sm text-amber-200">{message}</p>}
    <div className="mt-6 space-y-3">{users.map(user=><article key={user.id} className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-white/10 p-4">
      <div className="min-w-0"><p className="truncate font-medium">{user.name||"Unnamed user"}</p><p className="truncate text-xs text-zinc-500">{user.email||user.phone||user.id}</p><p className="mt-1 text-xs text-zinc-500">{user.role} · {user.credits} credits · {user.status}</p></div>
      {user.role==="USER"&&<button onClick={()=>changeStatus(user)} className="rounded-lg border border-white/10 px-3 py-2 text-xs">{user.status==="ACTIVE"?"Suspend":"Restore"}</button>}
    </article>)}</div>
  </main>;
}