import { NextResponse } from "next/server";
import { requireOwner } from "@/lib/auth/owner";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const owner = await requireOwner(request);
  if (!owner) return NextResponse.json({ error: "Owner authorization failed." }, { status: 403 });

  const url = new URL(request.url);
  const query = (url.searchParams.get("q") ?? "").trim().replace(/[^a-zA-Z0-9@._+\-\s]/g, "").slice(0, 80);
  const admin = createSupabaseAdminClient();
  let builder = admin.from("profiles").select("id,name,email,phone,role,status,credits,createdAt")
    .order("createdAt", { ascending: false }).limit(100);
  if (query) builder = builder.or(`email.ilike.%${query}%,name.ilike.%${query}%`);
  const { data, error } = await builder;
  if (error) return NextResponse.json({ error: "Unable to load users." }, { status: 503 });
  return NextResponse.json({ users: data ?? [] }, { headers: { "Cache-Control": "no-store" } });
}