import { NextResponse } from "next/server";
import { z } from "zod";
import { requireOwner } from "@/lib/auth/owner";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const createSchema = z.object({
  code: z.string().trim().min(4).max(64).regex(/^[a-zA-Z0-9_-]+$/).optional(),
  type: z.enum(["CREDITS", "SUBSCRIPTION", "PRO"]),
  creditsAmount: z.number().int().min(1).max(1000000).optional(),
  planName: z.string().trim().min(1).max(80).optional(),
  durationDays: z.number().int().min(1).max(3660).optional(),
  maxUses: z.number().int().min(1).max(1000000).nullable().optional(),
  maxUsesPerUser: z.number().int().min(1).max(100).default(1),
  startsAt: z.string().datetime().nullable().optional(),
  expiresAt: z.string().datetime().nullable().optional(),
});

function generateCode() {
  const bytes = crypto.getRandomValues(new Uint8Array(6));
  return "ZENX-" + Array.from(bytes, byte => byte.toString(16).padStart(2,"0")).join("").toUpperCase();
}

export async function GET(request: Request) {
  const owner = await requireOwner(request);
  if (!owner) return NextResponse.json({ error: "Owner authorization failed." }, { status: 403 });
  const admin = createSupabaseAdminClient();
  const { data, error } = await admin.from("RedeemCode")
    .select("id,code,type,status,creditsAmount,planName,durationDays,maxUses,usedCount,maxUsesPerUser,startsAt,expiresAt,createdAt")
    .order("createdAt", { ascending: false }).limit(200);
  if (error) return NextResponse.json({ error: "Unable to load redeem codes." }, { status: 503 });
  return NextResponse.json({ codes: data ?? [] }, { headers: { "Cache-Control": "no-store" } });
}

export async function POST(request: Request) {
  const owner = await requireOwner(request);
  if (!owner) return NextResponse.json({ error: "Owner authorization failed." }, { status: 403 });

  let input: z.infer<typeof createSchema>;
  try { input = createSchema.parse(await request.json()); }
  catch { return NextResponse.json({ error: "Invalid redeem code configuration." }, { status: 400 }); }
  if (input.type === "CREDITS" && !input.creditsAmount) {
    return NextResponse.json({ error: "Credit codes require a positive creditsAmount." }, { status: 400 });
  }
  if (input.type !== "CREDITS" && !input.durationDays) {
    return NextResponse.json({ error: "Subscription codes require durationDays." }, { status: 400 });
  }

  try {
    const admin = createSupabaseAdminClient();
    const code = (input.code ?? generateCode()).toUpperCase();
    const { data, error } = await admin.from("RedeemCode").insert({
      id: crypto.randomUUID(),
      code,
      type: input.type,
      creditsAmount: input.type === "CREDITS" ? input.creditsAmount : null,
      planName: input.planName ?? null,
      durationDays: input.durationDays ?? null,
      maxUses: input.maxUses ?? null,
      maxUsesPerUser: input.maxUsesPerUser,
      startsAt: input.startsAt ?? null,
      expiresAt: input.expiresAt ?? null,
      status: "ACTIVE",
    }).select("id,code,type,status,creditsAmount,planName,durationDays,maxUses,usedCount,maxUsesPerUser,startsAt,expiresAt").single();

    if (error || !data) return NextResponse.json({ error: error?.code === "23505" ? "That redeem code already exists." : "Unable to create redeem code." }, { status: 409 });
    await admin.from("AuditLog").insert({ id: crypto.randomUUID(), actorUserId: owner.user.id, action: "REDEEM_CODE_CREATED", targetType: "RedeemCode", targetId: data.id });
    return NextResponse.json({ code: data }, { status: 201 });
  } catch {
    return NextResponse.json({ error: "Redeem code service is unavailable." }, { status: 503 });
  }
}