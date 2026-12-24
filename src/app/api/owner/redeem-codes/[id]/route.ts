import { NextResponse } from "next/server";
import { z } from "zod";
import { requireOwner } from "@/lib/auth/owner";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type Context = { params: Promise<{ id: string }> };
const updateSchema = z.object({
  status: z.enum(["ACTIVE", "DISABLED", "EXPIRED"]).optional(),
  maxUses: z.number().int().min(1).max(1000000).nullable().optional(),
  maxUsesPerUser: z.number().int().min(1).max(100).optional(),
  startsAt: z.string().datetime().nullable().optional(),
  expiresAt: z.string().datetime().nullable().optional(),
});

export async function PATCH(request: Request, context: Context) {
  const owner = await requireOwner(request);
  if (!owner) return NextResponse.json({ error: "Owner authorization failed." }, { status: 403 });
  const { id } = await context.params;

  let input: z.infer<typeof updateSchema>;
  try { input = updateSchema.parse(await request.json()); }
  catch { return NextResponse.json({ error: "Invalid redeem code update." }, { status: 400 }); }

  const admin = createSupabaseAdminClient();
  const { data, error } = await admin.from("RedeemCode").update(input)
    .eq("id", id).select("id,code,status,maxUses,usedCount,maxUsesPerUser,startsAt,expiresAt").maybeSingle();
  if (error || !data) return NextResponse.json({ error: "Redeem code not found or not editable." }, { status: 404 });
  await admin.from("AuditLog").insert({ id: crypto.randomUUID(), actorUserId: owner.user.id, action: "REDEEM_CODE_UPDATED", targetType: "RedeemCode", targetId: id });
  return NextResponse.json({ code: data });
}

export async function DELETE(request: Request, context: Context) {
  const owner = await requireOwner(request);
  if (!owner) return NextResponse.json({ error: "Owner authorization failed." }, { status: 403 });
  const { id } = await context.params;
  const admin = createSupabaseAdminClient();

  const { data: existing, error: lookupError } = await admin.from("RedeemCode")
    .select("id,usedCount").eq("id", id).maybeSingle();
  if (lookupError || !existing) return NextResponse.json({ error: "Redeem code not found." }, { status: 404 });

  if (existing.usedCount > 0) {
    const { error } = await admin.from("RedeemCode").update({ status: "DISABLED" }).eq("id", id);
    if (error) return NextResponse.json({ error: "Unable to disable redeem code." }, { status: 503 });
    await admin.from("AuditLog").insert({ id: crypto.randomUUID(), actorUserId: owner.user.id, action: "REDEEM_CODE_REVOKED", targetType: "RedeemCode", targetId: id });
    return NextResponse.json({ success: true, action: "disabled" });
  }

  const { error } = await admin.from("RedeemCode").delete().eq("id", id);
  if (error) return NextResponse.json({ error: "Code has linked records and cannot be deleted." }, { status: 409 });
  await admin.from("AuditLog").insert({ id: crypto.randomUUID(), actorUserId: owner.user.id, action: "REDEEM_CODE_DELETED", targetType: "RedeemCode", targetId: id });
  return NextResponse.json({ success: true, action: "deleted" });
}