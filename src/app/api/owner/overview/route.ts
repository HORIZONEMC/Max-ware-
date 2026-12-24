import { NextResponse } from "next/server";
import { requireOwner } from "@/lib/auth/owner";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const owner = await requireOwner(request);
  if (!owner) return NextResponse.json({ error: "Owner authorization failed." }, { status: 403 });

  try {
    const admin = createSupabaseAdminClient();
    const { data, error } = await admin.rpc("owner_analytics");
    if (error || !data) return NextResponse.json({ error: "Unable to load owner analytics." }, { status: 503 });
    return NextResponse.json(data, { headers: { "Cache-Control": "no-store" } });
  } catch {
    return NextResponse.json({ error: "Owner analytics are not configured." }, { status: 503 });
  }
}