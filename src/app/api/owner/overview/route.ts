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
    const [users, chats, payments, usage] = await Promise.all([
      admin.from("profiles").select("id", { count: "exact", head: true }),
      admin.from("Chat").select("id", { count: "exact", head: true }),
      admin.from("Payment").select("amountPaise,status", { count: "exact" }).limit(1000),
      admin.from("UsageEvent").select("id", { count: "exact", head: true }),
    ]);
    if (users.error || chats.error || payments.error || usage.error) {
      return NextResponse.json({ error: "Unable to load owner analytics." }, { status: 503 });
    }
    const successfulPayments = (payments.data ?? []).filter((item) => item.status === "SUCCESS");
    const revenuePaise = successfulPayments.reduce((total, item) => total + Number(item.amountPaise ?? 0), 0);
    return NextResponse.json({
      users: users.count ?? 0,
      conversations: chats.count ?? 0,
      paymentRecords: payments.count ?? 0,
      usageEvents: usage.count ?? 0,
      revenuePaise,
      currency: "INR",
    }, { headers: { "Cache-Control": "no-store" } });
  } catch {
    return NextResponse.json({ error: "Owner analytics are not configured." }, { status: 503 });
  }
}