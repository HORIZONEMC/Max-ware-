import { NextResponse } from "next/server";
import { z } from "zod";
import { isModelId } from "@/lib/ai/models";
import { streamModelCompletion } from "@/lib/ai/openai-compatible";
import { requireAuthenticatedUser } from "@/lib/supabase/server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const requestSchema = z.object({
  model: z.string().min(1).max(20),
  chatId: z.string().uuid().optional(),
  messages: z.array(z.object({
    role: z.enum(["user", "assistant"]),
    content: z.string().min(1).max(12000),
  })).min(1).max(30),
});

export async function POST(request: Request) {
  const auth = await requireAuthenticatedUser();
  if (!auth) return NextResponse.json({ error: "Authentication required." }, { status: 401 });

  let input: z.infer<typeof requestSchema>;
  try {
    input = requestSchema.parse(await request.json());
  } catch {
    return NextResponse.json({ error: "Invalid chat request." }, { status: 400 });
  }
  if (!isModelId(input.model)) return NextResponse.json({ error: "Unknown AI model." }, { status: 400 });

  const { supabase, user } = auth;
  const { data: allowed, error: limitError } = await supabase.rpc("consume_user_rate_limit", {
    bucket_name: "chat",
    max_requests: 30,
    window_seconds: 60,
  });
  if (limitError) return NextResponse.json({ error: "Rate limit service unavailable." }, { status: 503 });
  if (!allowed) return NextResponse.json({ error: "Too many requests. Please wait before sending another message." }, { status: 429 });

  const chatId = input.chatId ?? crypto.randomUUID();

  if (input.chatId) {
    const { data: existingChat, error } = await supabase
      .from("Chat").select("id").eq("id", chatId).maybeSingle();
    if (error || !existingChat) {
      return NextResponse.json({ error: "Conversation not found." }, { status: 404 });
    }
    await supabase.from("Chat").update({ model: input.model, updatedAt: new Date().toISOString() }).eq("id", chatId);
  } else {
    const firstPrompt = input.messages.find((message) => message.role === "user")?.content ?? "New conversation";
    const { error } = await supabase.from("Chat").insert({
      id: chatId,
      userId: user.id,
      title: firstPrompt.slice(0, 72),
      model: input.model,
    });
    if (error) return NextResponse.json({ error: "Unable to create conversation." }, { status: 500 });
  }

  const lastUserMessage = [...input.messages].reverse().find((message) => message.role === "user");
  if (!lastUserMessage) return NextResponse.json({ error: "A user message is required." }, { status: 400 });

  const { error: saveUserError } = await supabase.from("Message").insert({
    id: crypto.randomUUID(),
    chatId,
    role: "USER",
    content: lastUserMessage.content,
    model: input.model,
  });
  if (saveUserError) return NextResponse.json({ error: "Unable to save message." }, { status: 500 });

  const encoder = new TextEncoder();
  const stream = new ReadableStream<Uint8Array>({
    async start(controller) {
      const abortController = new AbortController();
      const onAbort = () => abortController.abort();
      request.signal.addEventListener("abort", onAbort, { once: true });
      let assistantText = "";

      try {
        controller.enqueue(encoder.encode(`data: ${JSON.stringify({ chatId })}\n\n`));
        for await (const delta of streamModelCompletion(input.model, input.messages, abortController.signal)) {
          assistantText += delta;
          controller.enqueue(encoder.encode(`data: ${JSON.stringify({ delta })}\n\n`));
        }
        if (assistantText) {
          await supabase.from("Message").insert({
            id: crypto.randomUUID(),
            chatId,
            role: "ASSISTANT",
            content: assistantText,
            model: input.model,
          });
          await supabase.from("Chat").update({ updatedAt: new Date().toISOString() }).eq("id", chatId);
        }
        controller.enqueue(encoder.encode("data: [DONE]\n\n"));
      } catch {
        controller.enqueue(encoder.encode(`data: ${JSON.stringify({ error: "The AI provider is unavailable. Check server configuration." })}\n\n`));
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