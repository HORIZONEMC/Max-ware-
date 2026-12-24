"use client";

import React from "react";
import ReactMarkdown, { type Components } from "react-markdown";
import remarkGfm from "remark-gfm";
import rehypeHighlight from "rehype-highlight";

function nodeText(node: React.ReactNode): string {
  if (typeof node === "string" || typeof node === "number") return String(node);
  if (Array.isArray(node)) return node.map(nodeText).join("");
  if (React.isValidElement<{children?:React.ReactNode}>(node)) return nodeText(node.props.children);
  return "";
}

function CodePre({ children }: React.ComponentProps<"pre">) {
  const code = nodeText(children);
  return <div className="group relative my-3 overflow-hidden rounded-xl border border-white/10 bg-[#08080d]">
    <button type="button" onClick={()=>void navigator.clipboard.writeText(code)} className="absolute right-2 top-2 rounded-md border border-white/10 bg-white/10 px-2 py-1 text-xs text-zinc-300 opacity-100 sm:opacity-0 sm:group-hover:opacity-100">Copy code</button>
    <pre className="overflow-x-auto p-4 pt-10 text-xs leading-6"><code>{children}</code></pre>
  </div>;
}

const components: Components = {
  pre: ({children}) => <CodePre>{children}</CodePre>,
  a: ({href,children}) => <a href={href} target="_blank" rel="noopener noreferrer" className="text-violet-300 underline underline-offset-4">{children}</a>,
  code: ({children,className,...props}) => <code className={className ?? "rounded bg-white/10 px-1 py-0.5 text-violet-200"} {...props}>{children}</code>,
};

export function ChatMessageContent({content}:{content:string}) {
  return <div className="prose prose-invert max-w-none break-words text-sm leading-7 prose-headings:font-semibold prose-a:text-violet-300 prose-li:my-1 prose-pre:bg-transparent">
    <ReactMarkdown remarkPlugins={[remarkGfm]} rehypePlugins={[rehypeHighlight]} components={components}>{content}</ReactMarkdown>
  </div>;
}