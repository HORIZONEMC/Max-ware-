"use client";

import { useRef, useState } from "react";

type SpeechResultEvent = Event & {
  resultIndex: number;
  results: ArrayLike<ArrayLike<{ transcript: string }>>;
};
type Recognition = {
  lang: string;
  interimResults: boolean;
  onresult: ((event: SpeechResultEvent) => void) | null;
  onerror: (() => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
};
type SpeechWindow = Window & {
  SpeechRecognition?: new () => Recognition;
  webkitSpeechRecognition?: new () => Recognition;
};

export function VoiceControls({onTranscript,lastAssistantMessage}:{onTranscript:(text:string)=>void;lastAssistantMessage:string}) {
  const [recording,setRecording]=useState(false);
  const [notice,setNotice]=useState("");
  const recognitionRef=useRef<Recognition|null>(null);

  function toggleRecording() {
    const browserWindow=window as SpeechWindow;
    const Constructor=browserWindow.SpeechRecognition??browserWindow.webkitSpeechRecognition;
    if(!Constructor){setNotice("Voice input is not supported in this browser.");return;}
    if(recording){recognitionRef.current?.stop();setRecording(false);return;}
    const recognition=new Constructor();
    recognition.lang="en-IN";
    recognition.interimResults=false;
    recognition.onresult=(event)=>{
      const text=event.results[event.resultIndex]?.[0]?.transcript;
      if(text)onTranscript(text);
    };
    recognition.onerror=()=>{setNotice("Microphone input was unavailable. Check browser permission.");setRecording(false);};
    recognition.onend=()=>setRecording(false);
    recognitionRef.current=recognition;
    setNotice("");
    setRecording(true);
    try{recognition.start();}catch{setRecording(false);setNotice("Unable to start voice input.");}
  }

  function speak() {
    if(!lastAssistantMessage.trim())return;
    if(!("speechSynthesis" in window)){setNotice("Voice output is not supported in this browser.");return;}
    window.speechSynthesis.cancel();
    const utterance=new SpeechSynthesisUtterance(lastAssistantMessage);
    utterance.lang="en-IN";
    window.speechSynthesis.speak(utterance);
    setNotice("");
  }

  return <div className="flex items-center gap-1">
    <button type="button" onClick={toggleRecording} className={recording?"rounded-lg bg-red-500/20 px-3 py-2 text-xs text-red-200":"rounded-lg border border-white/10 px-3 py-2 text-xs text-zinc-300"}>{recording?"Stop voice":"Voice input"}</button>
    <button type="button" onClick={speak} disabled={!lastAssistantMessage.trim()} className="rounded-lg border border-white/10 px-3 py-2 text-xs text-zinc-300 disabled:opacity-40">Read aloud</button>
    {notice&&<span role="status" className="sr-only">{notice}</span>}
  </div>;
}