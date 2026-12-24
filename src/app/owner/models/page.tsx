"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { OwnerNav } from "@/components/owner-nav";

type ModelConfig={
  id?:string;type:"ZENGPT"|"BROXY"|"PROXY";enabled:boolean;displayName:string;systemPrompt:string;
  temperature:number;maxTokens:number;contextWindow:number;provider:string;endpoint:string;
  modelIdentifier:string;requestsPerMin:number;apiKeyConfigured?:boolean;
};
const defaults:ModelConfig[]=[
  {type:"ZENGPT",enabled:true,displayName:"ZenGPT",systemPrompt:"You are ZenGPT, a fast conversational assistant for coding and productivity.",temperature:0.7,maxTokens:4096,contextWindow:8192,provider:"openai-compatible",endpoint:"",modelIdentifier:"",requestsPerMin:30},
  {type:"BROXY",enabled:true,displayName:"Broxy",systemPrompt:"You are Broxy, a careful assistant for analysis and structured writing.",temperature:0.4,maxTokens:8192,contextWindow:32768,provider:"openai-compatible",endpoint:"",modelIdentifier:"",requestsPerMin:20},
  {type:"PROXY",enabled:true,displayName:"Proxy",systemPrompt:"You are Proxy, a creative multimodal assistant for image and document understanding.",temperature:0.8,maxTokens:8192,contextWindow:16384,provider:"openai-compatible",endpoint:"",modelIdentifier:"",requestsPerMin:15},
];

export default function OwnerModelsPage() {
  const [models,setModels]=useState<ModelConfig[]>(defaults);
  const [selected,setSelected]=useState<ModelConfig["type"]>("ZENGPT");
  const [message,setMessage]=useState("");
  const [busy,setBusy]=useState(false);
  const current=useMemo(()=>models.find(model=>model.type===selected)??defaults[0],[models,selected]);

  useEffect(()=>{
    fetch("/api/owner/models").then(async response=>{
      const payload=await response.json();
      if(!response.ok) throw new Error(payload.error??"Owner verification required.");
      setModels(defaults.map(base=>{const saved=(payload.models??[]).find((item:ModelConfig)=>item.type===base.type);return saved?{...base,...saved}:base;}));
    }).catch(error=>setMessage(error instanceof Error?error.message:"Unable to load model settings."));
  },[]);

  function update<K extends keyof ModelConfig>(key:K,value:ModelConfig[K]) {
    setModels(current=>current.map(item=>item.type===selected?{...item,[key]:value}:item));
  }

  async function save() {
    setBusy(true);setMessage("");
    try {
      const response=await fetch("/api/owner/models",{method:"PUT",headers:{"Content-Type":"application/json"},body:JSON.stringify({...current,apiKeyRef:`${selected}_API_KEY`})});
      const payload=await response.json();
      if(!response.ok) throw new Error(payload.error??"Unable to save model.");
      setModels(current=>current.map(item=>item.type===selected?{...item,...payload.model}:item));
      setMessage("Model settings saved. The platform safety baseline remains active.");
    } catch(error) {setMessage(error instanceof Error?error.message:"Unable to save model.");}
    finally {setBusy(false);}
  }

  return <main className="mx-auto min-h-screen max-w-6xl px-4 py-8">
    <header className="flex items-center justify-between"><Link href="/owner" className="font-semibold">ZENX AI · Owner</Link><Link href="/chat" className="text-xs text-zinc-400">Exit</Link></header><OwnerNav/>
    <h1 className="mt-8 text-3xl font-semibold">AI model configuration</h1>
    <p className="mt-2 text-sm text-zinc-500">Configure endpoints, prompts and per-model limits. API keys remain Cloudflare secrets and cannot be viewed here.</p>
    <div className="mt-6 flex flex-wrap gap-2">{defaults.map(item=><button key={item.type} onClick={()=>setSelected(item.type)} className={selected===item.type?"rounded-xl bg-violet-500 px-4 py-2 text-sm":"rounded-xl border border-white/10 px-4 py-2 text-sm text-zinc-400"}>{item.displayName}</button>)}</div>
    <section className="mt-5 grid gap-4 rounded-2xl border border-white/10 bg-white/[.03] p-5 md:grid-cols-2">
      <label className="text-sm text-zinc-300">Display name<input value={current.displayName} onChange={e=>update("displayName",e.target.value)} className="mt-2 w-full rounded-lg border border-white/10 bg-[#11111b] p-3"/></label>
      <label className="text-sm text-zinc-300">Provider label<input value={current.provider} onChange={e=>update("provider",e.target.value)} className="mt-2 w-full rounded-lg border border-white/10 bg-[#11111b] p-3"/></label>
      <label className="text-sm text-zinc-300 md:col-span-2">Model endpoint (HTTPS)<input type="url" value={current.endpoint} onChange={e=>update("endpoint",e.target.value)} placeholder="https://your-provider.example/v1" className="mt-2 w-full rounded-lg border border-white/10 bg-[#11111b] p-3"/></label>
      <label className="text-sm text-zinc-300">Model identifier<input value={current.modelIdentifier} onChange={e=>update("modelIdentifier",e.target.value)} className="mt-2 w-full rounded-lg border border-white/10 bg-[#11111b] p-3"/></label>
      <label className="text-sm text-zinc-300">Requests per minute<input type="number" min="1" max="120" value={current.requestsPerMin} onChange={e=>update("requestsPerMin",Number(e.target.value))} className="mt-2 w-full rounded-lg border border-white/10 bg-[#11111b] p-3"/></label>
      <label className="text-sm text-zinc-300">Temperature: {current.temperature}<input type="range" min="0" max="2" step="0.1" value={current.temperature} onChange={e=>update("temperature",Number(e.target.value))} className="mt-3 w-full"/></label>
      <label className="text-sm text-zinc-300">Maximum output tokens<input type="number" min="256" max="16384" value={current.maxTokens} onChange={e=>update("maxTokens",Number(e.target.value))} className="mt-2 w-full rounded-lg border border-white/10 bg-[#11111b] p-3"/></label>
      <label className="text-sm text-zinc-300">Context window (tokens)<input type="number" min="1024" max="131072" value={current.contextWindow} onChange={e=>update("contextWindow",Number(e.target.value))} className="mt-2 w-full rounded-lg border border-white/10 bg-[#11111b] p-3"/></label>
      <label className="flex items-center gap-3 text-sm text-zinc-300"><input type="checkbox" checked={current.enabled} onChange={e=>update("enabled",e.target.checked)}/> Enable this model</label>
      <div className="text-xs text-zinc-500">API key status: {current.apiKeyConfigured?"Configured in server secrets":"Not configured in server secrets"}</div>
      <label className="text-sm text-zinc-300 md:col-span-2">System prompt<textarea rows={8} maxLength={12000} value={current.systemPrompt} onChange={e=>update("systemPrompt",e.target.value)} className="mt-2 w-full rounded-lg border border-white/10 bg-[#11111b] p-3 leading-6"/></label>
      <button onClick={save} disabled={busy} className="rounded-xl bg-violet-500 px-4 py-3 text-sm font-medium disabled:opacity-50">{busy?"Saving…":"Save model configuration"}</button>
    </section>
    {message&&<p role="status" className="mt-4 rounded-xl bg-violet-500/10 p-3 text-sm text-violet-200">{message}</p>}
  </main>;
}