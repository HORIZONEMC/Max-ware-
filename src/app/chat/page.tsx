"use client";

import { FormEvent, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { getSupabaseBrowserClient } from "@/lib/supabase/browser";
import type { ModelId } from "@/lib/ai/types";
import { ChatMessageContent } from "@/components/chat-message-content";
import { VoiceControls } from "@/components/voice-controls";
import { DeviceRegister } from "@/components/device-register";

type Message = { role: "user" | "assistant"; content: string };
type UploadedFile = { path:string; name:string; mimeType:string; size:number };
const models: { id: ModelId; name: string; subtitle: string }[] = [
  { id: "ZENGPT", name: "ZenGPT", subtitle: "Fast and conversational" },
  { id: "BROXY", name: "Broxy", subtitle: "Deep analysis and writing" },
  { id: "PROXY", name: "Proxy", subtitle: "Creative and multimodal-ready" },
];

export default function ChatPage() {
  const router = useRouter();
  const [model,setModel] = useState<ModelId>("ZENGPT");
  const [webSearch,setWebSearch] = useState(false);
  const [messages,setMessages] = useState<Message[]>([]);
  const [chatId,setChatId] = useState<string | undefined>(undefined);
  const [input,setInput] = useState("");
  const [attachments,setAttachments] = useState<UploadedFile[]>([]);
  const [uploading,setUploading] = useState(false);
  const [busy,setBusy] = useState(false);
  const [email,setEmail] = useState("");
  const [credits,setCredits] = useState<number|null>(null);
  const [error,setError] = useState("");
  const bottomRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let active = true;
    getSupabaseBrowserClient().auth.getUser().then((result: { data: { user: { email: string | null; phone: string | null } | null } }) => {
      if (!active) return;
      if (!result.data.user) router.replace("/login");
      else {
        setEmail(result.data.user.email ?? result.data.user.phone ?? "Account");
        fetch("/api/account").then(response=>response.json()).then(payload=>setCredits(payload.profile?.credits ?? null)).catch(()=>setCredits(null));
      }
    }).catch(() => router.replace("/login"));
    return () => { active = false; };
  },[router]);

  useEffect(() => { bottomRef.current?.scrollIntoView({behavior:"smooth"}); },[messages]);

  useEffect(() => {
    const requestedChatId = new URLSearchParams(window.location.search).get("chatId");
    if (!requestedChatId) return;
    fetch(`/api/chats/${encodeURIComponent(requestedChatId)}`)
      .then(async response => {
        if (!response.ok) throw new Error("Unable to open conversation.");
        return response.json();
      })
      .then(payload => {
        setChatId(payload.chat.id);
        setModel(payload.chat.model);
        setMessages((payload.messages ?? []).map((item: {role:string;content:string}) => ({
          role: item.role === "USER" ? "user" : "assistant",
          content: item.content,
        })));
      })
      .catch(error => setError(error instanceof Error ? error.message : "Unable to open conversation."));
  }, []);

  async function uploadFile(file: File) {
    setUploading(true);
    setError("");
    try {
      const form = new FormData();
      form.append("file",file);
      const response = await fetch("/api/uploads",{method:"POST",body:form});
      const payload = await response.json();
      if (!response.ok) throw new Error(payload.error ?? "Upload failed.");
      setAttachments(current=>[...current,payload.file as UploadedFile].slice(0,4));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Upload failed.");
    } finally { setUploading(false); }
  }

  async function send(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const text = input.trim();
    if (!text || busy) return;
    const outgoingAttachments = attachments;
    const nextMessages: Message[] = [...messages,{role:"user",content:text}];
    setMessages([...nextMessages,{role:"assistant",content:""}]);
    setInput("");
    setAttachments([]);
    setBusy(true);
    setError("");
    try {
      const response = await fetch("/api/chat",{
        method:"POST",
        headers:{"Content-Type":"application/json"},
        body:JSON.stringify({model,chatId,messages:nextMessages.slice(-30),attachments:outgoingAttachments,webSearch}),
      });
      if (!response.ok || !response.body) {
        const payload = await response.json().catch(()=>({}));
        throw new Error(payload.error ?? "Unable to start this conversation.");
      }
      const reader = response.body.getReader();
      const decoder = new TextDecoder();
      let buffer = "";
      while (true) {
        const {value,done} = await reader.read();
        if (done) break;
        buffer += decoder.decode(value,{stream:true});
        const lines = buffer.split("\n");
        buffer = lines.pop() ?? "";
        for (const line of lines) {
          if (!line.startsWith("data:")) continue;
          const raw = line.slice(5).trim();
          if (!raw || raw === "[DONE]") continue;
          const eventData = JSON.parse(raw) as {delta?:string;error?:string;chatId?:string;creditsRemaining?:number};
          if (typeof eventData.creditsRemaining === "number") setCredits(eventData.creditsRemaining);
          if (eventData.chatId) setChatId(eventData.chatId);
          if (eventData.error) throw new Error(eventData.error);
          if (eventData.delta) {
            setMessages(current => {
              const copy = [...current];
              const last = copy[copy.length-1];
              if (last?.role === "assistant") copy[copy.length-1] = {...last,content:last.content+eventData.delta};
              return copy;
            });
          }
        }
      }
    } catch (err) {
      const textError = err instanceof Error ? err.message : "Something went wrong.";
      setError(textError);
      setMessages(current => current.map((item,index) => index===current.length-1 && item.role==="assistant" && !item.content ? {...item,content:"The response could not be completed."} : item));
    } finally {
      setBusy(false);
    }
  }

  async function signOut() {
    await getSupabaseBrowserClient().auth.signOut();
    router.replace("/login");
  }

  return <main className="flex min-h-screen flex-col"><DeviceRegister/>
    <header className="flex items-center justify-between border-b border-white/10 px-4 py-4 sm:px-7">
      <div className="flex items-center gap-4"><a href="/" className="font-semibold">ZENX <span className="text-violet-400">AI</span></a><a href="/history" className="text-xs text-zinc-400 hover:text-white">History</a><a href="/redeem" className="text-xs text-zinc-400 hover:text-white">Redeem</a><a href="/subscription" className="text-xs text-zinc-400 hover:text-white">Plans</a></div>
      <div className="flex items-center gap-3 text-xs text-zinc-400"><span className="hidden sm:inline">{email}</span><span className="rounded-lg border border-violet-400/20 bg-violet-400/10 px-2 py-1 text-violet-200">{credits===null?"Credits —":credits+" credits"}</span><button onClick={signOut} className="rounded-lg border border-white/10 px-3 py-2 hover:bg-white/5">Sign out</button></div>
    </header>
    <div className="mx-auto flex w-full max-w-5xl flex-1 flex-col px-4">
      <div className="flex flex-wrap gap-2 py-5">
        {models.map(item=><button key={item.id} onClick={()=>{setModel(item.id);if(item.id!=="PROXY")setWebSearch(false);}} className={model===item.id?"rounded-xl border border-violet-400/50 bg-violet-500/15 px-4 py-2 text-left":"rounded-xl border border-white/10 px-4 py-2 text-left hover:bg-white/5"}>
          <span className="block text-sm font-medium">{item.name}</span><span className="block text-xs text-zinc-500">{item.subtitle}</span>
        </button>)}
      </div>
      <section aria-live="polite" className="flex-1 space-y-5 pb-8">
        {messages.length===0 && <div className="grid min-h-[45vh] place-items-center text-center"><div><div className="text-4xl font-semibold">What can I help with?</div><p className="mt-3 text-sm text-zinc-500">You are chatting with {models.find(item=>item.id===model)?.name}.</p></div></div>}
        {messages.map((item,index)=><div key={index} className={item.role==="user"?"ml-auto max-w-[85%] rounded-2xl bg-violet-500/20 px-4 py-3":"max-w-[90%] whitespace-pre-wrap rounded-2xl border border-white/10 bg-white/[.035] px-4 py-3 leading-7"}><p className="mb-1 text-xs font-semibold text-zinc-500">{item.role==="user"?"You":models.find(entry=>entry.id===model)?.name}</p>{item.role==="user" ? item.content : item.content ? <ChatMessageContent content={item.content}/> : (busy && index===messages.length-1 ? "Thinking…" : "")}</div>)}
        <div ref={bottomRef}/>
      </section>
      {error && <p role="alert" className="mb-3 rounded-xl bg-red-500/10 p-3 text-sm text-red-200">{error}</p>}
      <div className="mb-2 flex justify-end"><VoiceControls onTranscript={text=>setInput(current=>current?current+" "+text:text)} lastAssistantMessage={[...messages].reverse().find(item=>item.role==="assistant")?.content??""}/></div>
      {attachments.length > 0 && <div className="mb-2 flex flex-wrap gap-2">{attachments.map(file => <span key={file.path} className="rounded-lg border border-white/10 px-2 py-1 text-xs text-zinc-400">{file.name}<button type="button" onClick={() => setAttachments(current => current.filter(item => item.path !== file.path))} className="ml-2 text-red-300" aria-label={`Remove ${file.name}`}>×</button></span>)}</div>}
      <form onSubmit={send} className="sticky bottom-0 mb-5 flex gap-2 rounded-2xl border border-white/10 bg-[#11111b] p-2 shadow-2xl">
        <label className="self-end rounded-xl border border-white/10 px-3 py-3 text-xs text-zinc-300 hover:bg-white/5">
          {uploading ? "…" : "Attach"}
          <input type="file" className="hidden" accept="image/jpeg,image/png,image/webp,image/gif,text/plain,text/markdown," disabled={uploading || attachments.length >= 4} onChange={event => { const file = event.target.files?.[0]; if (file) void uploadFile(file); event.currentTarget.value = ""; }} />
        </label>
        <textarea value={input} onChange={e=>setInput(e.target.value)} onKeyDown={e=>{if(e.key==="Enter"&&!e.shiftKey){e.preventDefault();e.currentTarget.form?.requestSubmit();}}} rows={2} maxLength={12000} placeholder="Message ZENX AI…" className="max-h-40 min-h-12 flex-1 resize-y bg-transparent px-3 py-3 text-sm outline-none placeholder:text-zinc-600"/>
        <button disabled={busy||uploading||(!input.trim()&&attachments.length===0)} className="self-end rounded-xl bg-violet-500 px-4 py-3 text-sm font-medium disabled:opacity-40">{busy?"…":"Send"}</button>
      </form>
    </div>
  </main>;
}