import { NextResponse } from "next/server";
import { requireAuthenticatedUser } from "@/lib/supabase/server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const auth = await requireAuthenticatedUser();
  if (!auth) return NextResponse.json({ error: "Authentication required." }, { status: 401 });

  const query = new URL(request.url).searchParams.get("q")?.trim().slice(0, 100) ?? "";
  let builder = auth.supabase.from("Chat").select("id,title,model,updatedAt")
    .order("updatedAt", { ascending: false }).limit(50);
  if (query) builder = builder.ilike("title", `%${query.replace(/[%_]/g, "")}%`);
  const { data, error } = await builder;

  if (error) return NextResponse.json({ error: "Unable to load conversations." }, { status: 500 });
  return NextResponse.json({ chats: data ?? [] }, { headers: { "Cache-Control": "no-store" } });
}