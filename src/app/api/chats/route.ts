import { NextResponse } from "next/server";
import { requireAuthenticatedUser } from "@/lib/supabase/server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  const auth = await requireAuthenticatedUser();
  if (!auth) return NextResponse.json({ error: "Authentication required." }, { status: 401 });

  const { data, error } = await auth.supabase
    .from("Chat")
    .select("id,title,model,updatedAt")
    .order("updatedAt", { ascending: false })
    .limit(50);

  if (error) return NextResponse.json({ error: "Unable to load conversations." }, { status: 500 });
  return NextResponse.json({ chats: data ?? [] }, { headers: { "Cache-Control": "no-store" } });
}