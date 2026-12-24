import { NextResponse } from "next/server";
import { requireAuthenticatedUser } from "@/lib/supabase/server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  const auth = await requireAuthenticatedUser();
  if (!auth) return NextResponse.json({ error: "Authentication required." }, { status: 401 });

  const { data: profile, error } = await auth.supabase.from("profiles")
    .select("id,name,email,phone,role,status,credits,createdAt")
    .eq("id", auth.user.id).maybeSingle();
  if (error || !profile) return NextResponse.json({ error: "Account profile is unavailable." }, { status: 503 });

  const { data: subscriptions } = await auth.supabase.from("Subscription")
    .select("id,planName,status,startsAt,expiresAt")
    .eq("userId", auth.user.id).eq("status", "ACTIVE")
    .order("expiresAt", { ascending: false }).limit(5);

  return NextResponse.json({ profile, subscriptions: subscriptions ?? [] }, {
    headers: { "Cache-Control": "no-store" },
  });
}