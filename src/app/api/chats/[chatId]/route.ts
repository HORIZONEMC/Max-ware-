import { NextResponse } from "next/server";
import { z } from "zod";
import { requireAuthenticatedUser } from "@/lib/supabase/server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type Context = { params: Promise<{ chatId: string }> };
const renameSchema = z.object({ title: z.string().trim().min(1).max(100) });

export async function GET(_request: Request, context: Context) {
  const auth = await requireAuthenticatedUser();
  if (!auth) return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  const { chatId } = await context.params;

  const { data: chat, error: chatError } = await auth.supabase
    .from("Chat").select("id,title,model,updatedAt").eq("id", chatId).maybeSingle();
  if (chatError || !chat) return NextResponse.json({ error: "Conversation not found." }, { status: 404 });

  const { data: messages, error } = await auth.supabase
    .from("Message").select("id,role,content,model,createdAt").eq("chatId", chatId).order("createdAt", { ascending: true }).limit(200);
  if (error) return NextResponse.json({ error: "Unable to load messages." }, { status: 500 });
  return NextResponse.json({ chat, messages: messages ?? [] }, { headers: { "Cache-Control": "no-store" } });
}

export async function PATCH(request: Request, context: Context) {
  const auth = await requireAuthenticatedUser();
  if (!auth) return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  const { chatId } = await context.params;

  let input: z.infer<typeof renameSchema>;
  try { input = renameSchema.parse(await request.json()); }
  catch { return NextResponse.json({ error: "A title between 1 and 100 characters is required." }, { status: 400 }); }

  const { data, error } = await auth.supabase.from("Chat")
    .update({ title: input.title, updatedAt: new Date().toISOString() })
    .eq("id", chatId).select("id,title").maybeSingle();

  if (error || !data) return NextResponse.json({ error: "Conversation not found or not editable." }, { status: 404 });
  return NextResponse.json({ chat: data });
}

export async function DELETE(_request: Request, context: Context) {
  const auth = await requireAuthenticatedUser();
  if (!auth) return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  const { chatId } = await context.params;
  const { data, error } = await auth.supabase.from("Chat").delete().eq("id", chatId).select("id").maybeSingle();
  if (error || !data) return NextResponse.json({ error: "Conversation not found or not deletable." }, { status: 404 });
  return NextResponse.json({ success: true });
}