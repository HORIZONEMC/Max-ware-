"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";

type ChatSummary = { id:string; title:string; model:string; updatedAt:string };

export default function HistoryPage() {
  const router = useRouter();
  const [chats,setChats] = useState<ChatSummary[]>([]);
  const [error,setError] = useState("");
  const [query,setQuery] = useState("");
  const [busy,setBusy] = useState(true);

  async function load() {
    setBusy(true); setError("");
    try {
      const response = await fetch("/api/chats?q="+encodeURIComponent(query));
      if (response.status === 401) { router.replace("/login"); return; }
      const payload = await response.json();
      if (!response.ok) throw new Error(payload.error ?? "Unable to load history.");
      setChats(payload.chats ?? []);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to load history.");
    } finally { setBusy(false); }
  }

  useEffect(() => { void load(); }, []);

  async function rename(chat:ChatSummary) {
    const title = window.prompt("New conversation title",chat.title);
    if (!title?.trim()) return;
    const response = await fetch(`/api/chats/${encodeURIComponent(chat.id)}`,{
      method:"PATCH",headers:{"Content-Type":"application/json"},body:JSON.stringify({title}),
    });
    if (!response.ok) { setError("Unable to rename this conversation."); return; }
    await load();
  }

  async function remove(chat:ChatSummary) {
    if (!window.confirm("Delete this conversation and its messages?")) return;
    const response = await fetch(`/api/chats/${encodeURIComponent(chat.id)}`,{method:"DELETE"});
    if (!response.ok) { setError("Unable to delete this conversation."); return; }
    setChats(current=>current.filter(item=>item.id!==chat.id));
  }

  return <main className="mx-auto min-h-screen max-w-4xl px-4 py-8">
    <header className="flex items-center justify-between border-b border-white/10 pb-5">
      <a href="/chat" className="font-semibold">ZENX <span className="text-violet-400">AI</span></a>
      <a href="/chat" className="rounded-xl bg-violet-500 px-4 py-2 text-sm">New chat</a>
    </header>
    <h1 className="mt-10 text-3xl font-semibold">Conversation history</h1>
    <p className="mt-2 text-sm text-zinc-400">Your recent conversations, saved to your account.</p>
    {error && <p role="alert" className="mt-5 rounded-xl bg-red-500/10 p-3 text-sm text-red-200">{error}</p>}
    <form onSubmit={event=>{event.preventDefault();void load();}} className="mt-6 flex gap-2"><input value={query} onChange={event=>setQuery(event.target.value)} placeholder="Search conversations" className="min-w-0 flex-1 rounded-xl border border-white/10 bg-white/[.03] px-4 py-3 text-sm"/><button className="rounded-xl bg-violet-500 px-4 text-sm">Search</button></form>
    <section className="mt-7 space-y-3">
      {busy && <p className="text-sm text-zinc-500">Loading conversations…</p>}
      {!busy && chats.length===0 && <div className="rounded-2xl border border-white/10 p-7 text-sm text-zinc-400">No conversations yet.</div>}
      {chats.map(chat=><article key={chat.id} className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-white/10 bg-white/[.025] p-4">
        <button onClick={()=>router.push(`/chat?chatId=${encodeURIComponent(chat.id)}`)} className="min-w-0 flex-1 text-left">
          <span className="block truncate font-medium">{chat.title}</span>
          <span className="mt-1 block text-xs text-zinc-500">{chat.model} · {new Date(chat.updatedAt).toLocaleString()}</span>
        </button>
        <div className="flex gap-2"><button onClick={()=>rename(chat)} className="rounded-lg border border-white/10 px-3 py-2 text-xs text-zinc-300">Rename</button><button onClick={()=>remove(chat)} className="rounded-lg border border-red-400/20 px-3 py-2 text-xs text-red-300">Delete</button></div>
      </article>)}
    </section>
  </main>;
}