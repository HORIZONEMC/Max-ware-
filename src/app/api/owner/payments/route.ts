import { NextResponse } from "next/server";
import { requireOwner } from "@/lib/auth/owner";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const owner = await requireOwner(request);
  if (!owner) return NextResponse.json({ error: "Owner authorization failed." }, { status: 403 });
  const admin = createSupabaseAdminClient();
  const { data, error } = await admin.from("Payment")
    .select("id,userId,subscriptionId,gateway,gatewayOrderId,gatewayPaymentId,amountPaise,currency,status,paidAt,createdAt")
    .order("createdAt", { ascending: false }).limit(100);
  if (error) return NextResponse.json({ error: "Unable to load payment records." }, { status: 503 });
  return NextResponse.json({ payments: data ?? [] }, { headers: { "Cache-Control": "no-store" } });
}