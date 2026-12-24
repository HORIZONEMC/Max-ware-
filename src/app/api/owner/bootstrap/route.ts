import { NextResponse } from "next/server";
import { requireOwnerIdentity } from "@/lib/auth/owner";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  const identity = await requireOwnerIdentity(request);
  if (!identity) return NextResponse.json({ error: "Verified owner identity and device token required." }, { status: 403 });

  try {
    const admin = createSupabaseAdminClient();
    const { count, error: countError } = await admin.from("profiles")
      .select("id", { count: "exact", head: true }).eq("role", "OWNER");
    if (countError) return NextResponse.json({ error: "Unable to verify owner bootstrap state." }, { status: 503 });
    if ((count ?? 0) > 0) return NextResponse.json({ error: "An owner account is already configured." }, { status: 409 });

    const { data, error } = await admin.from("profiles")
      .update({ role: "OWNER" })
      .eq("id", identity.user.id)
      .eq("email", process.env.OWNER_EMAIL)
      .eq("phone", process.env.OWNER_PHONE)
      .not("emailVerified", "is", null)
      .not("phoneVerified", "is", null)
      .select("id")
      .maybeSingle();

    if (error || !data) return NextResponse.json({ error: "Owner profile is not eligible for activation." }, { status: 409 });
    return NextResponse.json({ success: true, message: "Owner account activated. You can now load the owner dashboard." });
  } catch {
    return NextResponse.json({ error: "Owner bootstrap is not configured." }, { status: 503 });
  }
}