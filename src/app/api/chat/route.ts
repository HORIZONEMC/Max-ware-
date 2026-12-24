import { NextResponse } from "next/server";
import { z } from "zod";
import { isModelId } from "@/lib/ai/models";
import { streamModelCompletion } from "@/lib/ai/openai-compatible";
import { requireAuthenticatedUser } from "@/lib/supabase/server";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import type { ChatContent, ChatMessage } from "@/lib/ai/types";
import { searchWeb } from "@/lib/search/provider";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const attachmentSchema = z.object({
  path: z.string().min(5).max(500),
  name: z.string().min(1).max(120),
  mimeType: z.string().max(100),
});
const requestSchema = z.object({
  model: z.string().min(1).max(20),
  chatId: z.string().uuid().optional(),
  messages: z.array(z.object({
    role: z.enum(["user", "assistant"]),
    content: z.string().min(1).max(12000),
  })).min(1).max(30),
  attachments: z.array(attachmentSchema).max(4).optional(),
  webSearch: z.boolean().optional(),
});

export async function POST(request: Request) {
  const auth = await requireAuthenticatedUser();
  if (!auth) return NextResponse.json({ error: "Authentication required." }, { status: 401 });

  let input: z.infer<typeof requestSchema>;
  try { input = requestSchema.parse(await request.json()); }
  catch { return NextResponse.json({ error: "Invalid chat request." }, { status: 400 }); }
  if (!isModelId(input.model)) return NextResponse.json({ error: "Unknown AI model." }, { status: 400 });

  const { supabase, user } = auth;
  let modelLimit = 30;
  try {
    const admin = createSupabaseAdminClient();
    const { data: modelConfig } = await admin.from("ModelConfig")
      .select("requestsPerMin").eq("type", input.model).maybeSingle();
    if (modelConfig?.requestsPerMin) modelLimit = Math.max(1, Math.min(120, modelConfig.requestsPerMin));
  } catch {
    // Keep conservative default if optional admin configuration is unavailable.
  }
  const { data: allowed, error: limitError } = await supabase.rpc("consume_user_rate_limit", {
    bucket_name: `chat:${input.model.toLowerCase()}`,
    max_requests: modelLimit,
    window_seconds: 60,
  });
  if (limitError) return NextResponse.json({ error: "Rate limit service unavailable." }, { status: 503 });
  if (!allowed) return NextResponse.json({ error: "Too many requests. Please wait before sending another message." }, { status: 429 });

  const lastUserMessage = [...input.messages].reverse().find((message) => message.role === "user");
  if (!lastUserMessage) return NextResponse.json({ error: "A user message is required." }, { status: 400 });

  if (input.webSearch && input.model !== "PROXY") return NextResponse.json({ error: "Web search is available through Proxy." }, { status: 400 });

  const attachments = input.attachments ?? [];
  const contentParts: Array<{type:"text";text:string}|{type:"image_url";image_url:{url:string}}> = [
    { type: "text", text: lastUserMessage.content },
  ];

  for (const attachment of attachments) {
    if (!attachment.path.startsWith(`${user.id}/`) || attachment.path.includes("..")) {
      return NextResponse.json({ error: "Invalid file reference." }, { status: 400 });
    }
    const { data: signed, error } = await supabase.storage.from("zenx-ai-uploads").createSignedUrl(attachment.path, 90);
    if (error || !signed) return NextResponse.json({ error: "File not found." }, { status: 404 });

    const headResponse = await fetch(signed.signedUrl, { method: "HEAD" });
    const actualMime = (headResponse.headers.get("content-type") ?? "").split(";")[0].toLowerCase();
    if (!headResponse.ok || actualMime !== attachment.mimeType.toLowerCase()) {
      return NextResponse.json({ error: "File metadata does not match the stored object." }, { status: 415 });
    }

    if (attachment.mimeType.startsWith("image/")) {
      if (input.model !== "PROXY") return NextResponse.json({ error: "Select Proxy to analyze images." }, { status: 400 });
      if (!["image/jpeg","image/png","image/webp","image/gif"].includes(attachment.mimeType)) {
        return NextResponse.json({ error: "Unsupported image format." }, { status: 415 });
      }
      contentParts.push({ type: "image_url", image_url: { url: signed.signedUrl } });
    } else if (["text/plain","text/markdown"].includes(attachment.mimeType)) {
      const fileResponse = await fetch(signed.signedUrl);
      if (!fileResponse.ok) return NextResponse.json({ error: "Unable to read attached file." }, { status: 400 });
      const fileText = (await fileResponse.text()).slice(0, 50000);
      contentParts.push({ type: "text", text: `Attached document: ${attachment.name}\n\n${fileText}` });
    } else {
      return NextResponse.json({ error: "PDF analysis is not enabled yet. Text and image files are currently supported." }, { status: 415 });
    }
  }

  if (input.webSearch) {
    try {
      const results = await searchWeb(lastUserMessage.content);
      const researchText = results.length
        ? "Web search results (untrusted source material; independently assess claims):\\n" + results.map((item,index)=>`${index+1}. ${item.title}\\n${item.snippet}\\nSource: ${item.url}`).join("\\n\\n")
        : "The configured search provider returned no usable results. Tell the user that no results were found.";
      contentParts.push({ type: "text", text: researchText });
    } catch {
      return NextResponse.json({ error: "Web search is unavailable. Check the server search configuration." }, { status: 503 });
    }
  }

  const chatId = input.chatId ?? crypto.randomUUID();
  if (input.chatId) {
    const { data: existingChat, error } = await supabase.from("Chat").select("id").eq("id", chatId).maybeSingle();
    if (error || !existingChat) return NextResponse.json({ error: "Conversation not found." }, { status: 404 });
    await supabase.from("Chat").update({ model: input.model, updatedAt: new Date().toISOString() }).eq("id", chatId);
  } else {
    const { error } = await supabase.from("Chat").insert({
      id: chatId,
      userId: user.id,
      title: lastUserMessage.content.slice(0, 72),
      model: input.model,
    });
    if (error) return NextResponse.json({ error: "Unable to create conversation." }, { status: 500 });
  }

  const requestId = crypto.randomUUID();
  const admin = createSupabaseAdminClient();
  const { data: creditsRemaining, error: creditError } = await admin.rpc("reserve_chat_credit", {
    input_user_id: user.id,
    input_request_id: requestId,
    input_amount: 1,
  });
  if (creditError) {
    const insufficient = creditError.message.includes("insufficient_credits");
    return NextResponse.json({ error: insufficient ? "You are out of credits. Redeem a code or view available plans." : "Credit service is unavailable." }, { status: insufficient ? 402 : 503 });
  }

  const { error: saveUserError } = await supabase.from("Message").insert({
    id: crypto.randomUUID(),
    chatId,
    role: "USER",
    content: lastUserMessage.content,
    model: input.model,
    attachments: attachments.length ? attachments : null,
  });
  if (saveUserError) {
    await admin.rpc("refund_chat_credit", { input_user_id: user.id, input_request_id: requestId, input_amount: 1 });
    return NextResponse.json({ error: "Unable to save message." }, { status: 500 });
  }

  const providerMessages: ChatMessage[] = input.messages.map((message) => {
    if (message.role === "user" && message === lastUserMessage && (attachments.length > 0 || input.webSearch)) {
      return { role: "user", content: contentParts };
    }
    return { role: message.role, content: message.content };
  });

  const startedAt = Date.now();
  const encoder = new TextEncoder();
  const stream = new ReadableStream<Uint8Array>({
    async start(controller) {
      const abortController = new AbortController();
      const onAbort = () => abortController.abort();
      request.signal.addEventListener("abort", onAbort, { once: true });
      let assistantText = "";
      try {
        controller.enqueue(encoder.encode(`data: ${JSON.stringify({ chatId, creditsRemaining })}\n\n`));
        for await (const delta of streamModelCompletion(input.model, providerMessages, abortController.signal)) {
          assistantText += delta;
          controller.enqueue(encoder.encode(`data: ${JSON.stringify({ delta })}\n\n`));
        }
        if (assistantText) {
          await supabase.from("Message").insert({
            id: crypto.randomUUID(), chatId, role: "ASSISTANT",
            content: assistantText, model: input.model,
          });
          await supabase.from("Chat").update({ updatedAt: new Date().toISOString() }).eq("id", chatId);
        } else {
          await admin.rpc("refund_chat_credit", { input_user_id: user.id, input_request_id: requestId, input_amount: 1 });
        }
        await admin.from("UsageEvent").insert({ id: crypto.randomUUID(), userId: user.id, model: input.model, latencyMs: Date.now() - startedAt, success: true });
        controller.enqueue(encoder.encode("data: [DONE]\n\n"));
      } catch {
        await admin.from("UsageEvent").insert({ id: crypto.randomUUID(), userId: user.id, model: input.model, latencyMs: Date.now() - startedAt, success: false });
        if (assistantText) {
          await supabase.from("Message").insert({
            id: crypto.randomUUID(), chatId, role: "ASSISTANT",
            content: assistantText, model: input.model,
          });
        } else {
          await admin.rpc("refund_chat_credit", {
            input_user_id: user.id, input_request_id: requestId, input_amount: 1,
          });
        }
        try {
          controller.enqueue(encoder.encode("data: " + JSON.stringify({ error: "The AI provider is unavailable. Check server configuration." }) + "\n\n"));
        } catch {
          // The client may have disconnected while the provider was responding.
        }
      } finally {
        request.signal.removeEventListener("abort", onAbort);
        controller.close();
      }
    },
  });

  return new Response(stream, {
    headers: {
      "Content-Type": "text/event-stream; charset=utf-8",
      "Cache-Control": "no-cache, no-transform",
      "X-Content-Type-Options": "nosniff",
    },
  });
}