import { NextResponse } from "next/server";
import { requireOwner } from "@/lib/auth/owner";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type Context = { params: Promise<{ id: string }> };

export async function GET(request: Request, context: Context) {
  const owner = await requireOwner(request);
  if (!owner) return NextResponse.json({ error: "Owner authorization failed." }, { status: 403 });
  const { id } = await context.params;
  const admin = createSupabaseAdminClient();
  const { data, error } = await admin.from("RedeemRedemption")
    .select("id,userId,redeemedAt")
    .eq("redeemCodeId", id)
    .order("redeemedAt", { ascending: false })
    .limit(200);
  if (error) return NextResponse.json({ error: "Unable to load redemption usage." }, { status: 503 });
  return NextResponse.json({ redemptions: data ?? [] }, { headers: { "Cache-Control": "no-store" } });
}